import {safeBack,href} from "../journey.js";
import {markAnswer,labels} from "../catalog.js";
import {lesson} from '../lesson.js?v=17';
/* 本文件（答案群岛 / 408 上岸岛）代码、文案与视觉设计版权归 罗天祥 所有。© 2026 罗天祥 */
/**
 * 答案群岛 · 通用空间运行时
 * 每个空间有自己的视觉皮肤、签到卡、段位和练习方式；进度只存本地。
 */
import { h, icon, toast, playTone } from "../ui.js?v=20261214a";
import { getSpace, categoryName } from "../spaces.js";
import { SPACE_MODULES, biliSearch } from "../modules.js";
import { openTool } from "../space-tools.js";
import { getPoster, choosePoster } from "../posters.js";
import { principleForSpace } from "../principles-data.js?v=233";

const STORE = "dsh408.space.";
const MODE_LABEL = {
  arena: "排位练习",
  words: "词义训练",
  formula: "公式直觉",
  timeline: "时间线",
  terminal: "终端排错",
  explore: "探索记录",
  ops: "行动简报",
  classic: "经典空间",
  defense: "草坪演练",
  blocks: "方块实验",
  code: "代码工坊",
  graph: "关系推演",
  archipelago: "群岛航线",
};

function todayKey() {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function dayNumber() {
  return Math.floor(Date.now() / 86400000);
}

function loadState(space) {
  const fallback = { xp: 0, solved: 0, correct: 0, streak: 0, lastSign: "", scenes: [], bestCombo: 0 };
  try {
    const raw = JSON.parse(localStorage.getItem(STORE + space.id) || "null");
    return Object.assign(fallback, raw || {});
  } catch (e) {
    return fallback;
  }
}

function saveState(space, state) {
  try { localStorage.setItem(STORE + space.id, JSON.stringify(state)); } catch (e) { /* ignore */ }
}

function rankOf(space, xp) {
  const list = space.ranks || [{ name: "新手", need: 0 }, { name: "熟练", need: 100 }];
  let current = list[0];
  let next = null;
  for (const item of list) {
    if (xp >= item.need) current = item;
    else { next = item; break; }
  }
  const floor = current.need || 0;
  const ceil = next ? next.need : Math.max(floor + 1, xp + 1);
  const pct = Math.max(0, Math.min(100, ((xp - floor) / Math.max(1, ceil - floor)) * 100));
  return { current, next, floor, ceil, pct };
}

function hashString(value) {
  let hash = 0;
  for (let i = 0; i < value.length; i++) hash = (hash * 31 + value.charCodeAt(i)) | 0;
  return Math.abs(hash);
}

function sceneFor(space, state) {
  const pool = space.scenes || [
    { name: "今日补给", line: "慢一点，也是在向前。", glyph: space.glyph },
  ];
  const day = dayNumber();
  const index = (day + hashString(space.id)) % pool.length;
  return { ...pool[index], index };
}

function renderArchipelago(view, space, origin) {
  const shell = h("div", {
    class: "space-page archipelago-page space-cover-island",
    style: { "--space": space.accent, "--space-deep": space.accent2 || "#13202a" },
  });
  shell.appendChild(h("div", { class: "space-crumb" },
    h("a", { href: origin }, icon("arrow-left"), h("span", { text: origin==="#/review"?"返回错题本":origin==="#/progress"?"返回学习记录":origin.startsWith("#/space?")?"返回英语词汇":"返回学习空间" })),
    h("span", { class: "space-crumb__slash", text: "/" }),
    h("b", { text: space.name })
  ));
  shell.appendChild(h("header", { class: "space-hero archipelago-hero" },
    h("div", { class: "space-poster space-poster--island", "aria-hidden": "true" },
      h("span", { class: "poster-orb poster-orb--a" }),
      h("span", { class: "poster-orb poster-orb--b" }),
      h("span", { class: "poster-grid" }),
      h("span", { class: "poster-figure poster-figure--a" }),
      h("span", { class: "poster-figure poster-figure--b" }),
      h("span", { class: "poster-glyph", text: space.glyph })
    ),
    h("div", { class: "space-hero__mark", "aria-hidden": "true" }, h("span", { text: space.glyph }), h("small", { text: space.en })),
    h("div", { class: "space-hero__copy" },
      h("div", { class: "eyebrow", text: "英语词汇" }),
      h("h1", { text: space.name }),
      h("p", { text: labels[space.id]?.[1]||space.desc }),
      h("div", { class: "space-hero__meta" },
        h("span", null, icon("star"), h("b", { text: "3" }), " 座岛"),
        h("span", null, icon("target"), h("b", { text: "24" }), " 个核心词"),
        h("span", null, icon("spark"), h("b", { text: "∞" }), " 次重来")
      )
    ),
    h("div", { class: "archipelago-badge" }, h("small", { text: "航线" }), h("b", { text: "考研 → 四级 → 六级" }))
  ));
  const grid = h("div", { class: "archipelago-grid" });
  space.children.forEach((child, i) => {
    grid.appendChild(h("a", {
      class: "island-card island-card--" + (child.id.split("-").pop()),
      href: href("space",{id:child.id,back:href("space",{id:space.id})}),
      style: { "--space": child.accent, "--space-deep": child.accent2 },
    },
      h("div", { class: "island-card__sea" }, h("span", { text: child.glyph }), h("small", { text: "ISLAND 0" + (i + 1) })),
      h("div", { class: "island-card__body" },
        h("small", { text: child.en }),
        h("h2", { text: child.name }),
        h("p", { text: child.tagline }),
        h("div", { class: "island-card__meta" },
          h("span", { text: child.badge }),
          h("span", { text: (child.questions || []).length + " 个词" }),
          h("span", { text: "5 张签到" })
        ),
        h("div", { class: "island-card__foot" }, h("span", { text: "登岛" }), icon("arrow-right"))
      )
    ));
  });
  shell.appendChild(h("section", { class: "archipelago-section" },
    h("div", { class: "eyebrow", text: "词库" }),
    h("h2", { class: "section-title", text: "今天练哪一组词？" }),
    h("p", { class: "section-sub", text: "每组有自己的词库和签到章，随时可以换组。" }),
    grid
  ));
  shell.appendChild(h("div", { class: "space-bottom-note" },
    h("span", { text: "练习进度保存在当前浏览器。" }),
    h("a", { href: origin }, "返回目录 ", icon("arrow-right"))
  ));
  view.innerHTML = "";
  view.appendChild(shell);
  return { title: space.name, destroy() {} };
}

function moduleBody(mod) {
  if (mod.type === "video") {
    const grid = h("div", { class: "media-grid" });
    mod.items.forEach((item) => {
      grid.appendChild(h("a", {
        class: "media-card", href: biliSearch(item.query), target: "_blank", rel: "noopener noreferrer",
        title: "在 B 站搜索相关视频",
      },
        h("div", { class: "media-card__art" },
          h("span", { text: item.art || "▶" }),
          h("span", { class: "media-card__play" }, icon("play"))
        ),
        h("div", { class: "media-card__body" },
          h("small", { text: item.meta }),
          h("b", { text: item.title }),
          h("span", { text: "去 B 站看 ↗" })
        )
      ));
    });
    return grid;
  }
  if (mod.type === "tips" || mod.type === "steps" || mod.type === "checklist") {
    const list = h(mod.type === "steps" ? "ol" : "div", { class: "module-list module-list--" + mod.type });
    mod.items.forEach((item, i) => {
      list.appendChild(h("li", { class: "module-tip" },
        h("span", { class: "module-tip__no", text: mod.type === "checklist" ? "✓" : String(i + 1).padStart(2, "0") }),
        h("div", null,
          item.title ? h("b", { text: item.title }) : null,
          h("p", { text: item.text || item })
        )
      ));
    });
    return list;
  }
  if (mod.type === "formula") {
    const grid = h("div", { class: "formula-grid" });
    mod.items.forEach((item) => {
      grid.appendChild(h("div", { class: "formula-card" },
        h("small", { text: item.label }),
        h("b", { text: item.formula })
      ));
    });
    return grid;
  }
  if (mod.type === "table") {
    return h("div", { class: "module-table-wrap" },
      h("table", { class: "module-table" },
        h("thead", null, h("tr", null, mod.columns.map((col) => h("th", { text: col })))),
        h("tbody", null, mod.rows.map((row) => h("tr", null, row.map((cell) => h("td", { text: cell })))))
      )
    );
  }
  if (mod.type === "timeline") {
    return h("div", { class: "archive-line" },
      mod.items.map((item) => h("div", { class: "archive-line__item" },
        h("b", { text: item.year }),
        h("p", { text: item.text })
      ))
    );
  }
  if (mod.type === "code") {
    return h("div", { class: "code-cards" },
      mod.items.map((item) => h("div", { class: "code-card" },
        h("div", { class: "code-card__head" }, h("span", { text: item.title }), h("small", { text: "JAVA" })),
        h("pre", { text: item.code })
      ))
    );
  }
  if (mod.type === "tool") {
    return h("button", {
      class: "tool-launch", type: "button", onClick: () => openTool(mod.action),
    }, h("span", { class: "tool-launch__icon", text: mod.action === "calculator" ? "∑" : mod.action === "terminal" ? ">_" : mod.action === "lawn" ? "☀" : "⋈" }),
      h("span", null, h("b", { text: mod.title }), h("small", { text: mod.text })),
      h("span", { class: "tool-launch__go" }, icon("arrow-right"))
    );
  }
  return null;
}

function renderModules(space) {
  const modules = SPACE_MODULES[space.id] || [];
  if (!modules.length) return null;
  const section = h("section", { class: "space-modules" },
    h("div", { class: "space-modules__head" },
      h("div", null,
        h("div", { class: "eyebrow", text: "BEYOND THE QUIZ" }),
        h("h2", { class: "section-title", text: "这个空间的训练舱" })
      ),
      h("span", { class: "space-pill", text: modules.length + " 个模块" })
    ),
    h("div", { class: "space-modules__grid" },
      modules.map((mod) => h("section", { class: "space-module space-module--" + mod.type },
        h("header", { class: "space-module__head" },
          h("div", null, h("h3", { text: mod.title }), h("p", { text: mod.tag || "原创内容 · 本地可用" })),
          h("span", { class: "space-module__no", text: mod.type === "video" ? "VIDEO" : mod.type.toUpperCase() })
        ),
        moduleBody(mod)
      ))
    ),
    h("p", { class: "space-modules__note", text: "视频卡片只提供 B 站搜索入口，不搬运、不嵌入第三方录像；游戏版本与数值以游戏内为准。" })
  );
  return section;
}

export async function render(view, ctx) {
  const origin=safeBack(ctx.route.query.back,"#/spaces");
  const retry=Number(ctx.route.query.retry);
  if (/^lab-[0-8]$/.test(ctx.route.query.id)) return (await import("../lab.js?v=233")).lab(view,Number(ctx.route.query.id.slice(4)),origin,retry);
  if(ctx.route.query.id==="kaoyan408"){
    location.replace("#/signin");
    return {};
  }
  const space = getSpace(ctx.route.query.id || "");
  if (!space) {
    view.innerHTML = "";
    view.appendChild(h("div", { class: "card", style: { "max-width": "620px", margin: "60px auto", "text-align": "center" } },
      h("h2", { text: "找不到这个空间" }),
      h("p", { class: "section-sub", text: "从目录里重新选一门课。" }),
      h("a", { class: "btn btn--primary", href: origin, style: { "margin-top": "18px" } }, "返回目录")
    ));
    return { title: "未找到空间" };
  }

  if (space.children && space.children.length) {
    return renderArchipelago(view, space, origin);
  }

  const state = loadState(space);
  const retrying=Number.isInteger(retry)&&!!space.questions?.[retry];
  let index = retrying ? retry : (state.cursor ?? state.solved ?? 0) % (space.questions?.length||1);
  if (index < 0) index = 0;
  let selected = -1;
  let answered = false;
  let combo = 0;
  let sessionCorrect = 0;
  let sessionCount = 0;

  const mode = space.mode || "timeline";
  const shell = h("div", {
    class: "space-page space-mode-" + mode + " space-cover-" + (space.cover || "station"),
    style: {
      "--space": space.accent,
      "--space-deep": space.accent2 || "#13202a",
    },
  });

  const rankBar = h("span", { class: "space-rank__bar" });
  const rankText = h("b", { class: "space-rank__name" });
  const rankNext = h("small", { class: "space-rank__next" });
  const xpText = h("span", { class: "space-rank__xp" });
  const signButton = h("button", { class: "btn btn--primary", type: "button", onClick: () => signToday() });
  const sceneCard = h("div", { class: "space-scene" });
  const sceneCollection = h("div", { class: "space-scenes" });
  const practice = h("div", { class: "space-practice" });

  function persist() {
    saveState(space, state);
  }

  function signToday() {
    const today = todayKey();
    if (state.lastSign === today) {
      toast("今天已经签过了，明天再来。", "info");
      return;
    }
    const scene = sceneFor(space, state);
    const yesterday = new Date(Date.now() - 86400000);
    const yKey = yesterday.getFullYear() + "-" + String(yesterday.getMonth() + 1).padStart(2, "0") + "-" + String(yesterday.getDate()).padStart(2, "0");
    state.streak = state.lastSign === yKey ? (state.streak || 0) + 1 : 1;
    state.lastSign = today;
    if (!state.scenes.includes(scene.index)) state.scenes.push(scene.index);
    state.xp = (state.xp || 0) + 8;
    persist();
    playTone("sign");
    paint();
    toast("今日补给已收入图鉴 +8 XP", "success");
  }

  function signScene() {
    const today = state.lastSign === todayKey();
    return today ? sceneFor(space, state) : null;
  }

  function paintRank() {
    const rank = rankOf(space, state.xp || 0);
    rankText.textContent = rank.current.name;
    rankNext.textContent = rank.next ? ("下一阶 · " + rank.next.name) : "已到当前最高阶";
    xpText.textContent = (state.xp || 0) + " XP";
    rankBar.style.width = rank.pct + "%";
  }

  function paintScene() {
    const signed = state.lastSign === todayKey();
    const scene = signScene() || (space.scenes && space.scenes[0]) || { name: "等待开启", line: "签下今天的第一笔。", glyph: space.glyph };
    const signStyle = space.signStyle || "gallery";
    sceneCard.className = "space-scene space-scene--" + signStyle + (signed ? " is-signed" : "");
    sceneCard.innerHTML = "";
    sceneCard.appendChild(h("div", { class: "space-scene__sky" },
      h("span", { class: "space-scene__glyph", text: scene.glyph }),
      h("span", { class: "space-scene__no", text: "S" + String((scene.index || 0) + 1).padStart(2, "0") }),
      h("span", { class: "space-scene__season", text: signed ? "TODAY · SIGNED" : "TODAY · OPEN" })
    ));
    sceneCard.appendChild(h("div", { class: "space-scene__body" },
      h("small", { text: signed ? "今日签 · 已收下" : "今日签 · 待开启" }),
      h("h3", { text: scene.name }),
      h("p", { text: scene.line })
    ));
    signButton.innerHTML = "";
    signButton.appendChild(icon(signed ? "check" : "spark"));
    signButton.appendChild(h("span", { text: signed ? "今天已签 · 明天再来" : "抽取今日补给" }));
    signButton.disabled = signed;

    const scenes = space.scenes || [];
    sceneCollection.className = "space-scenes space-scenes--" + signStyle;
    sceneCollection.innerHTML = "";
    if (signStyle === "trail") {
      const trail = h("div", { class: "space-trail" });
      scenes.forEach((item, sceneIndex) => {
        const got = state.scenes.includes(sceneIndex);
        trail.appendChild(h("div", { class: "space-trail__node" + (got ? " is-got" : "") },
          h("span", { text: got ? item.glyph : "·" }),
          h("small", { text: got ? item.name : "待点亮" })
        ));
      });
      sceneCollection.appendChild(trail);
      return;
    }
    if (signStyle === "stamp" || signStyle === "archive" || signStyle === "lawn" || signStyle === "blocks" || signStyle === "terminal") {
      const wrap = h("div", { class: "space-stamps space-stamps--" + signStyle });
      scenes.forEach((item, sceneIndex) => {
        const got = state.scenes.includes(sceneIndex);
        wrap.appendChild(h("div", { class: "space-stamp" + (got ? " is-got" : ""), title: got ? item.line : "未收集" },
          h("span", { text: got ? item.glyph : "?" }),
          h("small", { text: got ? item.name : "未收集" })
        ));
      });
      sceneCollection.appendChild(wrap);
      return;
    }
    if (signStyle === "orbit") {
      const orbit = h("div", { class: "space-orbit-list" });
      scenes.forEach((item, sceneIndex) => {
        const got = state.scenes.includes(sceneIndex);
        orbit.appendChild(h("div", { class: "space-orbit-node" + (got ? " is-got" : "") },
          h("span", { text: got ? item.glyph : "✧" }),
          h("small", { text: got ? item.name : "未点亮" })
        ));
      });
      sceneCollection.appendChild(orbit);
      return;
    }
    scenes.forEach((item, sceneIndex) => {
      const got = state.scenes.includes(sceneIndex);
      sceneCollection.appendChild(h("div", {
        class: "space-scene-mini" + (got ? " is-got" : ""),
        title: got ? item.line : "尚未收入图鉴",
      }, h("span", { text: got ? item.glyph : "?" }), h("small", { text: got ? item.name : "未收集" })));
    });
  }

  function questionVisual(space, q) {
    const kind = q.visual || space.cover || "station";
    if (kind === "code") {
      const code = q.code || (space.id === "java"
        ? "public class Main {\n  public static void main(String[] args) {\n    System.out.println(\"Hello\");\n  }\n}"
        : "> compile  ->  run");
      return h("div", { class: "space-visual space-visual--code" },
        h("div", { class: "space-visual__bar" }, h("span", { text: "JAVA / 只读代码卡" }), h("small", { text: "javac → java" })),
        h("pre", { text: code })
      );
    }
    if (kind === "graph" || kind === "tree") {
      const tree = q.visual === "tree";
      const el = h("div", { class: "space-visual space-visual--graph" });
      el.innerHTML = tree
        ? '<svg viewBox="0 0 420 170" aria-label="树结构"><g stroke="#a58bff" fill="none" stroke-width="2"><path d="M210 32 L110 85 M210 32 L310 85 M110 85 L65 140 M110 85 L155 140 M310 85 L265 140 M310 85 L355 140"/></g><g fill="#17132d" stroke="#c9bbff" stroke-width="2"><circle cx="210" cy="32" r="20"/><circle cx="110" cy="85" r="18"/><circle cx="310" cy="85" r="18"/><circle cx="65" cy="140" r="16"/><circle cx="155" cy="140" r="16"/><circle cx="265" cy="140" r="16"/><circle cx="355" cy="140" r="16"/></g><g fill="#f4efe3" font-size="11" font-family="monospace" text-anchor="middle"><text x="210" y="36">1</text><text x="110" y="89">2</text><text x="310" y="89">3</text><text x="65" y="144">4</text><text x="155" y="144">5</text><text x="265" y="144">6</text><text x="355" y="144">7</text></g></svg>'
        : '<svg viewBox="0 0 420 170" aria-label="关系图"><g stroke="#a58bff" fill="none" stroke-width="2" marker-end="url(#arrow)"><path d="M80 50 L180 40 M180 40 L310 70 M80 50 L130 130 M180 40 L175 130 M310 70 L275 135 M130 130 L275 135"/></g><defs><marker id="arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 z" fill="#a58bff"/></marker></defs><g fill="#17132d" stroke="#c9bbff" stroke-width="2"><circle cx="80" cy="50" r="18"/><circle cx="180" cy="40" r="18"/><circle cx="310" cy="70" r="18"/><circle cx="130" cy="130" r="18"/><circle cx="175" cy="130" r="18"/><circle cx="275" cy="135" r="18"/></g><g fill="#f4efe3" font-size="11" font-family="monospace" text-anchor="middle"><text x="80" y="54">a</text><text x="180" y="44">b</text><text x="310" y="74">c</text><text x="130" y="134">d</text><text x="175" y="134">e</text><text x="275" y="139">f</text></g></svg>';
      return el;
    }
    if (kind === "lawn") {
      const grid = h("div", { class: "visual-lawn" });
      ["☀", "●", "▣", "☀", "●", "❄", "▣", "●", "☀", "●", "▣", "☀", "●", "❄", "▣"].forEach((glyph, i) => {
        grid.appendChild(h("span", { class: i % 4 === 2 ? "is-wall" : "", text: glyph }));
      });
      return h("div", { class: "space-visual space-visual--lawn" }, h("div", { class: "space-visual__bar" }, h("span", { text: "草坪沙盘 · 5 lanes" }), h("small", { text: "阳光经济 / 前排 / 输出" })), grid);
    }
    if (kind === "blocks") {
      return h("div", { class: "space-visual space-visual--blocks" },
        h("div", { class: "visual-blocks" }, ["木", "石", "铁", "红", "钻", "床"].map((t) => h("span", { text: t })))
      );
    }
    if (kind === "formula") {
      return h("div", { class: "space-visual space-visual--formula" },
        h("small", { text: "FORMULA CARD · " + (q.topic || "数学") }),
        h("b", { text: q.formula || "ƒ(x) = ?" })
      );
    }
    if (kind === "arena" || kind === "ops" || kind === "map") {
      return h("div", { class: "space-visual space-visual--map" },
        h("div", { class: "visual-map" },
          h("span", { class: "map-line map-line--a" }), h("span", { class: "map-line map-line--b" }),
          h("span", { class: "map-base map-base--blue", text: "我方" }),
          h("span", { class: "map-base map-base--red", text: "目标" }),
          h("span", { class: "map-node map-node--a", text: "A" }), h("span", { class: "map-node map-node--b", text: "B" })
        )
      );
    }
    if (kind === "elements" || kind === "tide") {
      return h("div", { class: "space-visual space-visual--elements" },
        h("div", { class: "visual-elements" }, ["火", "水", "冰", "雷", "岩", "风"].map((t) => h("span", { text: t })))
      );
    }
    if (kind === "archive") {
      return h("div", { class: "space-visual space-visual--archive" },
        h("div", { class: "visual-archive" }, ["1921", "1949", "1978", "2012", "2021"].map((t) => h("span", { text: t })))
      );
    }
    if (kind === "terminal" || kind === "network" || kind === "binary") {
      return h("div", { class: "space-visual space-visual--terminal" },
        h("div", { class: "space-visual__bar" }, h("span", { text: "C:\\first-aid>" }), h("small", { text: "只读诊断" })),
        h("pre", { text: q.code || (kind === "network" ? "ping 127.0.0.1  ->  OK\nnslookup example.com" : kind === "binary" ? "1010₂ = 10₁₀" : "help / ping / dns / backup") })
      );
    }
    return null;
  }

  function optionLetter(i) {
    return String.fromCharCode(65 + i);
  }

  function paintPractice() {
    practice.innerHTML = "";
    const list = space.questions || [];
    if (!list.length) {
      practice.appendChild(h("p", { class: "space-empty", text: "这个空间的题库还在整理。" }));
      return;
    }
    if (index >= list.length) index = 0;
    const q = list[index];
    const rank = rankOf(space, state.xp || 0);
    const progress = ((index + (answered ? 1 : 0)) / list.length) * 100;

    practice.appendChild(h("div", { class: "space-practice__head" },
      h("div", null,
        h("div", { class: "eyebrow", text: MODE_LABEL[mode] || "练习" }),
        h("div", { class: "space-practice__meta" },
          h("span", { text: (q.topic || "综合") }),
          h("span", { text: "第 " + (index + 1) + " / " + list.length + " 题" }),
          combo > 1 ? h("span", { class: "space-combo", text: "COMBO ×" + combo }) : null
        )
      ),
      h("div", { class: "space-rank" },
        h("span", { class: "space-rank__label", text: rank.current.name }),
        rankBar,
        h("small", { text: state.xp + " XP" })
      )
    ));

    practice.appendChild(h("div", { class: "space-progress" }, h("span", { style: { width: progress + "%" } })));

    const questionBox = h("div", { class: "space-question" });
    if (mode === "words" && q.word) {
      questionBox.appendChild(h("div", { class: "space-word" },
        h("span", { class: "space-word__eyebrow", text: "WORD OF THE MOMENT" }),
        h("b", { text: q.word }),
        h("small", { text: q.phonetic || "语境 · 搭配 · 词义" })
      ));
    }
    if (mode === "formula") {
      questionBox.appendChild(h("div", { class: "space-formula-mark", text: "ƒ(x)" }));
    }
    if (mode === "terminal") {
      questionBox.appendChild(h("div", { class: "space-terminal-bar" },
        h("span", { text: "C:\\study>" }),
        h("small", { text: "排查模式 / 只读" })
      ));
    }
    const visual = questionVisual(space, q);
    if (visual) questionBox.appendChild(visual);
    questionBox.appendChild(h("h2", { class: "space-question__stem", text: q.q }));

    const options = h("div", { class: "space-options" });
    (q.options || []).forEach((text, i) => {
      const correct = i === q.answer;
      const button = h("button", {
        class: "space-option" + (answered && correct ? " is-correct" : "") + (answered && selected === i && !correct ? " is-wrong" : ""),
        type: "button",
        disabled: answered,
        onClick: () => choose(i),
      },
        h("span", { class: "space-option__letter", text: optionLetter(i) }),
        h("span", { class: "space-option__text", text })
      );
      options.appendChild(button);
    });
    questionBox.appendChild(options);

    if (answered) {
      const correct = selected === q.answer;
      questionBox.appendChild(h("div", { class: "space-explain" + (correct ? " is-correct" : " is-wrong") },
        h("div", { class: "space-explain__title" },
          icon(correct ? "check" : "info"),
          h("b", { text: correct ? "判断正确" : "再看一遍" }),
          h("span", { text: correct ? "+" + (10 + Math.min(10, combo * 2)) + " XP" : "已加入错题本" })
        ),
        h("p", { text: q.explain || "回到题目关键词，先排除明显不符合的选项。" })
      ));
    }

    practice.appendChild(questionBox);
    practice.appendChild(h("div", { class: "space-practice__foot" },
      h("button", { class: "space-link", type: "button", onClick: resetProgress }, icon("refresh"), h("span", { text: "重置本地进度" })),
      answered ? h("button", { class: "btn btn--primary", type: "button", onClick: nextQuestion },
        h("span", { text: retrying?(selected===q.answer?"返回错题本":"重做这题"):index === list.length - 1 ? "再来一轮" : "下一题" }), icon("arrow-right"))
        : h("span", { class: "space-hint", text: "选择一个答案，题解会立即出现。" })
    ));
  }

  function choose(i) {
    if (answered) return;
    const q = (space.questions || [])[index];
    if (!q) return;
    selected = i;
    answered = true;
    const correct = i === q.answer;
    markAnswer(space.id,index,correct);
    sessionCount++;
    if (correct) {
      sessionCorrect++; window.dispatchEvent(new Event("isles-correct"));
      combo++;
      const gain = 10 + Math.min(10, combo * 2);
      state.xp = (state.xp || 0) + gain;
      state.correct = (state.correct || 0) + 1;
      state.bestCombo = Math.max(state.bestCombo || 0, combo);
      playTone("correct");
    } else {
      combo = 0;
      playTone("wrong");
    }
    if(!retrying){
      state.solved = Math.max(state.solved || 0, index + 1);
      state.cursor=(index+1)%space.questions.length;
    }
    persist();
    paint();
  }

  function nextQuestion() {
    if(retrying){
      if(selected===space.questions[index].answer) location.hash="#/review";
      else {selected=-1;answered=false;paint();}
      return;
    }
    const list = space.questions || [];
    if (!list.length) return;
    if (index >= list.length - 1) {
      toast("一轮结束。换个空间，或再来一轮。", "success");
      index = 0;
    } else {
      index++;
    }
    selected = -1;
    answered = false;
    if(index===0)combo=0;
    persist();
    paint();
  }

  function resetProgress() {
    if (!window.confirm("只重置这个空间的本地 XP、连击和签到图鉴？")) return;
    state.cursor=0;
    state.cursor = 0; state.xp = 0; state.solved = 0;
    try{localStorage.removeItem("isles181:miss:"+space.id);}catch{}
    state.correct = 0; state.streak = 0;
    state.lastSign = ""; state.scenes = []; state.bestCombo = 0;
    index = 0; selected = -1; answered = false; combo = 0;
    persist();
    paint();
    toast("这个空间的本地进度已清空。", "info");
  }

  function paint() {
    paintRank();
    const counters=shell.querySelectorAll(".space-hero__meta b");
    [state.xp,state.streak,state.correct].forEach((n,i)=>{if(counters[i])counters[i].textContent=n||0;});
    const streak=shell.querySelector(".space-signin .space-pill");
    if(streak)streak.textContent="连续 "+(state.streak||0)+" 天";
    const count=shell.querySelector(".space-collection-head small");
    if(count)count.textContent=state.scenes.length+" / "+(space.scenes||[]).length;
    paintScene();
    paintPractice();
  }

  // 空间头部
  shell.appendChild(h("div", { class: "space-crumb" },
    h("a", { href: origin }, icon("arrow-left"), h("span", { text: origin==="#/review"?"返回错题本":origin==="#/progress"?"返回学习记录":origin.startsWith("#/space?")?"返回英语词汇":"返回学习空间" })),
    h("span", { class: "space-crumb__slash", text: "/" }),
    h("span", { text: categoryName(space.category) }),
    h("span", { class: "space-crumb__slash", text: "/" }),
    h("b", { text: space.name })
  ));

  const savedPoster = getPoster(space.id);
  shell.appendChild(h("header", { class: "space-hero" },
    h("div", { class: "space-poster space-poster--" + (space.cover || "station") + (savedPoster ? " has-photo" : ""), "aria-hidden": "true" },
      h("span", { class: "poster-photo", style: savedPoster ? { backgroundImage: 'url("' + savedPoster + '")' } : {} }),
      h("span", { class: "poster-orb poster-orb--a" }),
      h("span", { class: "poster-orb poster-orb--b" }),
      h("span", { class: "poster-grid" }),
      h("span", { class: "poster-figure poster-figure--a" }),
      h("span", { class: "poster-figure poster-figure--b" }),
      h("span", { class: "poster-glyph", text: space.glyph })
    ),
    h("div", { class: "space-hero__mark", "aria-hidden": "true" },
      h("span", { text: space.glyph }),
      h("small", { text: space.en })
    ),
    h("div", { class: "space-hero__copy" },
      h("div", { class: "eyebrow", text: labels[space.id]?.[0]||space.name }),
      h("h1", { text: space.name }),
      h("p", { text: labels[space.id]?.[1]||space.desc }),
      h("div", { class: "space-hero__meta" },
        h("span", null, icon("star"), h("b", { text: String(state.xp || 0) }), " XP"),
        h("span", null, icon("flame"), h("b", { text: String(state.streak || 0) }), " 天"),
        h("span", null, icon("target"), h("b", { text: String(state.correct || 0) }), " 题答对")
      ),
      h("a", { class: "space-principle-link", href: "#/principles?id=" + principleForSpace(space.id) + "&from=space:" + encodeURIComponent(space.id) }, "看相关的 3D 图解 →"),
        h("a",{class:"space-principle-link",href:"#/library?book="+principleForSpace(space.id)},"知识库与练习 →")
    ),
    h("div", { class: "space-hero__rank" },
      h("small", { text: "当前阶位" }),
      rankText,
      rankNext,
      xpText
    ),
    h("button", {
      class: "poster-upload", type: "button", title: "只保存在本机浏览器，不上传服务器；请使用自有或授权图片",
      onClick: async () => {
        const data = await choosePoster(space.id);
        if (!data) { toast("图片太大或未选择；请换一张小一点的图片。", "info"); return; }
        const box = shell.querySelector(".space-poster");
        const photo = box && box.querySelector(".poster-photo");
        if (photo) photo.style.backgroundImage = 'url("' + data + '")';
        if (box) box.classList.add("has-photo");
        toast("本机海报已更换；只保存在当前浏览器。", "success");
      },
    }, icon("image"), h("span", { text: "本机海报" }))
  ));


  shell.appendChild(h("div", { class: "space-layout" },
    h("section", { class: "space-signin panel" },
      h("div", { class: "space-panel-head" },
        h("div", null,
          h("div", { class: "eyebrow", text: "DAILY SUPPLY" }),
          h("h2", { class: "section-title", text: "今日补给" })
        ),
        h("span", { class: "space-pill", text: "连续 " + (state.streak || 0) + " 天" })
      ),
      sceneCard,
      signButton,
      h("div", { class: "space-collection-head" },
        h("span", { text: "空间图鉴" }),
        h("small", { text: state.scenes.length + " / " + (space.scenes || []).length })
      ),
      sceneCollection,
      h("p", { class: "space-footnote", text: space.note || "本地签到只保存在这台设备。" })
    ),
    h("section", { class: "space-play panel" }, practice)
  ));

  const cleanup = space.category==="game" ? lesson(shell,space.id) : null;
  const modules = renderModules(space);
  if (modules) shell.appendChild(modules);

  shell.appendChild(h("div", { class: "space-bottom-note" },
    h("span", { text: "这组练习保存在当前浏览器。" }),
    h("a", { href: origin }, "返回目录 ", icon("arrow-right"))
  ));

  view.innerHTML = "";
  const links=h("nav",{class:"within","aria-label":"本页内容"});
  for(const [target,name] of [[".space-play","练习"],[".space-signin","签到与收藏"],[".lesson17","放映厅"],[".space-modules","拓展阅读"]]){
    const node=shell.querySelector(target);
    if(node)links.append(h("button",{type:"button",text:name,onClick:()=>{if(node.tagName==="DETAILS")node.open=true;node.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth"});}}));
  }
  shell.querySelector(".space-hero").after(links);
  view.appendChild(shell);
  if (mode === "formula" || mode === "graph") {
    view.appendChild(h("button", {
      class: "math-calc-fab", type: "button", title: "打开科学计算器",
      onClick: () => openTool("calculator"),
    }, h("span", { text: "∑" }), h("small", { text: "计算器" })));
  }
  paint();

  return {
    title: space.name,
    destroy() { cleanup?.(); },
  };
}
