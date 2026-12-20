/* 大厅 · 原理实验室入口带 */
import { PRINCIPLES_SCHOOL } from "./principles-data.js";

export function labBand() {
  const el = document.createElement("section");
  el.className = "hub-prism";
  el.setAttribute("aria-label", "原理实验室入口");
  el.innerHTML = `
    <div class="hub-prism__copy">
      <small>NEW · 3D PRINCIPLE LAB · ${PRINCIPLES_SCHOOL.length} 门学科 + 12 座岛屿 / 专题</small>
      <h2>把公式拆开，<em>转着看。</em></h2>
      <p>不是把课本搬上来，而是把原理做成一座能拖动、能缩放、能点开的 3D 实验台；再配一组基础 / 进阶概念和图解，自己就能看懂。</p>
      <div class="hub-prism__chips">
        <span>原子结构</span><span>BST 遍历</span><span>曲面切平面</span><span>电场等势面</span><span>光合工厂</span><span>三圈环流</span><span>存储金字塔</span>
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
