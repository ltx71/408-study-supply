import {atlas} from '../lab.js?v=17';
import {labBand} from '../principles-band.js?v=18a';
/**
 * 答案群岛 · 空间选择大厅
 * 先选区域，再进入一个独立世界；每个世界有自己的视觉、签到与练习方式。
 */
import { h, icon, toast, playTone } from "../ui.js?v=20261214a";
import { SPACES, ALL_SPACES, CATEGORIES, spacesByCategory } from "../spaces.js";
import { getPoster } from "../posters.js";

const LAST_SPACE = "dsh408.lastSpace";
const CATEGORY_KEY = "dsh408.hubCategory";

export async function render(view) {
  const hour = new Date().getHours();
  const greeting = hour < 5 ? "夜深了" : hour < 11 ? "早上好" : hour < 14 ? "中午好" : hour < 18 ? "下午好" : "晚上好";
  let category = localStorage.getItem(CATEGORY_KEY) || "all";
  if (!CATEGORIES.some((item) => item.id === category)) category = "all";

  const grid = h("div", { class: "space-grid" });
  const tabs = h("div", { class: "space-tabs", role: "tablist", "aria-label": "空间分类" });
  const count = h("span", { class: "space-count" });

  const root = h("div", { class: "hub-page" },
    h("section", { class: "hub-hero" },
      h("div", { class: "hub-hero__copy" },
        h("div", { class: "hub-kicker" },
          h("span", { class: "eyebrow", text: "ANSWER ISLES / 答案群岛 · 2026" }),
          h("span", { class: "hub-coord", text: "N 24° · E 118° · 夜航中" })
        ),
        h("h1", { class: "hub-title" },
          h("span", { text: "把想弄懂的，" }),
          h("em", { text: "放上一座岛。" })
        ),
        h("p", { class: "hub-sub", text: greeting + "。选一科开始练习，或去实验室拆开一颗处理器。每个专题都能边看模型、边读讲义，再用一道题检验理解。" }),
        h("div", { class: "hub-tags" },
          h("span", { text: "9 间新社团" }),
          h("span", { text: "17 座岛屿" }),
          h("span", { text: "3 座词岛" }),
          h("span", { text: "科学计算器" })
        ),
        h("div", { class: "hub-actions" },
          h("button", {
            class: "btn btn--primary btn--lg", type: "button", onClick: () => randomSpace(),
          }, icon("spark"), h("span", { text: "随机登岛" })),
          h("a", { class: "btn btn--ghost btn--lg", href: "#/signin" }, icon("arrow-right"), h("span", { text: "去 408 上岸岛" }))
        ),
        h("div", { class: "hub-stats" },
          h("span", null, h("b", { text: String(SPACES.length) }), " 座岛"),
          h("span", null, h("b", { text: String(ALL_SPACES.length) }), " 座岛屿"),
          h("span", null, h("b", { text: "∞" }), " 种航线")
        )
      ),
      h("div", { class: "hub-orbit" },
        h("div", { class: "hub-orbit__ring hub-orbit__ring--a" }),
        h("div", { class: "hub-orbit__ring hub-orbit__ring--b" }),
        h("div", { class: "hub-orbit__core" }, h("span", { text: "∞" })),
        h("span", { class: "hub-orbit__label hub-orbit__label--a", text: "GRAD SEA" }),
        h("span", { class: "hub-orbit__label hub-orbit__label--b", text: "PLAY SEA" }),
        h("span", { class: "hub-orbit__label hub-orbit__label--c", text: "GEN SEA" }),
        ...SPACES.map((item, i) => h("a", {
          class: "hub-orbit__node",
          href: item.href || ("#/space?id=" + encodeURIComponent(item.id)),
          style: { "--angle": (i * (360 / SPACES.length)) + "deg" },
          title: item.name,
          "aria-label": item.name,
          onClick: () => { localStorage.setItem(LAST_SPACE, item.id); playTone("page"); },
        }, h("span", { text: item.glyph })))
      )
    ),
    h("section", { class: "hub-feature" },
      h("div", { class: "hub-feature__quote" },
        h("span", { class: "eyebrow", text: "TODAY'S ROUTE" }),
        h("b", { text: "今晚航线：先解一道极限，再去守一波草坪。" }),
        h("small", { text: "每座岛都能单独签到；不必按顺序。" })
      ),
      h("div", { class: "hub-feature__jump" },
        h("button", { class: "feature-chip", type: "button", onClick: () => location.hash = "#/space?id=kaoyan-math" }, h("span", { text: "∑" }), h("b", { text: "零点旅店" })),
        h("button", { class: "feature-chip", type: "button", onClick: () => location.hash = "#/space?id=plants-vs-zombies" }, h("span", { text: "☀" }), h("b", { text: "草坪夜班" })),
        h("button", { class: "feature-chip", type: "button", onClick: () => location.hash = "#/space?id=kaoyan-english" }, h("span", { text: "Aa" }), h("b", { text: "词岛奇遇" })),
        h("button", { class: "feature-chip", type: "button", onClick: () => location.hash = "#/space?id=java" }, h("span", { text: "☕" }), h("b", { text: "字节咖啡屋" }))
      )
    ),
    h("section", { class: "hub-browser" },
      h("div", { class: "hub-browser__head" },
        h("div", null,
          h("div", { class: "eyebrow", text: "CHOOSE YOUR WORLD" }),
          h("h2", { class: "section-title", text: "今晚，先去哪座岛？" })
        ),
        count
      ),
      tabs,
      grid
    ),
    h("footer", { class: "hub-note" },
      h("p", null, h("b", { text: "版权归属：" }), "本产品（答案群岛 / 408 上岸岛）的代码、文案、原创题目、游戏机制题、视觉设计、排版、工具和交互，全部版权归 罗天祥 所有。© 2026 罗天祥。"),
      h("p", null, h("b", { text: "关于游戏空间：" }), "它们是粉丝向的原创机制练习，不使用官方图片、Logo 或原文；游戏名称仅用于说明题材，相关商标归其权利人所有。版本数值会变化，答案以题解和游戏内为准。"),
      h("p", null, h("b", { text: "关于考研空间：" }), "零点旅店 / 词岛奇遇 / 年代广播站 / 关系迷宫是基础热身，不替代完整真题和当年大纲。"),
      h("p", { class: "hub-copyright", text: "© 2026 罗天祥 · 全部版权归罗天祥所有 · 未经许可不得转载、搬运或商用。" })
    )
  );

  function syncTabLiquid() {
    const active = tabs.querySelector(".space-tab.is-on");
    const liquid = tabs.querySelector(".space-tab-liquid");
    if (!active || !liquid) return;
    tabs.style.setProperty("--tab-x", active.offsetLeft + "px");
    tabs.style.setProperty("--tab-w", active.offsetWidth + "px");
    liquid.style.opacity = active.offsetWidth > 0 ? "1" : "0";
    tabs.classList.toggle("has-liquid", active.offsetWidth > 0);
  }

  function paintTabs() {
    tabs.innerHTML = "";
    const liquid = h("span", { class: "space-tab-liquid", "aria-hidden": "true" });
    tabs.appendChild(liquid);
    CATEGORIES.forEach((item) => {
      const button = h("button", {
        class: "space-tab" + (item.id === category ? " is-on" : ""),
        type: "button",
        role: "tab",
        "aria-selected": String(item.id === category),
        onClick: () => {
          category = item.id;
          localStorage.setItem(CATEGORY_KEY, category);
          paintTabs();
          paintGrid();
          playTone("click");
        },
      }, h("span", { text: item.name }), h("small", { text: item.en }));
      tabs.appendChild(button);
    });
    requestAnimationFrame(syncTabLiquid);
  }

  function paintGrid() {
    const list = spacesByCategory(category);
    count.textContent = list.length + " 座岛";
    grid.innerHTML = "";
    list.forEach((space, index) => {
      if(category==="all" && (!index || list[index-1].category!==space.category)){
        grid.appendChild(h("h3",{class:"isle-heading",text:({kaoyan:"考研备考",game:"游戏与策略",general:"编程与硬件"})[space.category]}));
      }
      const last = localStorage.getItem(LAST_SPACE) === space.id;
      const poster = getPoster(space.id);
      const href = space.href || ("#/space?id=" + encodeURIComponent(space.id));
      const card = h("a", {
        class: "space-card space-card--" + (space.cover || "station") + " space-card--cat-" + space.category + (space.id === "kaoyan408" ? " space-card--main" : "") + (last ? " is-last" : "") + (poster ? " has-poster" : ""),
        href,
        style: {
          "--space": space.accent,
          "--space-deep": space.accent2,
          "--delay": (index * 35) + "ms",
          "--poster": poster ? 'url("' + poster + '")' : "none",
        },
        onClick: () => {
          localStorage.setItem(LAST_SPACE, space.id);
          playTone("page");
        },
      },
        h("div", { class: "space-card__halo", "aria-hidden": "true" }),
        h("div", { class: "space-card__art", "aria-hidden": "true" },
          h("span", { class: "space-card__art-grid" }),
          h("span", { class: "space-card__art-orbit" }),
          h("span", { class: "space-card__art-glyph", text: space.cover === "lawn" ? "☀" : space.cover === "blocks" ? "▦" : space.cover === "graph" ? "⋈" : space.cover === "code" ? "</>" : space.cover === "archive" ? "史" : space.cover === "formula" ? "∫" : space.cover === "island" ? "≈" : space.glyph })
        ),
        h("div", { class: "space-card__top" },
          h("span", { class: "space-card__glyph", text: space.glyph }),
          h("span", { class: "space-card__cat", text: space.badge }),
        ),
        h("div", { class: "space-card__body" },
          h("small", { class: "space-card__en", text: space.en }),
          h("h3", { text: space.name }),
          h("p", { text: space.tagline }),
          h("div", { class: "space-card__stats" },
            (space.children ? [space.children.length + " 座岛", space.children.reduce((n, c) => n + (c.questions || []).length, 0) + " 词", "本地练习"] : (space.stats || [space.mode, "本地练习"])).map((stat) => h("span", { text: stat }))
          )
        ),
        h("div", { class: "space-card__foot" },
          h("span", { text: last ? "上次来过" : "进入空间" }),
          h("span", { class: "space-card__arrow" }, icon("arrow-right"))
        )
      );
      grid.appendChild(card);
    });
  }

  function randomSpace() {
    const choices = SPACES.filter((space) => space.id !== "kaoyan408");
    const picked = choices[Math.floor(Math.random() * choices.length)];
    localStorage.setItem(LAST_SPACE, picked.id);
    playTone("page");
    location.hash = "#/space?id=" + encodeURIComponent(picked.id);
  }

  paintTabs();
  paintGrid();
  view.innerHTML = "";
  const browser=root.querySelector(".hub-browser");
  const band=labBand(), catalog=atlas();
  browser.id="spaces"; band.id="labs";catalog.id="clubs";
  browser.after(band, catalog);
  const nav=h("nav",{class:"isle-jump","aria-label":"学习导航"},
    h("a",{href:"#/signin",text:"408 四科"}),...[[browser,"分类选岛"],[band,"3D 实验"],[catalog,"学科社团"]].map(([node,text])=>h("button",{type:"button",text,onClick:()=>node.scrollIntoView({block:"start"})})));
  root.prepend(nav);
  view.appendChild(root);

  const onHubCat = (event) => {
    const next = String(event.detail || "all");
    if (!CATEGORIES.some((item) => item.id === next)) return;
    category = next;
    localStorage.setItem(CATEGORY_KEY, category);
    paintTabs();
    paintGrid();
    const browser = document.querySelector(".hub-browser");
    if (browser) browser.scrollIntoView({ behavior: "smooth", block: "start" });
    playTone("click");
  };
  document.addEventListener("dsh408:hubcat", onHubCat);

  return {
    title: "答案群岛 · 选择你的岛屿",
    destroy() {
      document.removeEventListener("dsh408:hubcat", onHubCat);
    },
  };
}
