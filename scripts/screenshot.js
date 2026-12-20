/**
 * 408 补给站 · 界面截图脚本
 *
 * 用无头 Edge 打开真实页面，截取签到、图鉴、考点、答题解析、错题本、
 * 人格化验单、版权说明与移动端界面。
 *
 * 用法：node scripts/screenshot.js
 * 输出：docs/screenshots/*.png
 *
 * 版权声明：本项目全部代码、文案、题目与视觉设计版权归 罗天祥 所有。
 */

const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const PROJECT = path.resolve(__dirname, "..");
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const BASE = process.env.BASE_URL || "http://127.0.0.1:4081";
const PORT = 9351;
const PROFILE = path.join(PROJECT, "build", ".edge-shot-profile");
const OUT = path.join(PROJECT, "docs", "screenshots");
const BANK_DIR = path.join(PROJECT, "data", "bank");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const ACCESS_CODE = process.env.DSH408_ACCESS_CODE || "TEST408";
const TEST_NICKNAME = "测试同学";
let AUTH_COOKIE = "";

function loadBank() {
  const map = new Map();
  for (const file of ["ds.json", "co.json", "os.json", "cn.json"]) {
    const data = JSON.parse(fs.readFileSync(path.join(BANK_DIR, file), "utf8"));
    for (const topic of data.topics) {
      for (const q of topic.questions) map.set(q.id, q);
    }
  }
  return map;
}

async function loginAs(nickname) {
  const res = await fetch(BASE + "/api/auth/enter", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nickname, code: ACCESS_CODE }),
  });
  const json = await res.json();
  if (!json.ok) throw new Error("截图登录失败：" + json.error);
  const raw = res.headers.get("set-cookie") || "";
  const matched = /DSH408USER=([^;\s]+)/.exec(raw);
  if (!matched) throw new Error("登录响应里没有找到 Cookie");
  return "DSH408USER=" + matched[1];
}

async function apiFetch(pathname, options) {
  const opts = Object.assign({}, options || {});
  opts.headers = Object.assign({}, opts.headers || {});
  if (AUTH_COOKIE) opts.headers.Cookie = AUTH_COOKIE;
  return fetch(BASE + "/api" + pathname, opts);
}

async function apiGet(pathname) {
  const res = await apiFetch(pathname);
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || "API 请求失败");
  return json.data;
}

async function apiPost(pathname, body) {
  const res = await apiFetch(pathname, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body || {}),
  });
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || "API 请求失败");
  return json.data;
}

async function ensureDemoData(bank) {
  const status = await apiGet("/sign/status");
  if (!status.signedToday) {
    const preview = await apiPost("/sign/preview");
    await apiPost("/sign", { token: preview.token });
  }
  const profile = await apiGet("/profile");
  if (profile.stats.answered >= 20) return;
  const qs = [...bank.values()].slice(0, 30);
  let combo = 0;
  for (let i = 0; i < qs.length; i++) {
    const q = qs[i];
    const wrong = i % 9 === 4;
    await apiPost("/answer", {
      qid: q.id,
      choice: wrong ? (q.answer + 1) % 4 : q.answer,
      seconds: Math.max(20, Math.round(q.seconds * (0.6 + (i % 4) * 0.15))),
      combo: wrong ? 0 : ++combo,
    });
  }
}

class CDP {
  constructor() {
    this.id = 0;
    this.pending = new Map();
    this.errors = [];
  }

