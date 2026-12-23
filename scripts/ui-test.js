/**
 * 答案群岛 · 界面交互自动化测试（E2E）
 *
 * 用无头 Edge 真实打开页面、点击、输入，覆盖签到、图鉴、考点、答题、
 * 错题档案、学力报告、关于版权、移动端布局等流程。
 *
 * 用法：node scripts/ui-test.js
 * 环境变量：BASE_URL（默认 http://127.0.0.1:4081）
 * 输出：docs/test-report.md
 *
 * 版权声明：本项目全部代码、文案、题目与视觉设计版权归 罗天祥 所有。
 */

const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const PROJECT = path.resolve(__dirname, "..");
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const BASE = process.env.BASE_URL || "http://127.0.0.1:4081";
const PORT = Number(process.env.TEST_DEBUG_PORT || 0);
const PROFILE = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "isles-e2e-"));
const REPORT = path.join(PROJECT, "docs", "test-report.md");
const BANK_DIR = path.join(PROJECT, "data", "bank");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const ACCESS_CODE = process.env.DSH408_ACCESS_CODE || "TEST408";
const TEST_NICKNAME = "测试同学";
let AUTH_COOKIE = "";

let pass = 0;
let fail = 0;
const checks = [];
const jsErrors = [];

function check(name, ok, detail) {
  if (ok) {
    pass++;
    checks.push({ ok: true, name, detail: detail || "" });
    console.log("  [通过] " + name + (detail ? "  -> " + detail : ""));
  } else {
    fail++;
    checks.push({ ok: false, name, detail: detail || "" });
    console.log("  [失败] " + name + (detail ? "  -> " + detail : ""));
  }
}

class CDP {
  constructor() {
    this.id = 0;
    this.pending = new Map();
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
        const text = detail.exception && detail.exception.description
          ? detail.exception.description.split("\n")[0] : detail.text;
        jsErrors.push(text);
      }
      if (msg.method === "Log.entryAdded" && msg.params.entry.level === "error") {
        const entry = msg.params.entry || {};
        const text = entry.text || "";
        const url = entry.url || "";
        // 错误的访问码会被测成一个 400，这是预期行为，不算页面脚本异常。
        const expectedAuthProbe = url.includes("/api/auth/enter") && text.includes("400");
        if (!text.includes("favicon") && !url.includes("favicon") && !expectedAuthProbe) {
          jsErrors.push("LOG: " + text + (url ? " [" + url + "]" : ""));
        }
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
    const result = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    }, sessionId);
    if (result.exceptionDetails) {
      throw new Error("页面脚本异常：" + JSON.stringify(result.exceptionDetails).slice(0, 220));
    }
    return result.result && result.result.value;
  }

  async screenshot(file, sessionId) {
    const result = await this.send("Page.captureScreenshot", { format: "png" }, sessionId);
    fs.writeFileSync(file, Buffer.from(result.data, "base64"));
  }
}

function loadBank() {
  const questions = new Map();
  for (const file of ["ds.json", "co.json", "os.json", "cn.json"]) {
    const data = JSON.parse(fs.readFileSync(path.join(BANK_DIR, file), "utf8"));
    for (const topic of data.topics) {
      for (const q of topic.questions) {
        questions.set(q.id, { ...q, topicId: topic.id, subjectCode: data.subject });
      }
    }
  }
  return questions;
}

async function loginAs(nickname) {
  const res = await fetch(BASE + "/api/auth/enter", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nickname, code: ACCESS_CODE }),
  });
  const json = await res.json();
  if (!json.ok) throw new Error("测试登录失败：" + json.error);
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

async function seedDemoData(bank) {
  const status = await apiGet("/sign/status");
  if (!status.signedToday) {
    const preview = await apiPost("/sign/preview");
    await apiPost("/sign", { token: preview.token });
  }
  const topics = {
    DS: ["ds-01", "ds-02", "ds-03", "ds-05", "ds-06", "ds-07", "ds-08", "ds-09", "ds-10"],
    CO: ["co-01", "co-02", "co-03", "co-04", "co-05", "co-06", "co-07", "co-08", "co-09", "co-10"],
    OS: ["os-01", "os-02", "os-03", "os-04", "os-05", "os-06", "os-07", "os-08", "os-09", "os-10"],
    CN: ["cn-01", "cn-02", "cn-03", "cn-04", "cn-05", "cn-06", "cn-07", "cn-08", "cn-09", "cn-10"],
  };
  const all = [...bank.values()];
  let combo = 0;
  let answered = 0;
  for (const subject of Object.keys(topics)) {
    const topicIds = new Set(topics[subject]);
    const pool = all.filter((q) => q.subjectCode === subject && topicIds.has(q.topicId));
    for (let i = 0; i < 10 && pool.length; i++) {
      const q = pool[(i * 7 + 2) % pool.length];
      const wrong = i === 3 || i === 7;
      const choice = wrong ? (q.answer + 1) % 4 : q.answer;
      const seconds = Math.max(20, Math.round(q.seconds * (0.55 + (i % 5) * 0.12)));
      await apiPost("/answer", {
        qid: q.id,
        choice,
        seconds,
        combo: wrong ? 0 : ++combo,
      });
      answered++;
    }
  }
  // 让错题本同时有“住院”和“已出院”两种状态。
  const book = await apiGet("/wrongbook?status=all");
  if (book.entries.length > 1) {
    await apiPost("/wrongbook/master", { id: book.entries[0].id, mastered: true });
  }
  return answered;
}

