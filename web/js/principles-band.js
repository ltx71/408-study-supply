/* 大厅 · 原理实验室入口带 */
import { PRINCIPLES } from "./principles-data.js?v=18a";

export function labBand() {
  const el = document.createElement("section");
  el.className = "hub-prism";
  el.setAttribute("aria-label", "原理实验室入口");
  el.innerHTML = `
    <div class="hub-prism__copy">
      <small>NEW · 3D PRINCIPLE LAB · ${PRINCIPLES.length} 个专题 · 主实验 + 概念图</small>
      <h2>把公式拆开，<em>转着看。</em></h2>
      <p>选一门课，转动模型，按步骤拆开难点。读完图解后，试着独立解出一道新问题。</p>
      <div class="hub-prism__chips">
        <a href="#/principles?id=chip">拆一颗 CPU</a><a href="#/principles?id=crystal">数晶胞</a><a href="#/principles?id=wzry">峡谷沙盘</a><a href="#/principles?id=os">时间片接力</a>
      </div>
      <a class="hub-prism__cta" href="#/principles">进入 3D 原理实验室 <i>→</i></a>
    </div>
    <div class="hub-prism__art" aria-hidden="true">
      <div class="hp-orb hp-orb--1"><i></i></div>
      <div class="hp-orb hp-orb--2"><i></i></div>
      <div class="hp-orb hp-orb--3"><i></i></div>
      <div class="hp-core"><span>Na</span><small>11</small></div>
      <div class="hp-tag hp-tag--a"><b>最外层电子</b><small>1 个</small></div>
      <div class="hp-tag hp-tag--b"><b>原子核</b><small>11 质子 · 12 中子</small></div>
      <div class="hp-tag hp-tag--c"><b>电子层</b><small>2 · 8 · 1</small></div>
    </div>`;
  return el;
}