  async connect(url) {
    this.ws = new WebSocket(url);
    await new Promise((resolve, reject) => {
      this.ws.onopen = resolve;
      this.ws.onerror = () => reject(new Error("无法连接 CDP"));
    });
    this.ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id) {
        const pending = this.pending.get(msg.id);
        if (!pending) return;
        this.pending.delete(msg.id);
        msg.error ? pending.reject(new Error(JSON.stringify(msg.error))) : pending.resolve(msg.result);
        return;
      }
      if (msg.method === "Runtime.exceptionThrown") {
        const detail = msg.params.exceptionDetails;
        this.errors.push(detail.exception && detail.exception.description
          ? detail.exception.description.split("\n")[0] : detail.text);
      }
    };
  }

  send(method, params, sessionId) {
    return new Promise((resolve, reject) => {
      const id = ++this.id;
      this.pending.set(id, { resolve, reject });
      const payload = { id, method, params: params || {} };
      if (sessionId) payload.sessionId = sessionId;
      this.ws.send(JSON.stringify(payload));
    });
  }

  async evaluate(expression, sessionId) {
    const result = await this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }, sessionId);
    if (result.exceptionDetails) throw new Error("页面脚本异常：" + JSON.stringify(result.exceptionDetails).slice(0, 200));
    return result.result && result.result.value;
  }

  async shot(file, sessionId) {
    const result = await this.send("Page.captureScreenshot", { format: "png" }, sessionId);
    fs.writeFileSync(file, Buffer.from(result.data, "base64"));
    console.log("  截图 -> " + path.relative(PROJECT, file));
  }
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  fs.mkdirSync(path.dirname(PROFILE), { recursive: true });
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) { /* ignore */ }

  const bank = loadBank();
  AUTH_COOKIE = await loginAs(TEST_NICKNAME);
  await ensureDemoData(bank);

  const edge = spawn(EDGE, [
    "--headless=new", "--hide-scrollbars", "--no-first-run", "--enable-webgl",
    "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist",
    "--no-default-browser-check", "--remote-allow-origins=*",
    "--force-device-scale-factor=1", "--window-size=1440,1000",
    "--remote-debugging-port=" + PORT, "--user-data-dir=" + PROFILE, "about:blank",
  ], { stdio: "ignore" });

  let version = null;
  for (let i = 0; i < 80; i++) {
    try {
      version = await (await fetch("http://127.0.0.1:" + PORT + "/json/version")).json();
      break;
    } catch (e) { await sleep(250); }
  }
  if (!version) {
    console.error("无法启动无头浏览器");
    edge.kill();
    process.exit(1);
  }

  const cdp = new CDP();
  await cdp.connect(version.webSocketDebuggerUrl);
  const target = await cdp.send("Target.createTarget", { url: "about:blank" });
  const attached = await cdp.send("Target.attachToTarget", { targetId: target.targetId, flatten: true });
  const s = attached.sessionId;
  await cdp.send("Page.enable", {}, s);
  await cdp.send("Runtime.enable", {}, s);
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false,
  }, s);

  const evaluate = (expression) => cdp.evaluate(expression, s);
  const goto = async (hash) => {
    await cdp.send("Page.navigate", { url: BASE + (hash || "") }, s);
    await sleep(2800);
  };
  const click = async (selector) => {
    const ok = await evaluate("(function(){var el=document.querySelector(" + JSON.stringify(selector) + ");if(!el)return false;el.click();return true;})()");
    await sleep(750);
    return ok;
  };
  const fill = (selector, value) => evaluate("(function(){var el=document.querySelector(" + JSON.stringify(selector) + ");if(!el)return false;" +
    "var setter=Object.getOwnPropertyDescriptor(el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,'value').set;" +
    "setter.call(el," + JSON.stringify(value) + ");el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));return true;})()");
  const scrollTo = async (selector) => {
    await evaluate("(function(){var el=document.querySelector(" + JSON.stringify(selector) + ");if(el)el.scrollIntoView({block:'start'});})()");
    await sleep(900);
  };

  console.log("==============================================================");
  console.log("   408 补给站 · 界面截图");
  console.log("   目标：" + BASE);
  console.log("==============================================================\n");

  // 先截一张“进入 408 空间”登录页，再用表单真实登录；否则后续页面都会停在登录页。
  await cdp.send("Page.navigate", { url: BASE + "/" }, s);
  await sleep(1800);
  await cdp.shot(path.join(OUT, "00-进入空间.png"), s);
  await fill("#loginNickname", TEST_NICKNAME);
  await fill("#loginCode", ACCESS_CODE);
  await evaluate("document.querySelector('.login-form .btn[type=submit]').click()");
  await sleep(2800);

  /* 0. 补给宇宙 */
  console.log("0/11 补给宇宙");
  await goto("/#/hub");
  await sleep(400);
  await cdp.shot(path.join(OUT, "12-补给宇宙.png"), s);
  await click("#tideDock");
  await sleep(700);
  await cdp.shot(path.join(OUT, "25-主题面板羊年限定.png"), s);
  await click("#skins button:last-child");
  await sleep(900);
  await cdp.shot(path.join(OUT, "26-羊年限定主题.png"), s);
  await click("#skins button:first-child");
  await sleep(700);
  await click("#leave");
  await sleep(300);

  /* 0.1 王者空间 */
  console.log("0/11 王者峡谷题库");
  await click('.space-card[href*="wzry"]');
  await sleep(900);
  await cdp.shot(path.join(OUT, "13-王者空间.png"), s);

  /* 0.2 数学与计算器 */
  console.log("0/11 数学演算舱");
  await goto("/#/space?id=kaoyan-math");
  await evaluate("window.scrollTo(0,0)");
  await sleep(400);
  await cdp.shot(path.join(OUT, "15-数学空间.png"), s);
  await click(".math-calc-fab");
  await sleep(500);
  await cdp.shot(path.join(OUT, "16-科学计算器.png"), s);
  await click(".tool-calc .tool-close");
  await sleep(300);

  /* 0.3 英语群岛 */
  console.log("0/11 英语群岛");
  await goto("/#/space?id=kaoyan-english");
  await evaluate("window.scrollTo(0,0)");
  await sleep(400);
  await cdp.shot(path.join(OUT, "17-英语群岛.png"), s);

  /* 0.4 Java 工坊 */
  console.log("0/11 Java 工坊");
  await goto("/#/space?id=java");
  await evaluate("window.scrollTo(0,0)");
  await sleep(400);
  await cdp.shot(path.join(OUT, "18-Java工坊.png"), s);

  /* 0.5 大厅卡片墙与训练舱 */
  console.log("0/11 大厅卡片墙");
  await goto("/#/hub");
  await evaluate("document.querySelector('.hub-browser')?.scrollIntoView({block:'start'}); window.scrollBy(0,-70)");
  await sleep(700);
  await cdp.shot(path.join(OUT, "20-大厅门扉.png"), s);

  console.log("0/11 峡谷训练舱");
  await goto("/#/space?id=wzry");
  await evaluate("document.querySelector('.space-modules')?.scrollIntoView({block:'start'}); window.scrollBy(0,-80)");
  await sleep(700);
  await cdp.shot(path.join(OUT, "21-峡谷训练舱.png"), s);

  /* 0.6 原理实验室 3D */
  console.log("0/11 原理实验室 · 化学");
  await goto("/#/principles");
  await sleep(4200);
  await cdp.shot(path.join(OUT, "22-原理实验室化学.png"), s);
  await click('.prism-tabs [data-tab="basic"]');
  await sleep(900);
  await cdp.shot(path.join(OUT, "23-原理实验室概念.png"), s);

  console.log("0/11 原理实验室 · 物理");
  await goto("/#/principles?id=physics");
  await sleep(3600);
  await cdp.shot(path.join(OUT, "24-原理实验室物理.png"), s);

  /* 1. 今日签到 */
  console.log("1/11 今日签到");
  await goto("/#/signin");
  await evaluate("window.scrollTo(0,0)");
  await sleep(500);
  await cdp.shot(path.join(OUT, "01-今日签到.png"), s);

  /* 2. 96 签图鉴 */
  console.log("2/9 96 签图鉴");
  await scrollTo("#gallerySection");
  await evaluate("window.scrollBy(0,-96)");
  await sleep(350);
  await cdp.shot(path.join(OUT, "02-96签图鉴.png"), s);

  /* 3. 考点宇宙 */
  console.log("3/9 考点宇宙");
  await goto("/#/study");
  await evaluate("window.scrollTo(0,0)");
  await sleep(500);
  await cdp.shot(path.join(OUT, "03-考点宇宙.png"), s);

  /* 4. 答题解析（单题，选正确答案） */
  console.log("4/9 答题解析");
  await goto("/#/quiz?qid=os-08-q3&count=1&mode=wrong");
  const answer = bank.get("os-08-q3").answer;
  await evaluate("document.querySelectorAll('.option')[" + answer + "].click()");
  await sleep(350);
  await evaluate("document.querySelector('.quiz-submit-row .btn').click()");
  await sleep(1900);
  await evaluate("window.scrollTo(0,0)");
  await cdp.shot(path.join(OUT, "04-答题解析.png"), s);

  // 从答题页离开必须走页面内按钮，否则会触发“离开答题舱”保护弹层。
  await evaluate("(function(){var list=[...document.querySelectorAll('.feedback-actions .btn')];var b=list.find(function(x){return x.innerText.indexOf('去错题本')>=0;});if(b)b.click();})()");
  await sleep(2200);

  /* 5. 错题收容所 */
  console.log("5/9 错题收容所");
  await goto("/#/wrong");
  await evaluate("window.scrollTo(0,0)");
  await sleep(500);
  await cdp.shot(path.join(OUT, "05-错题收容所.png"), s);

  /* 6. 408 人格化验单 */
  console.log("6/9 408 人格化验单");
  await goto("/#/profile");
  await evaluate("window.scrollTo(0,0)");
  await sleep(500);
  await cdp.shot(path.join(OUT, "06-408人格化验单.png"), s);

  /* 7. 版权说明 */
  console.log("7/9 关于作品与版权");
  await click("#aboutBtn");
  await sleep(500);
  await cdp.shot(path.join(OUT, "07-关于作品版权.png"), s);
  await click(".modal-close");

  /* 8-9. 移动端 */
  console.log("8/11 手机端签到");
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 390, height: 844, deviceScaleFactor: 2, mobile: true,
  }, s);
  await goto("/#/signin");
  await evaluate("window.scrollTo(0,0)");
  await sleep(500);
  await cdp.shot(path.join(OUT, "08-手机端签到.png"), s);

  console.log("9/11 手机端答题");
  await goto("/#/quiz?qid=ds-03-q1&count=1");
  await cdp.shot(path.join(OUT, "09-手机端答题.png"), s);

  console.log("10/11 手机端补给宇宙");
  await goto("/#/hub");
  await evaluate("window.scrollTo(0,0)");
  await sleep(400);
  await cdp.shot(path.join(OUT, "14-手机端补给宇宙.png"), s);

  if (cdp.errors.length) {
    console.error("\n页面脚本异常 " + cdp.errors.length + " 条：");
    cdp.errors.slice(0, 8).forEach((error) => console.error("  " + error));
  } else {
    console.log("\n页面无 JavaScript 异常 ✔");
  }

  await cdp.send("Target.closeTarget", { targetId: target.targetId });
  edge.kill();
  await sleep(400);
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) { /* ignore */ }
  process.exit(cdp.errors.length ? 2 : 0);
}

main().catch((error) => {
  console.error("截图失败：" + error.stack);
  process.exit(1);
});
