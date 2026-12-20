/* 原理实验室 · 3D 交互 + 基础/进阶概念 + 图解
 * © 2026 罗天祥
 */
import { PRINCIPLES, PRINCIPLES_BY_ID, PRINCIPLES_SCHOOL, PRINCIPLES_ISLAND } from "../principles-data.js";
import { conceptFigure } from "../concept-diagrams.js";
import { getSpace } from "../spaces.js";
import { islands } from "../islands.js";

const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export async function render(view, ctx) {
  const id = ctx.route.query.id || "chemistry";
  const subject = PRINCIPLES_BY_ID[id] || PRINCIPLES_BY_ID.chemistry;
  const index = PRINCIPLES.findIndex((x) => x.id === subject.id);
  const prev = PRINCIPLES[(index - 1 + PRINCIPLES.length) % PRINCIPLES.length];
  const next = PRINCIPLES[(index + 1) % PRINCIPLES.length];
  const from = String(ctx.route.query.from || "");
  let back = { href: "#/hub", label: "答案群岛" };
  if (from.startsWith("space:")) {
    const sid = from.slice(6);
    const sp = getSpace(sid);
    if (sp) back = { href: "#/space?id=" + encodeURIComponent(sid), label: "返回 " + sp.name };
  } else if (from.startsWith("lab:")) {
    const idx = Number(from.slice(4));
    if (Number.isInteger(idx) && islands[idx]) back = { href: "#/space?id=lab-" + idx, label: "返回 " + islands[idx][0] + " · " + islands[idx][1] };
  }
  const fromQs = from ? "&from=" + encodeURIComponent(from) : "";
  const reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) || document.body.classList.contains("fx-lite");

  view.innerHTML = "";
  const page = document.createElement("div");
  page.className = "prism-page";
  page.style.setProperty("--p-accent", subject.tone || "#7fe3d4");
  page.dataset.subject = subject.id;
  page.innerHTML = `
    <div class="prism-shell">
      <div class="prism-crumb">
        <a href="${esc(back.href)}">← ${esc(back.label)}</a><i>/</i><a href="#/principles${from ? "?from=" + encodeURIComponent(from) : ""}">原理实验室</a><i>/</i><b>${esc(subject.name)}</b>
        <span class="prism-crumb__count">${String(index + 1).padStart(2, "0")} / ${PRINCIPLES.length}</span>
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

      <div class="prism-body">
        <aside class="prism-side" aria-label="结构与观察点">
          <div class="prism-side__head"><small>STRUCTURE / 结构</small><b>先看哪里？</b></div>
          <div class="prism-parts">
            ${(subject.parts || []).map((p, i) => `<button type="button" class="prism-part" data-part="${esc(p.id)}" aria-pressed="${i === 0}">
              <i>${String(i + 1).padStart(2, "0")}</i><span><b>${esc(p.label)}</b><small>${esc(p.hint)}</small></span>
            </button>`).join("")}
          </div>
          ${(subject.variants || []).length ? `<div class="prism-variants"><small>切换观察对象</small><div>${subject.variants.map((v, i) => `<button type="button" data-variant="${esc(v.id)}" aria-pressed="${i === 0}">${esc(v.label)}</button>`).join("")}</div></div>` : ""}
          <div class="prism-tip">
            <b>怎么玩</b>
            <p>拖动旋转 · 滚轮 / 双指缩放 · 点结构高亮 · 点标注看位置。左侧换观察对象。</p>
          </div>
        </aside>

        <section class="prism-stage" aria-label="3D 原理图">
          <div class="prism-stage__top">
            <div><small>3D PRINCIPLE</small><b>${esc(subject.name)} · ${esc(subject.mark)}</b></div>
            <span class="prism-stage__chip" id="labStatus">拖动旋转</span>
          </div>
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
          <div class="prism-controls" role="group" aria-label="3D 控制">
            <button type="button" data-act="pause" aria-pressed="false">⏸ 暂停</button>
            <button type="button" data-act="auto" aria-pressed="true">◉ 自动旋转</button>
            <button type="button" data-act="reset">↺ 复位</button>
            <button type="button" data-act="labels" aria-pressed="true">标注</button>
            <button type="button" data-act="zoom-in" aria-label="放大">＋</button>
            <button type="button" data-act="zoom-out" aria-label="缩小">－</button>
            <button type="button" data-act="fullscreen">⛶ 全屏</button>
          </div>
          <div class="prism-hint">点击左侧的结构 / 观察点，3D 模型会高亮对应位置；手机端点标注查看。</div>
        </section>

        <aside class="prism-info" aria-label="原理与概念">
          <div class="prism-tabs" role="tablist" aria-label="内容切换">
            <button type="button" role="tab" data-tab="3d" aria-selected="true">3D 原理</button>
            <button type="button" role="tab" data-tab="basic" aria-selected="false">基础概念</button>
            <button type="button" role="tab" data-tab="advanced" aria-selected="false">进阶概念</button>
            <button type="button" role="tab" data-tab="atlas" aria-selected="false">图解讲义</button>
          </div>
          <div class="prism-progress" aria-label="学习进度">
            <span>本科学会进度</span>
            <i><b id="prismProgressBar"></b></i>
            <em id="prismProgressText">0 / 4</em>
          </div>
          <div class="prism-complete" id="prismComplete" hidden></div>
          <div class="prism-panel" id="prismPanel"></div>
        </aside>
      </div>

      <div class="prism-strip" aria-label="切换学科">
        <div class="prism-strip__label"><small>SUBJECTS</small><b>21 个学科 / 专题</b></div>
        <div class="prism-strip__track">
          <div class="prism-strip__group"><small>九间学科社团</small><div>${PRINCIPLES_SCHOOL.map((p) => tile(p)).join("")}</div></div>
          <div class="prism-strip__group"><small>岛屿与专题</small><div>${PRINCIPLES_ISLAND.map((p) => tile(p)).join("")}</div></div>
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
        <span>答案群岛 · 原理实验室 · v1.7</span>
      </footer>
    </div>`;

  function tile(p) {
    return `<a class="prism-tile${p.id === subject.id ? " is-on" : ""}" href="#/principles?id=${esc(p.id)}${fromQs}" style="--tile:${esc(p.tone)}" aria-current="${p.id === subject.id ? "page" : "false"}"><i>${esc(p.mark)}</i><span>${esc(p.name)}</span></a>`;
  }

  view.appendChild(page);
  page.classList.add("page-enter");

  const panel = page.querySelector("#prismPanel");
  const tabs = [...page.querySelectorAll(".prism-tabs [data-tab]")];
  const parts = [...page.querySelectorAll(".prism-part")];
  const variants = [...page.querySelectorAll("[data-variant]")];
  const status = page.querySelector("#labStatus");
  const stage = page.querySelector(".prism-stage");
  let engine = null;
  let activeTab = "3d";
  let activePart = (subject.parts && subject.parts[0] && subject.parts[0].id) || "";
  const concepts = [...(subject.concepts || [])].sort((a, b) => (a.level === "基础" ? 0 : 1) - (b.level === "基础" ? 0 : 1));
  const readKey = "isles17:prism:" + subject.id;
  let readSet = new Set();
  try {
    const raw = JSON.parse(localStorage.getItem(readKey) || "[]");
    if (Array.isArray(raw)) readSet = new Set(raw.filter((x) => typeof x === "string"));
  } catch (e) { /* 隐私模式或旧数据：按未读处理 */ }
  let lectureIndex = 0;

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
        doneBox.innerHTML = `<span>这一科已通关 · ${done} / ${total}</span><a href="#/principles?id=${esc(next.id)}${fromQs}">去下一科：${esc(next.name)} →</a>`;
      } else {
        doneBox.hidden = true;
        doneBox.innerHTML = "";
      }
    }
  }

  function conceptCard(c, i) {
    const read = readSet.has(c.term);
    return `<article class="concept-card${read ? " is-read" : ""}" data-term="${esc(c.term)}">
      <header><span class="concept-level concept-level--${c.level === "进阶" ? "adv" : "base"}">${esc(c.level)}</span><h3>${esc(c.term)}${c.en ? `<small>${esc(c.en)}</small>` : ""}</h3><span class="concept-step">STEP ${i + 1} / ${concepts.length}</span></header>
      <div class="concept-figure">${conceptFigure(c, subject.tone)}</div>
      <div class="concept-chain" aria-hidden="true"><span>① 定义</span><i>→</i><span>② 直觉</span><i>→</i><span>③ 关系</span><i>→</i><span>④ 自测</span></div>
      <p class="concept-def"><b>是什么</b>${esc(c.definition)}</p>
      <p class="concept-intuition"><b>怎么理解</b>${esc(c.intuition)}</p>
      ${c.formula ? `<div class="concept-formula"><small>FORMULA</small><code>${esc(c.formula)}</code></div>` : ""}
      <div class="concept-hook">“${esc(c.hook)}”</div>
      <details class="concept-check"><summary>自测一下 · 先想再翻答案</summary><p>${esc(c.check.q)}</p><b>${esc(c.check.a)}</b></details>
      <div class="concept-actions">
        <button type="button" class="concept-know" data-term="${esc(c.term)}" aria-pressed="${read}">${read ? "✓ 已读懂" : "○ 我懂了"}</button>
        <button type="button" class="concept-next" data-index="${i}">${i < concepts.length - 1 ? "下一张 →" : "回到 3D 验证 ↺"}</button>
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
    activeTab = target === "advanced" ? "advanced" : "basic";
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
          <div class="prism-atlas__head"><small>ILLUSTRATED LECTURE</small><h3>${esc(subject.name)} · 图解讲义</h3><p>一页只讲一件事：先看图，再顺着“观察 → 直觉 → 关系”推导。点缩略图跳页。</p></div>
          ${lc ? `<article class="lecture-card" data-term="${esc(lc.term)}">
            <div class="lecture-top"><span>第 ${lectureIndex + 1} / ${total} 页</span><span class="concept-level concept-level--${lc.level === "进阶" ? "adv" : "base"}">${esc(lc.level)}</span></div>
            <div class="lecture-figure">${conceptFigure(lc, subject.tone)}</div>
            <h4>${esc(lc.term)}${lc.en ? `<small>${esc(lc.en)}</small>` : ""}</h4>
            <ol class="lecture-steps">
              <li><b>先看图</b><span>${esc(lc.hook)}</span></li>
              <li><b>说清楚</b><span>${esc(lc.definition)}</span></li>
              <li><b>推直觉</b><span>${esc(lc.intuition)}</span></li>
              ${lc.formula ? `<li><b>抓关系</b><span><code>${esc(lc.formula)}</code></span></li>` : ""}
              <li><b>自己验</b><span>${esc(lc.check.q)} <em>${esc(lc.check.a)}</em></span></li>
            </ol>
            <div class="lecture-actions">
              <button type="button" data-lecture="${lectureIndex - 1}" ${lectureIndex === 0 ? "disabled" : ""}>← 上一页</button>
              <button type="button" data-lecture="${lectureIndex + 1}" ${lectureIndex === total - 1 ? "disabled" : ""}>下一页 →</button>
              <button type="button" class="lecture-open" data-term="${esc(lc.term)}" data-target="${lc.level === "进阶" ? "advanced" : "basic"}">读完整卡片</button>
            </div>
            <button type="button" class="lecture-know concept-know" data-term="${esc(lc.term)}" aria-pressed="${readSet.has(lc.term)}">${readSet.has(lc.term) ? "✓ 这一页读懂了" : "○ 这一页我懂了"}</button>
          </article>` : `<p class="prism-empty">图解讲义正在整理。</p>`}
          <div class="lecture-thumbs">
            ${concepts.map((c, i) => `<button type="button" class="lecture-thumb${i === lectureIndex ? " is-on" : ""}${readSet.has(c.term) ? " is-read" : ""}" data-lecture="${i}" aria-label="第 ${i + 1} 页：${esc(c.term)}">
              <div class="atlas-figure">${conceptFigure(c, subject.tone)}</div>
              <span>${String(i + 1).padStart(2, "0")}</span><b>${esc(c.term)}</b>
            </button>`).join("")}
          </div>
        </div>`;
    } else {
      const level = activeTab === "advanced" ? "进阶" : "基础";
      const list = concepts.map((c, i) => ({ c, i })).filter(({ c }) => c.level === level);
      panel.innerHTML = `
        <div class="prism-concepts">
          <div class="prism-concepts__head"><small>${level === "基础" ? "FOUNDATIONS" : "GO FURTHER"}</small><h3>${esc(subject.name)} · ${level}概念</h3><p>${level === "基础" ? "先把定义、直觉和一句话记住；每张卡按 ① 定义 → ② 直觉 → ③ 关系 → ④ 自测 走一遍。" : "基础之上的关键区别、条件与反例；按 STEP 顺序读，读完点“我懂了”记录进度。"}</p></div>
          ${list.length ? list.map(({ c, i }) => conceptCard(c, i)).join("") : `<p class="prism-empty">这部分概念还在整理。</p>`}
        </div>`;
    }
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
      if (cur) { readSet.add(cur.term); saveRead(); }
      const nextC = concepts[i + 1];
      if (!nextC) {
        activeTab = "3d";
        paintPanel();
        panel.scrollTop = 0;
        paintProgress();
        if (engine) engine.focusPart((subject.parts && subject.parts[0] && subject.parts[0].id) || "");
        return;
      }
      activeTab = nextC.level === "进阶" ? "advanced" : "basic";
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

  function selectPart(partId, { fromEngine = false } = {}) {
    activePart = partId;
    parts.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.part === partId)));
    if (engine && !fromEngine) engine.focusPart(partId);
    if (fromEngine) engine.focusPart(partId);
  }

  parts.forEach((b) => b.addEventListener("click", () => selectPart(b.dataset.part)));
  page.addEventListener("lab-focus", (event) => selectPart(event.detail));
  variants.forEach((b) => b.addEventListener("click", () => {
    variants.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    if (engine) engine.setVariant(b.dataset.variant);
  }));

  tabs.forEach((t) => t.addEventListener("click", () => { activeTab = t.dataset.tab; paintPanel(); panel.scrollTop = 0; }));
  paintPanel();

  // 控制按钮
  let paused = false;
  let auto = !reduced;
  let labelsOn = true;
  const controls = [...page.querySelectorAll(".prism-controls [data-act]")];
  controls.forEach((b) => b.addEventListener("click", () => {
    const act = b.dataset.act;
    if (act === "pause") {
      paused = !paused;
      b.setAttribute("aria-pressed", String(paused));
      b.textContent = paused ? "▶ 继续" : "⏸ 暂停";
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
      const target = page.querySelector(".prism-shell");
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else if (target.requestFullscreen) target.requestFullscreen().catch(() => {});
    }
  }));

  // 全屏状态
  const onFs = () => {
    const btn = page.querySelector('[data-act="fullscreen"]');
    if (btn) btn.textContent = document.fullscreenElement ? "⛶ 退出全屏" : "⛶ 全屏";
    if (engine) engine.resize();
  };
  document.addEventListener("fullscreenchange", onFs);
  const onKey = (event) => {
    if (event.key === "Escape" && document.fullscreenElement) document.exitFullscreen().catch(() => {});
  };
  document.addEventListener("keydown", onKey);

  // 挂载 3D
  const loading = page.querySelector(".lab-loading");
  try {
    const mod = await import("../principles-engine.js");
    engine = mod.mountPrincipleLab(stage, subject, { reduced, labels: labelsOn });
    loading.hidden = true;
    stage.classList.add("is-ready");
    if (subject.variants && subject.variants[0]) engine.setVariant(subject.variants[0].id);
    if (activePart) engine.focusPart(activePart);
    if (!labelsOn) engine.setLabels(false);
    if (reduced) {
      const autoBtn = page.querySelector('[data-act="auto"]');
      if (autoBtn) autoBtn.setAttribute("aria-pressed", "false");
    }
    status.textContent = "拖一拖，换个角度";
  } catch (err) {
    console.warn("3D 实验室降级：", err);
    loading.hidden = true;
    const fb = page.querySelector(".lab-fallback");
    if (fb) fb.hidden = false;
    stage.classList.add("is-fallback");
    status.textContent = "3D 不可用，概念仍可阅读";
    controls.forEach((b) => { if (["pause", "auto", "reset", "labels", "zoom-in", "zoom-out", "fullscreen"].includes(b.dataset.act)) b.disabled = true; });
  }

  return {
    title: subject.name + " · 原理实验室",
    destroy() {
      document.removeEventListener("fullscreenchange", onFs);
      document.removeEventListener("keydown", onKey);
      if (engine) engine.destroy();
    },
  };
}
