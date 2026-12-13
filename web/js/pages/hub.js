/**
 * 补给宇宙 · 空间选择大厅
 * 先选区域，再进入一个独立世界；每个世界有自己的视觉、签到与练习方式。
 */
import { h, icon, toast, playTone } from "../ui.js?v=20261213a";
import { SPACES, CATEGORIES, spacesByCategory } from "../spaces.js";

const LAST_SPACE = "dsh408.lastSpace";
const CATEGORY_KEY = "dsh408.hubCategory";

export async function render(view) {
  let category = localStorage.getItem(CATEGORY_KEY) || "all";
  if (!CATEGORIES.some((item) => item.id === category)) category = "all";

  const grid = h("div", { class: "space-grid" });
  const tabs = h("div", { class: "space-tabs", role: "tablist", "aria-label": "空间分类" });
  const count = h("span", { class: "space-count" });

  const root = h("div", { class: "hub-page" },
    h("section", { class: "hub-hero" },
      h("div", { class: "hub-hero__copy" },
        h("div", { class: "eyebrow", text: "SUPPLYVERSE · 2026" }),
        h("h1", { class: "hub-title" },
          h("span", { text: "把想学的，" }),
          h("em", { text: "做成一座宇宙。" })
        ),
        h("p", { class: "hub-sub", text: "先选一片区域，再挑一个空间。408、考研、游戏与电脑急诊室，各有自己的签到、段位和练习节奏。" }),
        h("div", { class: "hub-actions" },
          h("button", {
            class: "btn btn--primary btn--lg", type: "button", onClick: () => randomSpace(),
          }, icon("spark"), h("span", { text: "随机进入一个宇宙" })),
          h("a", { class: "btn btn--ghost btn--lg", href: "#/signin" }, icon("arrow-right"), h("span", { text: "直接回到 408" }))
        ),
        h("div", { class: "hub-stats" },
          h("span", null, h("b", { text: String(SPACES.length) }), " 个空间"),
          h("span", null, h("b", { text: "04" }), " 个区域"),
          h("span", null, h("b", { text: "∞" }), " 种打开方式")
        )
      ),
      h("div", { class: "hub-orbit", "aria-hidden": "true" },
        h("div", { class: "hub-orbit__ring hub-orbit__ring--a" }),
        h("div", { class: "hub-orbit__ring hub-orbit__ring--b" }),
        h("div", { class: "hub-orbit__core" }, h("span", { text: "∞" })),
        h("span", { class: "hub-orbit__label hub-orbit__label--a", text: "STUDY" }),
        h("span", { class: "hub-orbit__label hub-orbit__label--b", text: "PLAY" }),
        h("span", { class: "hub-orbit__label hub-orbit__label--c", text: "EXPLORE" })
      )
    ),
    h("section", { class: "hub-browser" },
      h("div", { class: "hub-browser__head" },
        h("div", null,
          h("div", { class: "eyebrow", text: "CHOOSE YOUR WORLD" }),
          h("h2", { class: "section-title", text: "今天的补给，从哪个宇宙开始？" })
        ),
        count
      ),
      tabs,
      grid
    ),
    h("footer", { class: "hub-note" },
      h("p", null, h("b", { text: "关于游戏空间：" }), "它们是粉丝向的原创机制练习，不使用官方图片、Logo 或原文；版本数值会变化，答案以题解和游戏内为准。"),
      h("p", null, h("b", { text: "关于考研空间：" }), "数学/英语/政治是基础热身，不替代完整真题和当年大纲。")
    )
  );

  function paintTabs() {
    tabs.innerHTML = "";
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
  }

  function paintGrid() {
    const list = spacesByCategory(category);
    count.textContent = list.length + " 个空间";
    grid.innerHTML = "";
    list.forEach((space, index) => {
      const last = localStorage.getItem(LAST_SPACE) === space.id;
      const href = space.href || ("#/space?id=" + encodeURIComponent(space.id));
      const card = h("a", {
        class: "space-card" + (space.id === "kaoyan408" ? " space-card--main" : "") + (last ? " is-last" : ""),
        href,
        style: {
          "--space": space.accent,
          "--space-deep": space.accent2,
          "--delay": (index * 35) + "ms",
        },
        onClick: () => {
          localStorage.setItem(LAST_SPACE, space.id);
          playTone("page");
        },
      },
        h("div", { class: "space-card__halo", "aria-hidden": "true" }),
        h("div", { class: "space-card__top" },
          h("span", { class: "space-card__glyph", text: space.glyph }),
          h("span", { class: "space-card__cat", text: space.badge }),
        ),
        h("div", { class: "space-card__body" },
          h("small", { class: "space-card__en", text: space.en }),
          h("h3", { text: space.name }),
          h("p", { text: space.tagline }),
          h("div", { class: "space-card__stats" },
            (space.stats || [space.mode, "本地练习"]).map((stat) => h("span", { text: stat }))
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
  view.appendChild(root);

  return {
    title: "补给宇宙 · 选择你的空间",
    destroy() {},
  };
}
