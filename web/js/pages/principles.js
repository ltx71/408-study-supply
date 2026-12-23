import {labScreen} from "../lab-screen.js?v=233";
import {stepFigure} from "../step-figure.js?v=233";
import {safeBack} from "../journey.js";
import {mountCase} from "../cases.js";
import {lessonFor} from "../experiments.js?v=233";
import {directory,tracks,branchFor} from "../paths.js?v=233";
import {elements,picker} from "../elements.js";
/* 原理实验室 · 3D 交互 + 基础/进阶概念 + 图解
 * © 2026 罗天祥
 */
import { PRINCIPLES, PRINCIPLES_BY_ID } from "../principles-data.js?v=233";

import { getSpace } from "../spaces.js";
import { islands } from "../islands.js?v=181";

const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export async function render(view, ctx) {
  const id = ctx.route.query.id || "chemistry";
  if(!Object.hasOwn(PRINCIPLES_BY_ID,id)){
    view.innerHTML='<div class="hall hall-empty"><h1>找不到这个实验</h1><a class="btn" href="#/library">打开实验目录</a></div>';
    return {title:"实验目录"};
  }
  const base=PRINCIPLES_BY_ID[id];
  const lesson=Number(ctx.route.query.lesson)-1;
  const subject=Number.isInteger(lesson)&&base.concepts[lesson]?lessonFor(base,lesson):base;
  const chemistry=subject.id==="chemistry" && !subject.shape;
  const hardware=subject.id==="chip"&&!subject.shape;
  const branch=branchFor(subject.id);
  const order=directory.flatMap(([,ids])=>ids), pos=order.indexOf(subject.id);
  const prev=PRINCIPLES_BY_ID[order[(pos+order.length-1)%order.length]];
  const next=PRINCIPLES_BY_ID[order[(pos+1)%order.length]];
  const from = String(ctx.route.query.from || "");
  let back = { href: "#/hub", label: "藏书阁" };
  if (!from && branch) back={href:"#/study?subject="+branch,label:"返回"+tracks[branch][0]};
  if (from.startsWith("space:")) {
    const sid = from.slice(6);
    const sp = getSpace(sid);
    if (sp) back = { href: "#/space?id=" + encodeURIComponent(sid), label: "返回 " + sp.name };
  } else if (from.startsWith("lab:")) {
    const idx = Number(from.slice(4));
    if (Number.isInteger(idx) && islands[idx]) back = { href: "#/space?id=lab-" + idx, label: "返回 " + islands[idx][0] + " · " + islands[idx][1] };
  }
  if(from.startsWith("study:") && Object.hasOwn(tracks,from.slice(6))) back={href:"#/study?subject="+from.slice(6),label:"返回"+tracks[from.slice(6)][0]};
  if(from==="space:kaoyan408")back={href:"#/signin",label:"返回 408 分科"};
  if(from==="library")back={href:"#/library",label:"实验目录"};
  if(ctx.route.query.back)back={href:safeBack(ctx.route.query.back,"#/library"),label:ctx.route.query.back==="#/progress"?"学习记录":ctx.route.query.back.includes("book=")?"返回知识库":"返回列表"};
  const fromQs=(from?"&from="+encodeURIComponent(from):"")+(ctx.route.query.back?"&back="+encodeURIComponent(back.href):"");
  const link=i=>"#/principles?id="+subject.id+(i>=0?"&lesson="+(i+1):"")+fromQs;
  const reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) || document.body.classList.contains("fx-lite");

  view.innerHTML = "";
  const page = document.createElement("div");
  page.className = "prism-page";
  page.style.setProperty("--p-accent", subject.tone || "#7fe3d4");
  page.dataset.subject = subject.id;
  if(subject.shape) page.dataset.lesson=lesson+1;
  page.innerHTML = `
    <div class="prism-shell">
      <div class="prism-crumb">
        <a href="${esc(back.href)}">← ${esc(back.label)}</a>${back.href.startsWith("#/library")?"":`<i>/</i><a href="#/library">实验目录</a>`}<i>/</i><b>${esc(subject.name)}</b>
        <a class="book-link" href="#/library?book=${id}${subject.shape?"&focus="+id+"."+(lesson+1):""}">知识库 · 练习 ↗</a><span class="prism-crumb__count">${String(pos + 1).padStart(2, "0")} / ${PRINCIPLES.length}</span>
      </div>
      <header class="prism-head">
        <div class="prism-head__copy">
          <div class="prism-eyebrow"><span class="prism-dot"></span>${esc(subject.eyebrow)}</div>
          <h1>${esc(subject.title)}</h1>
          <p>${esc(subject.lead)}</p>
        </div>
        <div class="prism-stats">
          ${(subject.stats || []).map((s) => `<span><small>${esc(s.label)}</small><b>${esc(s.value)}</b></span>`).join("")}
        </div>
      </header>

      <nav class="lesson-nav" aria-label="本课模型">
        ${["主实验",...base.concepts.map(c=>c.term)].map((title,i)=>`<a href="${link(i-1)}" aria-current="${(i===0?!subject.shape:lesson===i-1)?'page':'false'}"><small>${i===0?"3D":String(i).padStart(2,"0")}</small> ${esc(title)}</a>`).join("")}
        ${branch ? `<a href="#/study?subject=${branch}">分科练习 ↗</a>` : ""}
        ${["computer","kaoyan408"].includes(subject.id)?`<a href="#/principles?id=chip${fromQs}">拆 CPU ↗</a>`:""}
      </nav>
      <div class="prism-body">
        <aside class="prism-side" aria-label="结构与观察点">
          <div class="prism-side__head"><small>STRUCTURE / 结构</small><b>先看哪里？</b></div>
          <div class="prism-parts">
            ${(subject.parts || []).map((p, i) => `<button type="button" class="prism-part" data-part="${esc(p.id)}" aria-pressed="${i === 0}">
              <i>${String(i + 1).padStart(2, "0")}</i><span><b>${esc(p.label)}</b><small>${esc(p.hint)}</small></span>
            </button>`).join("")}
          </div>
          <div class="prism-tip">
            <b>怎么玩</b>
            <p>拖动旋转 · 滚轮 / 双指缩放 · 点结构高亮 · 点标注看位置。用按钮切换观察对象。</p>
          </div>
        </aside>

        <section class="prism-stage" aria-label="3D 原理图">
          <div class="prism-stage__top">
            <div><small>${subject.shape?"3D · 概念示意":"3D · 主实验"}</small><b>${esc(subject.shape?subject.title:subject.name+" · "+subject.mark)}</b></div>
            <span class="prism-stage__chip" id="labStatus">拖动旋转</span>
            <button class="expand-stage" aria-label="全屏观察">⛶ 全屏</button>
          </div>
          ${chemistry?`<div class="atom-modes" role="group" aria-label="原子视图">
            <button data-mode="layers" aria-pressed="true">电子层</button><button data-mode="1s">1s 云</button><button data-mode="2p">2pₓ 云</button><button data-mode="table">周期表</button></div>`:""}
          <div class="prism-view">
            <canvas class="lab-canvas" aria-label="${esc(subject.name)} 3D 原理交互图"></canvas>
            <svg class="lab-leaders" aria-hidden="true"></svg>
            <div class="lab-labels"></div>
            <div class="lab-fallback" hidden>
              <b>3D 画布没有启动</b>
              <p>当前浏览器可能关闭了 WebGL。右侧的基础概念、进阶概念和图解仍然可以正常阅读。</p>
            </div>
            <div class="lab-loading"><span></span><b>正在装配 3D 模型…</b></div>
          </div>
          ${chemistry ? `<div class="prism-variants"><small>中性原子 · 前 20 号</small>${picker()}</div>` : (subject.variants || []).length ? `<div class="prism-variants"><small>切换观察对象</small><div>${subject.variants.map((v, i) => `<button type="button" data-variant="${esc(v.id)}" aria-pressed="${i === 0}">${esc(v.label)}</button>`).join("")}</div></div>` : ""}
          <div class="lab-slider" hidden><button type="button" data-play>▶ 演示</button><output></output><input type="range" min="0" max="100" value="${hardware?86:chemistry?50:0}" aria-label="${hardware?"分解程度":chemistry?"电子层显示比例":"演示进度"}"></div>
          <div class="prism-controls" role="group" aria-label="3D 控制">
            <button type="button" data-act="pause" aria-pressed="false">暂停</button>
            <button type="button" data-act="auto" aria-pressed="true">自转</button>
            <button type="button" data-act="reset">复位</button>
            <button type="button" data-act="labels" aria-pressed="true">标注</button>
            <button type="button" data-act="zoom-in" aria-label="放大">＋</button>
            <button type="button" data-act="zoom-out" aria-label="缩小">－</button>
            <button type="button" data-act="fullscreen">⛶ 全屏</button>
          </div>
          <div class="guide-steps">
            <div class="guide-switch" aria-live="polite"></div>
            <div><button type="button" data-prev aria-label="上一步">←</button><strong></strong><button type="button" data-next>下一步</button></div>
            <p></p>
          </div>
        </section>

        <aside class="prism-info" aria-label="原理与概念">
          <div class="prism-tabs" role="tablist" aria-label="内容切换">
            <button type="button" role="tab" data-tab="3d" aria-selected="true">原理</button>
            <button type="button" role="tab" data-tab="basic" aria-selected="false">基础</button>
            <button type="button" role="tab" data-tab="advanced" aria-selected="false">进阶</button>
            ${base.concepts.some(c=>c.level==="推导")?'<button type="button" role="tab" data-tab="proof" aria-selected="false">推导</button>':""}
            <button type="button" role="tab" data-tab="atlas" aria-selected="false">讲义</button>
          </div>
          <div class="prism-progress" aria-label="学习进度">
            <span>概念进度</span>
            <i><b id="prismProgressBar"></b></i>
            <em id="prismProgressText">0 / ${base.concepts.length}</em>
          </div>
          <div class="prism-complete" id="prismComplete" hidden></div>
          <div class="prism-panel" id="prismPanel"></div>
        </aside>
      </div>

      <section class="lab-case" aria-label="情境练习"></section>
      <div class="prism-strip" aria-label="切换学科">
        <div class="prism-strip__label"><small>SUBJECTS</small><b>${PRINCIPLES.length} 个专题</b></div>
        <div class="prism-strip__track">
          ${directory.map(([name,ids])=>`<div class="prism-strip__group"><small>${name}</small><div>${ids.map(id=>tile(PRINCIPLES_BY_ID[id])).join("")}</div></div>`).join("")}
        </div>
        <div class="prism-strip__nav">
          <a href="#/principles?id=${esc(prev.id)}${fromQs}" title="${esc(prev.name)}">‹ ${esc(prev.name)}</a>
          <a href="#/principles?id=${esc(next.id)}${fromQs}" title="${esc(next.name)}">${esc(next.name)} ›</a>
        </div>
      </div>
      <footer class="prism-foot">
        <div>
          <span>3D 模型、标注与概念图解均为原创教学可视化，不使用游戏官方素材。© 2026 罗天祥</span>
          <details class="prism-refs">
            <summary>教材与延伸阅读</summary>
            <div>
              <a href="https://openstax.org/books/chemistry-2e/pages/1-introduction" target="_blank" rel="noopener">OpenStax Chemistry 2e</a>
              <a href="https://openstax.org/books/university-physics-volume-2/pages/1-introduction" target="_blank" rel="noopener">OpenStax University Physics Vol.2</a>
              <a href="https://openstax.org/books/biology-2e/pages/1-introduction" target="_blank" rel="noopener">OpenStax Biology 2e</a>
              <a href="https://openstax.org/books/calculus-volume-1/pages/1-introduction" target="_blank" rel="noopener">OpenStax Calculus Vol.1</a>
              <a href="https://www.rfc-editor.org/rfc/rfc9293.html" target="_blank" rel="noopener">TCP · RFC 9293</a>
              <a href="https://www.intel.com/content/www/us/en/support/articles/000005670/processors.html" target="_blank" rel="noopener">Intel · 处理器封装</a>
              <a href="https://pubchem.ncbi.nlm.nih.gov/periodic-table/" target="_blank" rel="noopener">PubChem · 元素周期表</a>
              <a href="https://csapp.cs.cmu.edu/" target="_blank" rel="noopener">CS:APP</a>
              <a href="https://pages.cs.wisc.edu/~remzi/OSTEP/" target="_blank" rel="noopener">OSTEP</a>
              <a href="https://docs.oracle.com/en/java/javase/17/gctuning/" target="_blank" rel="noopener">Oracle Java GC Tuning</a>
              <a href="https://minecraft.wiki/w/Redstone_circuit" target="_blank" rel="noopener">Minecraft Wiki · Redstone</a>
              <a href="https://www.leagueoflegends.com/zh-cn/how-to-play/" target="_blank" rel="noopener">LOL 玩法</a>
              <a href="https://pvp.qq.com/" target="_blank" rel="noopener">王者荣耀官网</a>
              <a href="https://ys.mihoyo.com/" target="_blank" rel="noopener">原神官网</a>
              <a href="https://mc.kurogames.com/" target="_blank" rel="noopener">鸣潮官网</a>
            </div>
            <p>教材与官方资料归各自权利人；本站只做原创可视化与学习导读，不复制教材原文、游戏角色或官方图片。游戏机制与数值以当前版本为准。</p>
          </details>
        </div>
        <span>答案群岛 · 原理实验室 · v1.8.3</span>
      </footer>
    </div>`;

  function tile(p) {
    return `<a class="prism-tile${p.id === subject.id ? " is-on" : ""}" href="#/principles?id=${esc(p.id)}${fromQs}" style="--tile:${esc(p.tone)}" aria-current="${p.id === subject.id ? "page" : "false"}"><i>${esc(p.mark)}</i><span>${esc(p.name)}</span></a>`;
  }

  const practice=page.querySelector(".lab-case");
  mountCase(practice,subject.id,"#/principles?id="+next.id+fromQs,esc(back.href));
  view.appendChild(page);
  page.classList.add("page-enter");

  page.addEventListener("click",event=>{
    if(event.target.closest("[data-practice]"))practice.scrollIntoView({block:"center"});
  });
  const panel = page.querySelector("#prismPanel");
  const tabs = [...page.querySelectorAll(".prism-tabs [data-tab]")];
  const parts = [...page.querySelectorAll(".prism-part")];
  const variants = [...page.querySelectorAll("[data-variant]")];
  const status = page.querySelector("#labStatus");
  const stage = page.querySelector(".prism-stage");
  let engine = null;
  const screen=labScreen(stage,()=>engine?.resize());
  stage.querySelector(".expand-stage").onclick=screen.toggle;
  const slider=stage.querySelector(".lab-slider"), progress=slider.querySelector("input");
  const output=slider.querySelector("output");
  let mode="layers",elementKey="na",symbols=[];
  const play=slider.querySelector("[data-play]");
  let demo=0;
  function stopDemo(){
    cancelAnimationFrame(demo);demo=0;
    play.textContent="▶ 演示";play.setAttribute("aria-pressed","false");
  }
  function startDemo(){
    if(demo){stopDemo();return;}
    if(paused)stage.querySelector('[data-act="pause"]').click();
    const begin=performance.now(),from=+progress.value>=95?0:+progress.value;
    let last=-1;
    function frame(now){
      if(!stage.isConnected||document.hidden){stopDemo();return;}
      const x=Math.min(100,Math.round(from+(now-begin)/80));
      if(x!==last){scrub(x);last=x;}
      if(x===100){stopDemo();return;}
      demo=requestAnimationFrame(frame);
    }
    play.textContent="停下";play.setAttribute("aria-pressed","true");
    demo=requestAnimationFrame(frame);
  }
  play.onclick=startDemo;
  function scrub(value){
    if(!engine?.adjustable)return;
    progress.value=value;
    const x=Number(progress.value)/100;
    output.textContent=engine.progress(x);
    progress.style.setProperty("--fill",progress.value+"%");
    progress.setAttribute("aria-valuetext",output.textContent);
    if(hardware){
      const heat=variants.find(b=>b.dataset.variant==="heat")?.getAttribute("aria-pressed")==="true";
      const preset=heat?"heat":+progress.value?"open":"closed";
      variants.forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.variant===preset)));
      describe(preset);
    }
  }
  progress.addEventListener("input",()=>{stopDemo();scrub(progress.value);});
  function changeMode(key){
    stopDemo();mode=key;
    stage.querySelectorAll("[data-mode]").forEach(b=>b.setAttribute("aria-pressed",String(key===b.dataset.mode)));
    engine?.setMode(key);
    stage.dataset.mode=key;
    stage.querySelector(".prism-variants").hidden=slider.hidden=key!=="layers";
    if(key==="layers"){describe(elementKey);return;}
    const msg={
      "1s":"球对称。点越密，单位体积内找到电子的概率越大。",
      "2p":"两叶颜色表示波函数的相反符号。中间的 yz 平面是节面。",
      table:"点格子查原子序数。青色的前 20 号可直接打开电子层。"
    }[key];
    stage.querySelector(".prism-stage__top b").textContent=key==="table"?"118 个元素":key==="1s"?"氢原子 · 1s":"氢原子 · 2pₓ";
    guide.querySelector(".guide-switch").textContent=msg;
  }
  stage.querySelectorAll("[data-mode]").forEach(b=>b.onclick=()=>changeMode(b.dataset.mode));
  function onElement(i){
    if(i<20){
      changeMode("layers");
      variants[i].click();
    }else guide.querySelector(".guide-switch").textContent="原子序数 "+(i+1)+" · "+symbols[i]+"　中性原子有 "+(i+1)+" 个电子";
  }
  let activeTab = subject.shape?"atlas":"3d";
  let activePart = (subject.parts && subject.parts[0] && subject.parts[0].id) || "";
  const concepts=base.concepts;
  const readKey = "isles17:prism:" + subject.id;
  let readSet = new Set();
  try {
    const raw = JSON.parse(localStorage.getItem(readKey) || "[]");
    if (Array.isArray(raw)) readSet = new Set(raw.filter((x) => typeof x === "string"));
  } catch (e) { /* 隐私模式或旧数据：按未读处理 */ }
  let lectureIndex = subject.shape?lesson:0;

  function saveRead() {
    try { localStorage.setItem(readKey, JSON.stringify([...readSet])); } catch (e) { /* ignore */ }
  }

  function paintProgress() {
    const total = concepts.length;
    const done = concepts.filter((c) => readSet.has(c.term)).length;
    const bar = page.querySelector("#prismProgressBar");
    const text = page.querySelector("#prismProgressText");
    const doneBox = page.querySelector("#prismComplete");
    if (bar) bar.style.width = (total ? (done / total) * 100 : 0) + "%";
    if (text) text.textContent = done + " / " + total;
    if (doneBox) {
      if (total && done === total) {
        doneBox.hidden = false;
        doneBox.innerHTML = `<span>概念已读完 · ${done} / ${total}</span><a href="#/principles?id=${esc(next.id)}${fromQs}">去下一科：${esc(next.name)} →</a>`;
      } else {
        doneBox.hidden = true;
        doneBox.innerHTML = "";
      }
    }
  }

  const figure=i=>stepFigure(lessonFor(base,i));
  function companions(c){
    const related=c.from!=null?[c.from]:c.more||[];
    return related.map(i=>`<a class="book-related" href="#/library?book=${id}&focus=${id}.${i+1}">${c.from!=null?"回顾基础":"接着学"} · ${esc(concepts[i].term)} →</a>`).join("");
  }
  function conceptCard(c, i) {
    const read = readSet.has(c.term);
    return `<article class="concept-card${read ? " is-read" : ""}" data-term="${esc(c.term)}">
      <header><span class="concept-level concept-level--${c.level === "进阶" ? "adv" : "base"}">${esc(c.level)}</span><h3>${esc(c.term)}${c.en ? `<small>${esc(c.en)}</small>` : ""}</h3><span class="concept-step">STEP ${i + 1} / ${concepts.length}</span></header>
      ${figure(i)}<a class="to-model" href="${link(i)}">转动模型 · ${esc(c.term)} ↗</a>
      <div class="concept-chain" aria-hidden="true"><span>① 定义</span><i>→</i><span>② 直觉</span><i>→</i><span>③ 关系</span><i>→</i><span>④ 自测</span></div>
      <p class="concept-def"><b>是什么</b>${esc(c.definition)}</p>
      <p class="concept-intuition"><b>怎么理解</b>${esc(c.intuition)}</p>
      ${c.formula ? `<div class="concept-formula"><small>关键关系</small><code>${esc(c.formula)}</code></div>` : ""}
      <div class="concept-hook">“${esc(c.hook)}”</div>
      <p class="quiz-prompt">${esc(c.check.q)}</p><details class="concept-check"><summary>想好了，核对答案</summary><b>${esc(c.check.a)}</b>${c.reason?`<p>${esc(c.reason)}</p>`:""}</details>${companions(c)}
      <div class="concept-actions">
        <button type="button" class="concept-know" data-term="${esc(c.term)}" aria-pressed="${read}">${read ? "✓ 已读懂" : "○ 我懂了"}</button>
        <button type="button" class="concept-next" data-index="${i}">${i < concepts.length - 1 ? "下一张 →" : "去情境练习 →"}</button>
      </div>
    </article>`;
  }

  function setTab(tab, scroll = true) {
    activeTab = tab;
    paintPanel();
    if (scroll) panel.scrollTop = 0;
    tabs.forEach((t) => t.setAttribute("aria-selected", String(t.dataset.tab === activeTab)));
  }

  function openConcept(term, target) {
    activeTab = target;
    paintPanel();
    const tip = panel.querySelector(`.concept-card[data-term="${CSS.escape(term)}"]`);
    if (tip) tip.scrollIntoView({ block: "start", behavior: reduced ? "auto" : "smooth" });
  }

  function paintPanel() {
    tabs.forEach((t) => t.setAttribute("aria-selected", String(t.dataset.tab === activeTab)));
    paintProgress();
    const total = concepts.length;
    if (activeTab === "3d") {
      panel.innerHTML = `
        <div class="prism-principle">
          <div class="prism-principle__tag"><span>WHY IT WORKS</span><b>${esc(subject.title)}</b></div>
          <p class="prism-lead">${esc(subject.lead)}</p>
          <div class="prism-formula"><small>核心关系</small><code>${esc(subject.formula)}</code></div>
          <div class="prism-route">
            <small>推荐学习路线</small>
            <ol><li>拖 3D</li><li>读基础</li><li>进阶</li><li>图解自测</li></ol>
          </div>
          <div class="prism-points">
            <h4>把图讲给别人听</h4>
            <ol>${(subject.parts || []).slice(0, 4).map((p) => `<li><b>${esc(p.label)}</b><span>${esc(p.hint)}</span></li>`).join("")}</ol>
          </div>
          <div class="prism-next">
            <button type="button" data-tab="basic">继续看基础概念 →</button>
            <button type="button" data-tab="atlas">先看图解讲义 →</button>
          </div>
        </div>`;
    } else if (activeTab === "atlas") {
      lectureIndex = Math.max(0, Math.min(concepts.length - 1, lectureIndex));
      const lc = concepts[lectureIndex];
      panel.innerHTML = `
        <div class="prism-atlas">
          <div class="prism-atlas__head"><small>ILLUSTRATED LECTURE</small><h3>${esc(subject.name)} · 图解讲义</h3><p>先看图，再试着用自己的话解释。</p></div>
          ${lc ? `<article class="lecture-card" data-term="${esc(lc.term)}">
            <div class="lecture-top"><span>第 ${lectureIndex + 1} / ${total} 页</span><span class="concept-level concept-level--${lc.level === "进阶" ? "adv" : "base"}">${esc(lc.level)}</span></div>
            ${figure(lectureIndex)}${subject.shape && lesson===lectureIndex?`<button class="to-model" type="button" data-observe>回到本页 3D 模型 ↑</button>`:`<a class="to-model" href="${link(lectureIndex)}">打开本页 3D 模型 ↗</a>`}
            <h4>${esc(lc.term)}${lc.en ? `<small>${esc(lc.en)}</small>` : ""}</h4>
            <ol class="lecture-steps">
              <li><b>先看图</b><span>${esc(lc.hook)}</span></li>
              <li><b>定义</b><span>${esc(lc.definition)}</span></li>
              <li><b>怎么想</b><span>${esc(lc.intuition)}</span></li>
              ${lc.formula ? `<li><b>关键点</b><span><code>${esc(lc.formula)}</code></span></li>` : ""}
              <li><b>试一试</b><span>${esc(lc.check.q)}<details><summary>核对答案</summary>${esc(lc.check.a)} ${esc(lc.reason||"")}</details></span></li>
            </ol>
            <div class="lecture-actions">
              <button type="button" data-lecture="${lectureIndex - 1}" ${lectureIndex === 0 ? "disabled" : ""}>← 上一页</button>
              <button type="button" data-lecture="${lectureIndex + 1}" ${lectureIndex === total - 1 ? "disabled" : ""}>下一页 →</button>
              <button type="button" class="lecture-open" data-term="${esc(lc.term)}" data-target="${lc.level === "推导"?"proof":lc.level === "进阶" ? "advanced" : "basic"}">读完整卡片</button>
            </div>
            ${companions(lc)}<a class="to-model" href="#/library?book=${id}&focus=${id}.${lectureIndex+1}&quiz=1">练这一题 →</a>
            <button type="button" class="lecture-know concept-know" data-term="${esc(lc.term)}" aria-pressed="${readSet.has(lc.term)}">${readSet.has(lc.term) ? "✓ 这一页读懂了" : "○ 这一页我懂了"}</button>
          </article>` : `<p class="prism-empty">图解讲义正在整理。</p>`}
          <div class="lecture-thumbs">
            ${concepts.map((c, i) => `<button type="button" class="lecture-thumb${i === lectureIndex ? " is-on" : ""}${readSet.has(c.term) ? " is-read" : ""}" data-lecture="${i}" aria-label="第 ${i + 1} 页：${esc(c.term)}">

              <span>${String(i + 1).padStart(2, "0")}</span><b>${esc(c.term)}</b>
            </button>`).join("")}
          </div>
        </div>`;
    } else {
      const level = activeTab==="proof"?"推导":activeTab === "advanced" ? "进阶" : "基础";
      const list = concepts.map((c, i) => ({ c, i })).filter(({ c }) => c.level === level);
      panel.innerHTML = `
        <div class="prism-concepts">
          <div class="prism-concepts__head"><small>${level === "基础" ? "FOUNDATIONS" : "GO FURTHER"}</small><h3>${esc(subject.name)} · ${level}概念</h3><p>${level === "基础" ? "先看例子，再试着回答卡片下面的问题。" : "注意条件变化后，原来的结论是否还成立。"}</p></div>
          ${list.length ? list.map(({ c, i }) => conceptCard(c, i)).join("") : `<p class="prism-empty">这部分概念还在整理。</p>`}
        </div>`;
    }
    panel.querySelector("[data-observe]")?.addEventListener("click",()=>stage.scrollIntoView({block:"center"}));
    // 面板内跳转与学习动作
    panel.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => setTab(b.dataset.tab)));
    panel.querySelectorAll(".atlas-card").forEach((b) => b.addEventListener("click", () => openConcept(b.dataset.term, b.dataset.target)));
    panel.querySelectorAll(".concept-know").forEach((b) => b.addEventListener("click", () => {
      const term = b.dataset.term;
      if (readSet.has(term)) readSet.delete(term); else readSet.add(term);
      saveRead();
      paintPanel();
      paintProgress();
      const again = panel.querySelector(`.concept-know[data-term="${CSS.escape(term)}"]`);
      const card = panel.querySelector(`.concept-card[data-term="${CSS.escape(term)}"]`);
      if (again) again.textContent = readSet.has(term) ? (again.classList.contains("lecture-know") ? "✓ 这一页读懂了" : "✓ 已读懂") : (again.classList.contains("lecture-know") ? "○ 这一页我懂了" : "○ 我懂了");
      if (card) card.classList.toggle("is-read", readSet.has(term));
    }));
    panel.querySelectorAll(".concept-next").forEach((b) => b.addEventListener("click", () => {
      const i = Number(b.dataset.index);
      const cur = concepts[i];
      if (!cur) return;
      const nextC = concepts[i + 1];
      if (!nextC) {
        activeTab = "3d";
        paintPanel();
        panel.scrollTop = 0;
        paintProgress();
        practice.scrollIntoView({block:"center"});
        return;
      }
      activeTab = nextC.level === "推导"?"proof":nextC.level === "进阶" ? "advanced" : "basic";
      paintPanel();
      paintProgress();
      const target = panel.querySelector(`.concept-card[data-term="${CSS.escape(nextC.term)}"]`);
      if (target) target.scrollIntoView({ block: "start", behavior: reduced ? "auto" : "smooth" });
    }));
    panel.querySelectorAll("[data-lecture]").forEach((b) => b.addEventListener("click", () => {
      const i = Number(b.dataset.lecture);
      if (!Number.isInteger(i) || i < 0 || i >= total) return;
      lectureIndex = i;
      paintPanel();
      panel.scrollTop = 0;
    }));
    panel.querySelectorAll(".lecture-open").forEach((b) => b.addEventListener("click", () => openConcept(b.dataset.term, b.dataset.target)));
  }

  function selectPart(partId,move=true) {
    stopDemo();
    activePart = partId;
    parts.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.part === partId)));
    if(chemistry&&mode!=="layers")changeMode("layers");
    engine?.focusPart(partId,move);
    const i=subject.parts.findIndex(p=>p.id===partId);
    if(i<0)return;
    if(subject.shape)scrub(Math.round(i*100/3));
    guide.querySelector("strong").textContent=(i+1)+" / "+subject.parts.length+" · "+subject.parts[i].label;
    guide.querySelector("p").textContent=subject.parts[i].hint;
    guide.querySelector("[data-prev]").disabled=i===0;
    guide.querySelector("[data-next]").textContent=i===subject.parts.length-1?"读讲义":"下一步 →";
  }

  const guide=stage.querySelector(".guide-steps");
  guide.addEventListener("click",e=>{
    if(!e.target.closest("button"))return;
    const i=subject.parts.findIndex(p=>p.id===activePart)+(e.target.hasAttribute("data-next")?1:-1);
    if(i===subject.parts.length){screen.exit().then(()=>{setTab("atlas");page.querySelector(".prism-info").scrollIntoView({block:"start"});});}
    else if(subject.parts[i])selectPart(subject.parts[i].id);
  });
  selectPart(activePart,false);
  parts.forEach((b) => b.addEventListener("click", () => selectPart(b.dataset.part)));
  stage.addEventListener("lab-focus", (event) => selectPart(event.detail));
  variants.forEach((b) => b.addEventListener("click", () => {
    stopDemo();
    variants.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    if (engine) engine.setVariant(b.dataset.variant);
    describe(b.dataset.variant);
    if(hardware)scrub(b.dataset.variant==="heat"?100:b.dataset.variant==="closed"?0:86);
    if(chemistry){
      const row=b.parentNode;
      row.scrollLeft=b.offsetLeft-(row.clientWidth-b.offsetWidth)/2;
    }
    if(chemistry && engine)engine.resize();
    if(!stage.classList.contains("is-cinema")&&innerWidth<=760)stage.querySelector(".prism-view").scrollIntoView({block:"start"});
  }));

  function describe(key){
    const info=guide.querySelector(".guide-switch");
    if (chemistry) {
      elementKey=key;
      const {protons:z,neutrons:n,counts,name,symbol}=elements[key];
      const shells=counts.filter(Boolean), sequence=shells.join(" · ");
      stage.querySelector(".prism-stage__top b").textContent=name+" · "+symbol;
      const values=[name+" "+symbol+"-"+(z+n),sequence,shells.at(-1)+" 个"];
      page.querySelectorAll(".prism-stats b").forEach((el,i)=>el.textContent=values[i]);
      page.querySelectorAll(".prism-stats small")[1].textContent="各层电子数";
      stage.querySelectorAll(".lab-label small").forEach((el,i)=>el.textContent=[z+" 质子 / "+n+" 中子",shells.length+" 层",values[2],sequence][i]);
      const names=["1s","2s","2p","3s","3p","4s"];
      let left=z;
      const config=[2,2,6,2,6,2].map((cap,j)=>{const x=Math.min(left,cap);left-=x;return x?names[j]+String(x).replace(/\d/g,k=>"⁰¹²³⁴⁵⁶⁷⁸⁹"[k]):"";}).join(" ").trim();
      info.textContent=values[0]+"　"+z+" 质子 · "+n+" 中子　电子排布 "+sequence+"　"+config;
    } else info.textContent=({
      rr:"轮转 · A B C A B A A",fifo:"先来先服务 · A A A A B B C",short:"短作业优先 · C B B A A A A",
      first:"客户端 → 服务器　SYN　seq=100",second:"服务器 → 客户端　SYN + ACK　seq=700，ack=101",third:"客户端 → 服务器　ACK　seq=101，ack=701",
      open:"触点 → 基板 → 裸片 → 顶盖",closed:"转到底面观察金色触点",heat:"热量从裸片经导热界面传向顶盖",
      sc:"简单立方　8 × ⅛ = 1",bcc:"体心立方　8 × ⅛ + 1 = 2",fcc:"面心立方　8 × ⅛ + 6 × ½ = 4"
    })[key] || "";
  }
  const initial=variants.find(b=>b.getAttribute("aria-pressed")==="true");
  if(initial)describe(initial.dataset.variant);
  tabs.forEach((t) => t.addEventListener("click", () => { activeTab = t.dataset.tab; paintPanel(); panel.scrollTop = 0; }));
  paintPanel();

  // 控制按钮
  let paused = false;
  let auto = !reduced && !subject.shape&&!chemistry&&!hardware;
  function onManual(){
    stopDemo();auto=false;
    stage.querySelector('[data-act="auto"]').setAttribute("aria-pressed","false");
  }
  let labelsOn = true;
  const controls = [...page.querySelectorAll(".prism-controls [data-act]")];
  controls.forEach((b) => b.addEventListener("click", () => {
    const act = b.dataset.act;
    stopDemo();
    if (act === "pause") {
      paused = !paused;
      b.setAttribute("aria-pressed", String(paused));
      b.textContent = paused ? "继续" : "暂停";
      if (engine) engine.setPaused(paused);
    } else if (act === "auto") {
      auto = !auto;
      b.setAttribute("aria-pressed", String(auto));
      if (engine) engine.setAuto(auto);
    } else if (act === "reset") {
      if (engine) engine.reset();
    } else if (act === "labels") {
      labelsOn = !labelsOn;
      b.setAttribute("aria-pressed", String(labelsOn));
      if (engine) engine.setLabels(labelsOn);
    } else if (act === "zoom-in") {
      if (engine) engine.zoom(-0.6);
    } else if (act === "zoom-out") {
      if (engine) engine.zoom(0.6);
    } else if (act === "fullscreen") {
      screen.toggle();
    }
  }));

  // 挂载 3D
  const loading = page.querySelector(".lab-loading");
  async function mountModel(){
  try {
    const mod = await import("../principles-engine.js?v=233");
    if(!page.isConnected){
      return {};
    }
    symbols=mod.symbols;
    engine = mod.mountPrincipleLab(stage, subject, { reduced, labels: labelsOn,onElement,onManual,
      onDrag:x=>{stopDemo();progress.value=Math.round(x*100);progress.dispatchEvent(new Event("input"));},
      getValue:()=>Number(progress.value)/100 });
    slider.hidden=!engine.adjustable;
    if(chemistry&&mode!=="layers")changeMode(mode);
    loading.hidden = true;
    stage.classList.add("is-ready");
    const current=variants.find(b=>b.getAttribute("aria-pressed")==="true");
    if(current&&mode==="layers"){engine.setVariant(current.dataset.variant);describe(current.dataset.variant);engine.resize();}
    if (activePart) engine.focusPart(activePart);
    scrub(progress.value);
    if(chemistry){
      const b=variants.find(t=>t.dataset.variant===elementKey);
      function center(){if(b.parentNode){const row=variants.find(t=>t.getAttribute("aria-pressed")==="true");b.parentNode.scrollLeft=row.offsetLeft-(b.parentNode.clientWidth-row.offsetWidth)/2;}}
      center();
      stage._elementResize=new ResizeObserver(center);stage._elementResize.observe(b.parentNode);
    }
    if (paused) engine.setPaused(true);
    if (subject.shape) {
      const menu=page.querySelector(".lesson-nav");
      const chosen=menu.querySelector('[aria-current="page"]');
      menu.scrollLeft=chosen.offsetLeft-menu.offsetLeft-12;
    }
    if (!labelsOn) engine.setLabels(false);
    if (!auto) {
      engine.setAuto(false);
      const autoBtn = page.querySelector('[data-act="auto"]');
      if (autoBtn) autoBtn.setAttribute("aria-pressed", "false");
    }
    status.textContent = hardware?"上下拖顶盖拆装":engine.hasHandles?"左右拖亮点 · 空白处转动":matchMedia("(pointer:coarse)").matches?"拖动旋转 · 双指平移缩放":"拖动旋转 · 右键平移 · 滚轮缩放";
  } catch (err) {
    if(!page.isConnected)return;
    console.warn("3D 实验室降级：", err);
    loading.hidden = true;
    const fb = page.querySelector(".lab-fallback");
    if (fb) fb.hidden = false;
    stage.classList.add("is-fallback");
    status.textContent = "3D 不可用，概念仍可阅读";
    controls.forEach(b=>{if(b.dataset.act!=="fullscreen")b.disabled=true;});
  }

  }
  mountModel();

  return {
    title: subject.name + " · 原理实验室",
    destroy() {
      screen.destroy();
      stopDemo();stage._elementResize?.disconnect();
      if (engine) engine.destroy();
    },
  };
}