async function main() {
  fs.mkdirSync(path.join(PROJECT, "docs"), { recursive: true });


  const bank = loadBank();

  const edge = spawn(EDGE, [
    "--headless=new", "--disable-extensions", "--hide-scrollbars", "--no-first-run", "--enable-webgl",
    "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist",
    "--no-default-browser-check", "--remote-allow-origins=*",
    "--force-device-scale-factor=1", "--window-size=1440,1000",
    "--remote-debugging-port=" + PORT, "--user-data-dir=" + PROFILE, "about:blank",
  ], { stdio: "ignore" });

  let version = null;
  for (let i = 0; i < 200; i++) {
    try {
      const active=PORT||parseInt(fs.readFileSync(path.join(PROFILE,"DevToolsActivePort"),"utf8"),10);
      version = await (await fetch("http://127.0.0.1:" + active + "/json/version")).json();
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
  await cdp.send("Log.enable", {}, s);
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false,
  }, s);

  const evaluate = (expression) => cdp.evaluate(expression, s);
  const goto = async (hash) => {
    await cdp.send("Page.navigate", { url: BASE + (hash || "") }, s);
    await sleep(2600);
  };
  const waitFor = async (expression, timeout) => {
    const deadline = Date.now() + (timeout || 8000);
    while (Date.now() < deadline) {
      try {
        if (await evaluate(expression)) return true;
      } catch (e) { /* 页面跳转中 */ }
      await sleep(180);
    }
    return false;
  };
  const count = (selector) => evaluate("document.querySelectorAll(" + JSON.stringify(selector) + ").length");
  const text = (selector) => evaluate("(function(){var el=document.querySelector(" + JSON.stringify(selector) + ");return el?el.innerText.trim():'';})()");
  const click = async (selector) => {
    const ok = await evaluate("(function(){var el=document.querySelector(" + JSON.stringify(selector) + ");if(!el)return false;el.click();return true;})()");
    await sleep(520);
    return ok;
  };
  const clickByText = async (selector, keywords) => {
    return evaluate("(function(){var list=[...document.querySelectorAll(" + JSON.stringify(selector) + ")];" +
      "for(var i=0;i<list.length;i++){if(list[i].innerText.indexOf(" + JSON.stringify(keywords) + ")>=0){list[i].click();return true;}}return false;})()");
  };
  const fill = (selector, value) => evaluate("(function(){var el=document.querySelector(" + JSON.stringify(selector) + ");if(!el)return false;" +
    "var setter=Object.getOwnPropertyDescriptor(el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:el.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype,'value').set;" +
    "setter.call(el," + JSON.stringify(value) + ");el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));return true;})()");

  console.log("==============================================================");
  console.log("   答案群岛 · 界面交互自动化测试（E2E）");
  console.log("   目标：" + BASE);
  console.log("==============================================================\n");

  /* ---------- 零、访问码进入空间 ---------- */
  console.log("【零】访问码进入空间");
  await goto("/");
  check("未登录时显示访问码登录页", await waitFor("!!document.querySelector('#loginNickname')"));
  await click(".arrival button");
  check("开场结束后可以操作登录页", await count(".arrival")===0);
  await fill("#loginNickname", TEST_NICKNAME);
  await fill("#loginCode", "WRONG1");
  await evaluate("document.querySelector('.login-form .btn[type=submit]').click()");
  await sleep(1400);
  check("错误访问码会被拒绝", (await text("#loginError")).includes("访问码不正确"));
  await fill("#loginCode", ACCESS_CODE);
  await evaluate("document.querySelector('.login-form .btn[type=submit]').click()");
  await sleep(2600);
  check("昵称 + 访问码可以进入答案群岛", await waitFor("!!document.querySelector('.hub-page')"));
  check("顶栏显示当前昵称", (await text("#userName")) === TEST_NICKNAME);
  const worldReady="!!document.querySelector('.in-3d .walk-world')";
  const atObject=id=>"document.querySelector('.reading-room')?.dataset.near==="+JSON.stringify(id);
  const keyPress=(code,down)=>cdp.send("Input.dispatchKeyEvent",{type:down?"keyDown":"keyUp",key:code.slice(3).toLowerCase(),code},s);
  const pressKey=async code=>{await keyPress(code,true);await keyPress(code,false);};
  const viaGuide=async (id)=>{
    await click(".walk-guide");await click('.walk-lead[data-go="'+id+'"]');
    return waitFor(atObject(id),23000);
  };
  check("藏书阁成功进入 3D",await waitFor(worldReady,14000));
  await click(".wardrobe-button");
  check("衣橱提供六套造型",await count(".closet-rack button")===6);
  check("可旋转的试穿预览",await waitFor("document.querySelector('.wardrobe[open] canvas')?.width>100"));
  await click("[data-wear=ram]");await click("[data-pose=wave]");await click("[data-turn]");
  check("瑞羊迎春可试穿和招手",await count('[data-pose=wave][aria-pressed="true"]')===1&&(await text(".closet-stamp"))==="羊年限定");
  await click(".wear");check("第三人称穿戴羊年限定",await count('.reading-room[data-outfit=ram]')===1);
  await click(".wardrobe-button");await click("[data-wear=fox]");await click(".closet-x");
  check("取消试穿保留之前的角色",await count(".reading-room[data-outfit=ram]")===1);
  check("五个场景物件均可自动带路", await count(".walk-mark")===5 && await count(".walk-lead")===5);
  await pressKey("KeyV");
  check("V 切换第一人称",await waitFor("!!document.querySelector('[data-view=first]')"));
  await pressKey("KeyR");
  check("R 返回入口和跟随视角",await waitFor("!!document.querySelector('[data-view=follow]')"));
  await keyPress("KeyW",true);await sleep(470);await keyPress("KeyW",false);
  await click(".walk-guide");
  check("按 W 真实改变了地图位置",await evaluate("parseFloat(document.querySelector('.walk-plan i').style.top)<73.7"));
  await click(".walk-close");await pressKey("KeyR");
  check("走近留声机才出现音乐操作",await viaGuide("music"));
  await click(".walk-action");
  check("留声机可打开音乐面板",await count(".music-panel:not([hidden])")===1);
  const fixedClose=async (btn,body)=>evaluate(`(()=>{const b=document.querySelector('${btn}'),p=document.querySelector('${body}');if(!b||!p)return false;const top=b.getBoundingClientRect().y;p.style.maxHeight='95px';p.scrollTop=2000;const r=b.getBoundingClientRect();return p.scrollTop>0&&r.height>=43&&r.y>=0&&r.bottom<=innerHeight&&Math.abs(top-r.y)<1&&b.contains(document.elementFromPoint(r.x+23,r.y+20))})()`);
  check("音乐列表滚动后关闭按钮固定可点",await fixedClose(".music-close",".music-body"));
  await evaluate("window.radioClose=document.querySelector('.music-close')");
  await click(".music-tab:not(.is-on)");
  check("电台切换曲库时保留原关闭按钮",await evaluate("window.radioClose===document.querySelector('.music-close')"));
  await click("[data-list=ambient]");
  const audioClick=selector=>cdp.send("Runtime.evaluate",{expression:"document.querySelector("+JSON.stringify(selector)+").click()",userGesture:true},s);
  await audioClick("[data-fx=orbit]");await audioClick(".music-btn--play");
  check("环绕曲目开始播放并有真实进度",await waitFor("+document.querySelector('.radio-seek input')?.value>3"));
  check("内置氛围曲目 5 首",await count(".music-track")===5);
  const angle=await evaluate("document.querySelector('.music-cover').style.getPropertyValue('--azimuth')");
  await click(".radio-turn");
  check("切换环绕方向后声源方位继续变化",await text(".radio-turn")==="逆时针"&&await evaluate("document.querySelector('.music-cover').style.getPropertyValue('--azimuth')")!==angle);
  await fill(".radio-orbit input","7");await fill(".radio-settings select","one");
  check("记住环绕速度与循环方式",await evaluate("(()=>{const v=JSON.parse(localStorage.getItem('dsh408.music.v1'));return v.rate===7&&v.order==='one'&&v.direction===-1})()"));
  await click(".music-btn--play");
  await fill(".radio-seek input","500");await sleep(250);
  const midpoint=await evaluate("+document.querySelector('.radio-seek input').value");
  await sleep(410);
  check("暂停后可定位并保持进度",midpoint===500&&await evaluate("+document.querySelector('.radio-seek input').value")===midpoint);
  await audioClick(".music-btn--play");
  check("从暂停位置续播",await waitFor("+document.querySelector('.radio-seek input').value>510"));
  await click("[data-fx=hall]");await click("[data-fx=warm]");
  check("切换音场不中断曲目",await count(".music-panel.on-air[data-space=warm]")===1);
  await click(".music-btn--play");await click(".music-close");
  await pressKey("KeyR");
  await click(".room-replay");
  check("开场可重播", await count(".arrival[open]")===1);
  await click(".arrival button");
  await click(".room-find");
  await fill(".finder input","红石");
  check("藏书阁可搜索跨空间的内容", await count(".finder-results a")>0);
  await click(".finder-top button");
  await click(".walk-spaces");
  check("绕开书桌抵达书架，停下等待确认",await waitFor(atObject("spaces"),23000) && await evaluate("location.hash==='#/hub'"));
  await pressKey("KeyE");
  await waitFor("document.querySelectorAll('.isle-card').length===23");
  check("进入学习空间后销毁 3D 场景",await count(".walk-world")===0);
  check("书架打开 23 个同级学习空间", await count(".isle-card")===23);
  check("空间目录有 5 个分类选项", await count(".shelf-tabs button")===5);
  await click('.shelf-tabs button[data-key="game"]');
  check("游戏分类同步到链接",await count(".isle-card")===7 && await evaluate("location.hash.includes('cat=game')"));
  await click('a[href*="wzry"]');
  await click(".space-crumb a");
  check("返回后保留游戏分类",await count(".isle-card")===7);
  await click(".mainnav-link[data-nav=library]");
  check("实验室可按主题选 25 个项目",await count(".shelf-card")===25);
  await fill(".hall-search input","晶胞");
  await click(".shelf-card");
  check("概念可直接打开讲义",await count(".prism-page")===1);
  check("桌面实验室左右两栏宽度适配视口",await evaluate("document.documentElement.scrollWidth-innerWidth")<=2);
  await click(".prism-crumb a");
  check("从讲义返回保留关键词",await waitFor("document.querySelector('.hall-search input')?.value==='晶胞'"));
  AUTH_COOKIE = await loginAs(TEST_NICKNAME);

  /* ---------- 一、签到页 ---------- */
  console.log("【一】签到页与抽签");
  await goto("/#/signin");
  check("签到页正常渲染", await waitFor("!!document.querySelector('.signin-page')"));
  check("桌面胶囊导航显示且有高亮块",await evaluate("document.querySelector('.nav-liquid').getBoundingClientRect().width>40&&document.querySelector('.mainnav').getBoundingClientRect().bottom<=innerHeight"));
  check("顶部导航 5 个入口", (await count(".mainnav-link")) === 5);
  const initialStatus = await apiGet("/sign/status");
  check("初始档案处于未签到状态", initialStatus.signedToday === false);
  check("摇签按钮可见", (await text(".stage-actions .btn--primary")).includes("摇今日签"));
  await click(".stage-actions .btn--primary");
  await sleep(2300);
  check("抽签后出现“就签这张”", (await text(".stage-actions .btn--primary")).includes("就签这张"));
  check("抽签来源提示非空", (await text(".stage-label__hint")).length > 0);
  await clickByText(".stage-actions .btn", "再摇一次");
  await sleep(2100);
  check("可以重新摇签", (await text(".stage-actions .btn--primary")).includes("就签这张"));
  await click(".stage-actions .btn--primary");
  await sleep(2300);
  check("签到成功弹层出现", (await text(".modal-card")).includes("签到成功"));
  await click(".modal-close");
  await sleep(900);
  check("签到后显示今日已签", (await text(".streak-panel__head")).includes("今日已签"));
  check("签到连续天数 ≥ 1", Number(await text(".streak-main b")) >= 1);
  check("今日签展示 96 签编号", /\/ 96 签/.test(await text(".scene__meta-tags")) || (await count(".scene")) > 0);
  // 图鉴是懒加载的：先滚到图鉴，让可见卡片真正生成 SVG 后再断言。
  await evaluate("(function(){var el=document.getElementById('gallerySection');if(el)el.scrollIntoView({block:'start'});})()");
  await sleep(1400);
  check("96 签图鉴全部渲染", (await count(".gallery-item")) === 96);
  check("图鉴已解锁至少 1 张", (await count(".gallery-item:not(.is-locked)")) >= 1);

  const lockedClicked = await evaluate("(function(){var items=[...document.querySelectorAll('.gallery-item')];for(var i=0;i<items.length;i++){if(items[i].classList.contains('is-locked')){items[i].click();return true;}}return false;})()");
  check("点击未解锁图鉴有反馈", lockedClicked);
  await sleep(700);
  check("未解锁弹层出现", (await text(".modal-head h3")).includes("未解锁"));
  await click(".modal-close");

  check("今日宜忌卡片存在", (await count(".lucky-card")) >= 1);
  check("今日补给清单存在", (await count(".station-card")) >= 1);
  check("补给清单已完成签到", (await text(".quest-item.done")).includes("已完成"));

  // 为后半程的段位、错题本和截图播种真实学习数据。
  const seeded = await seedDemoData(bank);
  check("演示答题数据播种完成", seeded === 40, seeded + " 条");

  /* ---------- 二、考点图谱 ---------- */
  console.log("\n【二】考点图谱与筛选");
  await goto("/#/study");
  check("考点图谱正常渲染", await waitFor("!!document.querySelector('.study-page')"));
  check("40 个考点卡片", (await count(".topic-card")) === 40);
  check("全部和 4 个分科入口", (await count(".study-filters button")) === 5);
  check("考点图谱统计为 160 题", (await text(".study-hero__stats")).includes("160"));
  await fill("#topicSearch", "KMP");
  check("搜索 KMP 能筛出对应考点", await waitFor("document.querySelectorAll('.topic-card').length === 1", 4500));
  await fill("#topicSearch", "");
  check("清空搜索恢复 40 个考点", await waitFor("document.querySelectorAll('.topic-card').length === 40", 4500));
  check("主题筛选按钮存在", (await count(".filter-pill")) >= 5);

  /* ---------- 三、答题页 ---------- */
  console.log("\n【三】答题页与反馈");
  await goto("/#/quiz?topic=ds-03&count=4");
  check("答题页正常渲染", await waitFor("!!document.querySelector('.quiz-page')"));
  check("题目有 4 个选项", (await count(".option")) === 4);
  check("进度条 4 段", (await count(".quiz-progress__seg")) === 4);
  check("有作答计时", (await text(".quiz-side")).includes("作答计时"));
  check("A~D 键盘提示存在", (await text(".keyboard-hints")).includes("提交"));
  await evaluate("document.querySelectorAll('.option')[0].click()");
  await sleep(400);
  check("选项可选中", (await count(".option.is-selected")) === 1);
  await evaluate("document.querySelector('.quiz-submit-row .btn').click()");
  await sleep(1800);
  check("提交后出现判卷反馈", (await count(".feedback")) === 1);
  check("反馈包含标准解析", (await text(".note-block--wide")).includes("标准解析"));
  check("反馈包含命题陷阱", (await text(".feedback")).includes("命题陷阱"));
  await clickByText(".feedback-actions .btn", "去错题本");
  await sleep(1600);

  /* ---------- 四、错题档案 ---------- */
  console.log("\n【四】错题档案");
  check("错题本正常渲染", await waitFor("!!document.querySelector('.wrong-page')"));
  check("错题卡片数量 ≥ 1", (await count(".wrong-card")) >= 1);
  check("四块诊断齐全", (await text(".wrong-card.open")).includes("错因分析")
    && (await text(".wrong-card.open")).includes("解题路径")
    && (await text(".wrong-card.open")).includes("考点定位")
    && (await text(".wrong-card.open")).includes("巩固建议"));
  check("错题本有来源与标签", (await text(".wrong-card.open")).includes("真题考点"));
  await fill(".wrong-card.open textarea", "测试笔记：我先圈限定词，再排错。");
  await clickByText(".wrong-card.open .wrong-actions .btn", "保存笔记");
  await sleep(900);
  check("错题笔记保存成功", (await text(".toast-root")).includes("笔记已保存"));

  const redoQid = await evaluate("(function(){var el=document.querySelector('.wrong-card.open');return el?el.id.replace('wrong-',''):'';})()");
  check("可以找到重做错题的入口", Boolean(redoQid), redoQid);
  await clickByText(".wrong-card.open .wrong-actions .btn", "重做这道");
  await sleep(2200);
  check("单题重做进入答题页", (await count(".option")) === 4);
  const answerIndex = bank.has(redoQid) ? bank.get(redoQid).answer : 0;
  const wrongChoice = (answerIndex + 1) % 4;
  await evaluate("document.querySelectorAll('.option')[" + wrongChoice + "].click()");
  await sleep(300);
  await evaluate("document.querySelector('.quiz-submit-row .btn').click()");
  await sleep(1700);
  check("故意答错会进入错题反馈", (await text(".feedback-banner")).includes("错误") || (await text(".feedback-banner")).includes("错题本") || (await count(".feedback-banner--wrong")) === 1);
  await clickByText(".feedback-actions .btn", "查看本组成绩");
  await sleep(1900);
  check("答题结算页出现", (await count(".quiz-summary")) === 1);
  check("结算显示本组命中率", (await text(".summary-stats")).includes("命中率"));
  await goto("/#/wrong");
  check("回车错题本仍正常", await waitFor("!!document.querySelector('.wrong-page')"));
  const opened = await evaluate("(function(){var el=document.querySelector('.wrong-card.open');if(!el){var head=document.querySelector('.wrong-card__head');if(head){head.click();return true;}}return false;})()");
  if (opened) await sleep(500);
  const masterClicked = await clickByText(".wrong-card.open .wrong-actions .btn", "标记为已掌握");
  await sleep(1400);
  check("错题可以标记已掌握", masterClicked);
  check("错题状态更新为已掌握", (await count(".wrong-card--mastered")) >= 1);

  /* ---------- 五、段位与版权 ---------- */
  console.log("\n【五】学力报告与版权");
  await goto("/#/profile");
  check("学力档案正常渲染", await waitFor("!!document.querySelector('.report-hero')"));
  check("研值在 0-1000 内", Number(await text(".score-ring__label b")) >= 0 && Number(await text(".score-ring__label b")) <= 1000);
  check("段位名称非空", (await text(".tier-badge")).length > 2);
  check("六维雷达图 6 个标签", (await count(".radar-label")) === 6);
  check("四科体检 4 条", (await count(".subject-bar")) === 4);
  check("徽章墙 10 枚", (await count(".badge-item")) === 10);
  check("学习处方至少 3 条", (await count(".advice-item")) >= 3);
  check("最近答题有记录", (await count(".recent-row")) >= 1);
  check("报告包含版权文案", (await text(".profile-page")).includes("版权"));
  check("段位页有切换用户入口", (await count(".page-head__actions button")) >= 1);
  const copied = await evaluate("(function(){var l=[...document.querySelectorAll('.report-actions .btn')].find(x=>x.innerText.indexOf('复制报告摘要')>=0);if(!l)return false;l.click();return true;})()");
  await sleep(600);
  check("复制报告摘要按钮可点击", copied);
  // Keep a record of the actual PNG even when a slow render delays the toast.
  await evaluate(`(()=>{
    const create=URL.createObjectURL;
    URL.createObjectURL=function(blob){
      if(blob?.type==="image/png")window.reportPngBytes=blob.size;
      return create.call(this,blob);
    };
  })()`);
  const savedReport = await clickByText(".report-actions .btn", "保存学力档案");
  check("学力档案可以导出 PNG", savedReport && await waitFor("window.reportPngBytes>1024 && document.querySelector('.toast-root')?.innerText.includes('学力档案已保存')",10000));

  await click("#aboutBtn");
  await sleep(700);
  check("关于作品弹层出现", (await text(".modal-card")).includes("海边藏书阁"));
  check("关于作品声明版权归罗天祥", (await text(".modal-card")).includes("罗天祥"));
  await click(".modal-close");

  /* ---------- 六、补给宇宙 ---------- */
  console.log("\n【六】答案群岛与多空间");
  await goto("/#/hub");
  check("补给宇宙大厅正常渲染", await waitFor("!!document.querySelector('.hub-page')"));
  check("从课程返回记住上次站位",await waitFor(atObject("spaces"),10000));
  await click(".walk-mode");
  check("轻量版保留五个直接入口",await count(".room-pin")===5 && await count(".walk-world")===0);
  await click(".pin-spaces");
  check("学习空间可从大厅再次进入", (await count(".isle-card")) === 23);
  await click("#tideDock");
  await sleep(500);
  check("主题面板包含 7 个主题", (await count("#skins button")) === 7);
  await click("#skins button:last-child");
  await sleep(750);
  check("羊年限定主题可切换", (await evaluate("document.documentElement.dataset.skin")) === "sheep");
  check("羊年限定主题已写入存储", (await evaluate("localStorage.getItem('isles17:skin')")) === "6");
  await click("#skins button:first-child");
  await sleep(750);
  await click("#leave");
  await sleep(300);
  await click('a[href*="kaoyan-math"]');
  await sleep(1200);
  check("数学空间正常打开", await waitFor("!!document.querySelector('.space-mode-formula')"));
  await click(".math-calc-fab");
  check("计算器滚动时关闭按钮固定可点",await fixedClose(".tool-calc .tool-close",".calc-body"));
  await click(".tool-calc .tool-close");
  check("关闭计算器后面板已卸载",await count(".tool-calc")===0);
  check("数学空间有 4 个选项", (await count(".space-option")) === 4);
  const answer=await evaluate("import('/js/spaces.js').then(m=>m.getSpace('kaoyan-math').questions[0].answer)");
  await click(".space-option:nth-child("+((answer+1)%4+1)+")");
  await sleep(400);
  check("数学空间答完出现题解", (await count(".space-explain")) === 1);
  check("数学空间有今日签按钮", (await count(".space-signin .btn")) >= 1);
  check("数学舱有科学计算器按钮", (await count(".math-calc-fab")) === 1);
  await click(".math-calc-fab");
  check("科学计算器浮窗出现", await waitFor("!!document.querySelector('.tool-calc')"));
  await fill(".calc-display", "1+2");
  await click(".calc-key--eq");
  check("科学计算器可以算 1+2", (await text(".calc-result")) === "3");
  await click(".tool-calc .tool-close");
  await click(".mainnav-link[data-nav=review]");
  await click(".shelf-card[href*=retry]");
  check("错题可返回原空间的那道题", await evaluate("location.hash.includes('id=kaoyan-math&retry=0')"));
  await click(".space-option:nth-child("+(answer+1)+")");
  check("重做答对后可以返回错题本",await count(".space-explain.is-correct")===1);
  await click(".space-play .btn--primary");
  check("答对的本地题移出待练列表",await waitFor("location.hash==='#/review' && document.querySelector('.journals') && !document.querySelector('.shelf-card[href*=retry]')"));
  await goto("/#/spaces");
  await click('a[href*="kaoyan-english"]');
  check("英语群岛父空间打开", await waitFor("!!document.querySelector('.archipelago-page')"));
  check("英语群岛有 3 座岛", (await count(".island-card")) === 3);
  await click('a[href*="english-cet4"]');
  check("四级岛可以进入", await waitFor("!!document.querySelector('.space-mode-words')"));
  check("四级岛有 4 个选项", (await count(".space-option")) === 4);

  await goto("/#/library?book=all&level=上新");
  check("各专题本次上新共 100 条",await count(".book-list button")===100);
  await goto("/#/library?book=physics&q=双耳定位");
  check("双耳定位的讲义就绪",await text(".book-paper h2")==="双耳定位");
  await click(".book-related");
  check("新讲义可回顾基础知识",await text(".book-paper h2")==="波速与波长"&&await count(".book-caution")===1);
  await click(".book-related");
  check("原讲义可以回到延伸课程",await text(".book-paper h2")==="双耳定位");
  await goto("/#/library?book=all&level=计算");
  check("60 组可重新出题的计算练习",await count(".book-list button")===60);
  const problem=await text(".numbers label");
  await click("[data-reroll]");
  check("重新出题会更换条件",problem!==(await text(".numbers label")));
  await fill(".numbers input","0");await click(".numbers button");
  check("计算作答后展示公式和结果",(await text(".numbers p")).includes("结果为"));
  const missedNumber=await text(".numbers label");
  const result=(await text(".numbers p")).match(/结果为 ([-.\d]+)。/)[1];
  await goto("/#/review");
  check("计算错题单独记录",await waitFor("!!document.querySelector('a[href*=retry]')"));
  await click("a[href*=retry]");
  check("计算错题保留原条件",await waitFor("!!document.querySelector('.numbers')")&&await text(".numbers label")===missedNumber);
  await fill(".numbers input",result);await click(".numbers button");
  check("重算后正确判分",(await text(".numbers p")).includes("答对了"));
  await goto("/#/review");
  check("重算正确移出计算错题",!(await count("a[href*=retry]")));
  await goto("/#/library?book=datastruct");
  check("数据结构知识库 32 节",await waitFor("document.querySelectorAll('.book-list button').length===32"));
  check("数据结构配套考点 10 章",await waitFor("document.querySelectorAll('.exam-fold details').length===10"));
  await click('[data-level="推导"]');
  check("数据结构单独筛选推导",await count(".book-list button")===24);
  await click("[data-single]");
  await click("[data-answer]");
  check("随堂练习提供解析",await count(".book-choices .correct")===1&&await count("[data-continue]")===1);
  await click("[data-continue]");await click("[data-leave]");
  await click(".book-paper [href*=principles]");
  check("从知识库跳转讲义",await waitFor("!!document.querySelector('.lecture-card')"));
  await click(".prism-crumb a");
  check("返回保留专题和推导筛选",await waitFor("document.querySelectorAll('.book-list button').length===24"));
  await goto("/#/library?book=all&level=配套题");
  check("配套练习 264 题",await count(".book-list button")===264);
  /* ---------- 六B、原理实验室 3D ---------- */
  console.log("\n【六B】原理实验室 3D 与概念");
  await goto("/#/principles");
  check("原理实验室正常渲染", await waitFor("!!document.querySelector('.prism-page')"));
  check("化学有主实验与 22 个概念入口", (await count(".lesson-nav small")) === 23);
  check("化学模型支持前20号元素", (await count(".element-grid button")) === 20);
  check("情境自测有两个备选答案", (await count(".lab-case .answers button")) === 2);
  check("默认主题是化学原子结构", (await text(".prism-head h1")).includes("元素周期表与原子结构"));
  check("底部有 25 个学科 / 专题", (await count(".prism-tile")) === 25);
  check("3D 画布存在", (await count(".lab-canvas")) === 1);
  check("WebGL 3D 引擎启动", await waitFor("!!document.querySelector('.prism-stage.is-ready')", 9000));
  await click("[data-mode='2p']");
  check("轨道云讲解节面和符号", (await text(".guide-switch")).includes("节面"));
  await click("[data-mode='table']");
  check("可切换三维周期表", (await text(".prism-stage__top")).includes("118"));
  await click("[data-mode='layers']");
  const present=async()=>{await click(".expand-stage");return await waitFor("!!document.querySelector('.prism-stage.is-cinema')");};
  check("无用户手势时也能进入沉浸模式",await present());
  check("全屏只放大模型及控制区",await evaluate("document.querySelector('.is-cinema .lab-canvas').clientHeight>innerHeight*.44&&!document.querySelector('.is-cinema .prism-strip')"));
  await click("[data-act=fullscreen]");
  check("退出全屏回到原模型",await count(".prism-body .prism-stage")===1&&!await count(".in-lab-screen"));
  await cdp.send("Runtime.evaluate",{expression:"document.querySelector('.expand-stage').click()",userGesture:true},s);
  check("有用户手势时进入原生全屏",await waitFor("document.fullscreenElement===document.querySelector('.prism-stage')",3500));
  if(await count(".is-cinema"))await click("[data-act=fullscreen]");
  check("退出原生全屏清除锁定",await waitFor("!document.fullscreenElement&&!document.querySelector('.in-lab-screen')"));
  check("3D 场景有至少 4 个标注", (await count(".lab-label")) >= 4);
  check("左侧有 4 个观察点", (await count(".prism-part")) === 4);
  check("右侧有 5 个内容标签", (await count(".prism-tabs [data-tab]")) === 5);
  check("默认面板展示核心关系", (await text(".prism-panel")).includes("核心关系"));
  await click('.prism-tabs [data-tab="basic"]');
  await sleep(300);
  check("基础概念有 4 条", (await count(".concept-card")) === 4);
  check("概念卡带原创图解", (await count(".concept-card .concept-diagram")) === 4);
  await click('.prism-tabs [data-tab="basic"]');
  await sleep(200);
  await click('.concept-card .concept-know');
  await sleep(350);
  check("点“我懂了”会记录学习进度", (await text("#prismProgressText")) === "1 / 22");
  check("学习进度写入本机", (await evaluate("localStorage.getItem('isles17:prism:chemistry') || ''")).includes("同位素"));
  await click('.prism-tabs [data-tab="advanced"]');
  await sleep(300);
  check("进阶概念有 4 条", (await count(".concept-card")) === 4);
  await click('.prism-tabs [data-tab="atlas"]');
  await sleep(300);
  check("图解讲义有 22 张缩略图", (await count(".lecture-thumb")) === 22);
  check("图解讲义显示第 1 页", (await text(".lecture-top")).includes("第 1 / 22 页"));
  await click('.lecture-actions [data-lecture="1"]');
  await sleep(350);
  check("图解讲义可以翻到下一页", (await text(".lecture-top")).includes("第 2 / 22 页"));
  await click('.prism-tabs [data-tab="3d"]');
  await click('.prism-variants [data-variant="cl"]');
  check("可以切换氯元素", (await evaluate("document.querySelector('.prism-variants [data-variant=cl]').getAttribute('aria-pressed')")) === "true");
  await click('.prism-part[data-part="nucleus"]');
  check("点击原子核会高亮", (await evaluate("document.querySelector('.prism-part[data-part=nucleus]').getAttribute('aria-pressed')")) === "true");
  await click('.prism-controls [data-act="pause"]');
  check("暂停按钮变成继续", (await text('.prism-controls [data-act="pause"]')).includes("继续"));
  await goto("/#/principles?id=physics");
  check("可以切到物理电场主题", await waitFor("!!document.querySelector('.prism-page') && document.querySelector('.prism-head h1').textContent.includes('电场')", 9000));
  check("物理主题默认打开主实验", (await count(".concept-card")) === 0);
  await click('.prism-tabs [data-tab="basic"]');
  await sleep(300);
  check("物理基础概念有 4 条", (await count(".concept-card")) === 4);
  await goto("/#/principles?id=datastruct");
  check("数据结构专题可打开", await waitFor("!!document.querySelector('.prism-page') && document.querySelector('.prism-head h1').textContent.includes('二叉搜索树')", 9000));
  check("数据结构 3D 引擎启动", await waitFor("!!document.querySelector('.prism-stage.is-ready')", 9000));
  check("数据结构有中序 / 先序切换", (await count(".prism-variants [data-variant]")) === 2);
  await click('.prism-variants [data-variant="preorder"]');
  check("数据结构可切到先序遍历", (await evaluate("document.querySelector('.prism-variants [data-variant=preorder]').getAttribute('aria-pressed')")) === "true");

  await goto("/#/principles?id=physics&lesson=12");
  check("平抛模型启动",await waitFor("!!document.querySelector('.prism-stage.is-ready')"));
  await evaluate("(()=>{const s=document.querySelector('.lab-slider input');s.value=100;s.dispatchEvent(new Event('input'))})()");
  check("平抛末位置读数正确",(await text(".lab-slider output")).includes("20.00 m"));
  await click("[data-play]");
  check("演示可从头重播",await evaluate("+document.querySelector('.lab-slider input').value<100"));
  await click("[data-play]");
  check("点击暂停演示",await evaluate("document.querySelector('[data-play]').getAttribute('aria-pressed')==='false'"));
  await present();
  await evaluate("location.hash='#/library?book=physics'");
  check("沉浸模式离开页面不会残留遮罩",await waitFor("!document.querySelector('.in-lab-screen,.screen-dialog,.lab-canvas')&&!!document.querySelector('.book-paper')"));
  /* ---------- 七、移动端 ---------- */
  console.log("\n【六】移动端布局");
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 390, height: 844, deviceScaleFactor: 2, mobile: true,
  }, s);
  await goto("/#/signin");
  const mobileOverflow = await evaluate("document.documentElement.scrollWidth - window.innerWidth");
  check("移动端签到页无横向溢出", mobileOverflow <= 2, "溢出 " + mobileOverflow + "px");
  check("移动端底部导航显示", (await evaluate("getComputedStyle(document.querySelector('.mobile-tabbar')).display")) !== "none");
  check("移动端顶部导航隐藏", (await evaluate("getComputedStyle(document.querySelector('.mainnav')).display")) === "none");
  await goto("/#/quiz?qid=" + encodeURIComponent(redoQid) + "&count=1&mode=wrong");
  const quizOverflow = await evaluate("document.documentElement.scrollWidth - window.innerWidth");
  check("移动端答题页无横向溢出", quizOverflow <= 2, "溢出 " + quizOverflow + "px");
  check("移动端答题选项可见", (await count(".option")) === 4);
  await goto("/#/hub");
  const mobileHubOverflow = await evaluate("document.documentElement.scrollWidth - window.innerWidth");
  check("移动端补给宇宙无横向溢出", mobileHubOverflow <= 2, "溢出 " + mobileHubOverflow + "px");
  check("切换页面与视口仍记住羊年造型",await count(".reading-room[data-outfit=ram]")===1);
  await click(".wardrobe-button");
  check("手机衣橱没有横向溢出",await evaluate("(()=>{const b=document.querySelector('.wardrobe');return b.scrollWidth<=b.clientWidth+1&&b.getBoundingClientRect().right<=innerWidth})()"));
  await click("[data-wear=panda]");await click(".wear");
  check("轻量大厅可以选择下次显示的角色",await count(".reading-room[data-outfit=panda]")===1);
  check("移动端五个物件和四个快捷入口",await count(".room-pin")===5 && await count(".room-menu a")===4);
  check("移动端可左右浏览藏书阁", await evaluate("document.querySelector('.room-pan').scrollWidth > innerWidth"));
  await click(".walk-mode");
  check("移动端切回 3D 后有摇杆",await waitFor("document.querySelector('.in-3d .walk-stick')?.clientWidth>85",12000));
  await click(".walk-reset");
  const stick=await evaluate("(()=>{const r=document.querySelector('.walk-stick').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,id:1}})()");
  const touch=(type,touchPoints)=>cdp.send("Input.dispatchTouchEvent",{type,touchPoints},s);
  await cdp.send("Emulation.setTouchEmulationEnabled",{enabled:true,maxTouchPoints:3},s);
  await touch("touchStart",[stick]);
  const push={...stick,y:stick.y-38};
  await touch("touchMove",[push]);await sleep(420);
  await touch("touchStart",[push,{x:318,y:320,id:2}]);
  await touch("touchMove",[push,{x:225,y:327,id:2}]);await sleep(320);
  await touch("touchEnd",[]);
  await click(".walk-guide");
  check("移动端同时拖动摇杆和转向",await evaluate("(()=>{let el=document.querySelector('.walk-plan i');return parseFloat(el.style.top)<73.7&&Math.abs(parseFloat(el.style.rotate))>.05;})()"));
  await click(".walk-close");await click(".walk-reset");
  check("带路到笔记本后可互动",await viaGuide("review"));
  await click(".walk-action");
  check("进入本机错题本",await waitFor("!!document.querySelector('.journals') && location.hash==='#/review'"));
  await goto("/#/hub");await waitFor(worldReady,12000);
  await click(".walk-guide");await click(".walk-direct");
  check("移动端快捷入口直达学习空间",await count(".isle-card")===23);
  await goto("/#/space?id=wzry");
  const mobileSpaceOverflow = await evaluate("document.documentElement.scrollWidth - window.innerWidth");
  check("移动端游戏空间无横向溢出", mobileSpaceOverflow <= 2, "溢出 " + mobileSpaceOverflow + "px");
  check("移动端游戏空间有 4 个选项", (await count(".space-option")) === 4);
  await click(".within button:nth-child(3)");
  check("游戏空间可直达放映厅",await count(".lesson17[open]")===1);
  check("移动端游戏空间也显示液态 Dock", (await evaluate("getComputedStyle(document.querySelector('.mobile-tabbar')).display")) !== "none");
  check("游戏空间导航高亮正确", (await text(".mobile-tabbar .active")).includes("学习空间") && await count(".within button")===4);

  /* 移动端原理实验室 */
  await goto("/#/principles");
  check("移动端原理实验室正常渲染", await waitFor("!!document.querySelector('.prism-page')"));
  check("移动端 3D 引擎启动", await waitFor("!!document.querySelector('.prism-stage.is-ready')", 9000));
  check("手机可进入沉浸模式",await present());
  await cdp.send("Emulation.setDeviceMetricsOverride",{width:844,height:390,deviceScaleFactor:1,mobile:true},s);
  await sleep(700);
  check("横屏操作区与模型均在屏内",await evaluate("(()=>{const r=document.querySelector('[data-act=fullscreen]').getBoundingClientRect();return r.right<=innerWidth&&r.bottom<=innerHeight&&r.y>0&&document.querySelector('.lab-canvas').clientHeight>265})()"));
  await cdp.send("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:2,mobile:true},s);
  await sleep(500);await click("[data-act=fullscreen]");
  check("横竖屏切换后退出，工具栏只留一份",await count(".prism-stage")===1&&!await count(".screen-dialog"));
  const prismOverflow = await evaluate("document.documentElement.scrollWidth - window.innerWidth");
  check("移动端原理实验室无横向溢出", prismOverflow <= 2, "溢出 " + prismOverflow + "px");
  check("手机预览不继承桌面溢出缩放",await evaluate("Math.abs(visualViewport.scale-1)<.02"));
  const canvasH = await evaluate("Math.round(document.querySelector('.lab-canvas').getBoundingClientRect().height)");
  check("移动端 3D 画布高度充足", canvasH >= 280, "高度 " + canvasH + "px");
  await sleep(500);
  const visibleLabels = await evaluate("document.querySelectorAll('.lab-label:not([hidden])').length");
  check("移动端只显示当前标注", visibleLabels === 1, "显示 " + visibleLabels + " 个");
  const stripScroll = await evaluate("(function(){var t=document.querySelector('.prism-strip__track');return t.scrollWidth>t.clientWidth+20;})()");
  check("移动端学科胶片可横向滑动", stripScroll === true);
  check("实验页可以直接切换主题",await evaluate("document.querySelector('#tideDock').getBoundingClientRect().height >= 42"));
  check("移动端实验保留统一导航", (await text(".mobile-tabbar .active")).includes("实验室"));
  await click('.prism-tabs [data-tab="basic"]');
  await sleep(350);
  check("移动端基础概念有 4 条", (await count(".concept-card")) === 4);
  await click('.prism-part[data-part="nucleus"]');
  await sleep(350);
  check("移动端可点结构切换标注", (await evaluate("document.querySelector('.prism-part[data-part=nucleus]').getAttribute('aria-pressed')")) === "true");
  await goto("/#/hub");
  check("移动端可返回藏书阁",await waitFor(worldReady,12000));
  check("3D 模式下控制条无横向溢出",await evaluate("document.documentElement.scrollWidth<=innerWidth+1"));
  await evaluate("document.querySelector('.walk-world').dispatchEvent(new Event('webglcontextlost',{cancelable:true}))");
  check("丢失绘图上下文后自动恢复轻量入口",await waitFor("!document.querySelector('.walk-world')&&document.querySelector('.room-pan').clientWidth>0"));

  /* ---------- 七、接口与数据 ---------- */
  console.log("\n【七】接口与数据完整性");
  const health = await apiGet("/health");
  check("健康检查通过", health.ok === true);
  check("题库 40 个考点 / 160 题", health.topics === 40 && health.questions === 160);
  check("签到画面恰好 96 种", health.scenes === 96);
  const scenes = await apiGet("/scenes");
  check("图鉴接口返回 96 张", scenes.total === 96 && scenes.scenes.length === 96);
  const meta = await apiGet("/meta");
  check("四个科目齐全", meta.subjects.length === 4);
  check("每个科目 10 个考点", meta.subjects.every((item) => item.topics.length === 10));
  const profile = await apiGet("/profile");
  check("段位接口返回六维数据", profile.dimensions.length === 6);
  check("人格接口返回称号", Boolean(profile.personality && profile.personality.title));
  check("签到接口记录连续天数", (await apiGet("/sign/status")).streak >= 1);
  const mainMeta = await apiGet("/meta");
  const otherCookie = await loginAs("测试同学B");
  const otherRes = await (await fetch(BASE + "/api/meta", { headers: { Cookie: otherCookie } })).json();
  check("不同昵称各自独立档案",
    mainMeta.totalAnswered > 0 && otherRes.ok && otherRes.data.totalAnswered === 0,
    "A=" + mainMeta.totalAnswered + " 题 / B=" + (otherRes.data ? otherRes.data.totalAnswered : "?") + " 题");

  /* ---------- 八、JS 异常 ---------- */
  console.log("\n【八】页面脚本异常");
  check("页面无 JavaScript 异常", jsErrors.length === 0, jsErrors.slice(0, 3).join(" | "));

  /* ---------- 报告 ---------- */
  const now = new Date().toLocaleString("zh-CN");
  const lines = [
    "# 答案群岛 · 自动化测试报告",
    "",
    "- 测试时间：" + now,
    "- 目标地址：" + BASE,
    "- 浏览器：Microsoft Edge（headless / CDP）",
    "- 测试方式：真实页面点击、输入、截图；接口与题库数据交叉校验",
    "- 结果：**" + pass + " 通过 / " + fail + " 失败 / 共 " + (pass + fail) + " 项**",
    "",
    "## 详细结果",
    "",
    "| # | 结果 | 检查项 | 备注 |",
    "| --- | --- | --- | --- |",
    ...checks.map((item, index) => "| " + (index + 1) + " | " + (item.ok ? "✅ 通过" : "❌ 失败") + " | " + item.name + " | " + String(item.detail || "").replace(/\|/g, "/") + " |"),
    "",
    "## JavaScript 异常",
    "",
    jsErrors.length ? jsErrors.map((e) => "- " + e).join("\n") : "无。",
    "",
    "## 版权",
    "",
    "本产品全部版权归 **罗天祥** 所有。",
  ];
  fs.writeFileSync(REPORT, lines.join("\n"), "utf8");
  console.log("\n==============================================================");
  console.log("   结果：" + pass + " 通过 / " + fail + " 失败 / 共 " + (pass + fail) + " 项");
  console.log("   报告：" + REPORT);
  console.log("==============================================================");

  await cdp.send("Target.closeTarget", { targetId: target.targetId });
  await cdp.send("Browser.close").catch(()=>{});
  edge.kill();
  await sleep(400);
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) { /* ignore */ }
  process.exit(fail ? 2 : 0);
}

main().catch((error) => {
  console.error("\n测试执行失败：" + error.stack);
  process.exit(1);
});
