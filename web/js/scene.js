/**
 * 408 补给站 · 96 种签到画面引擎（纯前端渲染，零图片资源）
 *
 * 24 节气 × 4 时段 = 96 幅画面。颜色、星图、山形、粒子、水豚表情都由
 * 服务端下发的画面元数据 + 固定种子生成，同一编号每次打开都长得一样，
 * 不同编号之间又各有各的星海。
 *
 * 版权声明：本项目全部代码、文案、题目与视觉设计版权归 罗天祥 所有。
 */

import { h, icon, seededRandom } from "./ui.js?v=20261202r";

const NS = "http://www.w3.org/2000/svg";
const PERIOD_CLASS = ["night", "morning", "noon", "dusk"];
const SEASON_CN = { spring: "春", summer: "夏", autumn: "秋", winter: "冬" };
const SEASON_EN = { spring: "SPRING", summer: "SUMMER", autumn: "AUTUMN", winter: "WINTER" };

let sceneObserver = null;

function ensureSceneObserver() {
  if (!sceneObserver) {
    sceneObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        entry.target.classList.toggle("scene--paused", !entry.isIntersecting);
      }
    }, { rootMargin: "120px 0px" });
  }
  return sceneObserver;
}

function svg(tag, attrs, ...children) {
  const el = document.createElementNS(NS, tag);
  if (attrs) {
    for (const [key, value] of Object.entries(attrs)) {
      if (value === null || value === undefined || value === false) continue;
      if (key === "class") el.setAttribute("class", value);
      else if (key === "text") el.textContent = value;
      else el.setAttribute(key, String(value));
    }
  }
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    if (child instanceof Node) el.appendChild(child);
  }
  return el;
}

export function palette(scene) {
  const hue = Number(scene.hue) || 140;
  const hue2 = Number(scene.hue2) || 190;
  const period = Number(scene.periodIndex) || 0;
  let skyTop;
  let skyBottom;
  let accent;
  let glow;
  let land1;
  let land2;
  switch (period) {
    case 0: // 夜航
      skyTop = `hsl(${hue} 48% 7%)`;
      skyBottom = `hsl(${hue2} 56% 21%)`;
      accent = `hsl(${hue} 92% 70%)`;
      glow = `hsl(${hue2} 95% 64%)`;
      land1 = `hsl(${hue} 40% 15%)`;
      land2 = `hsl(${hue} 46% 8%)`;
      break;
    case 1: // 晨读
      skyTop = `hsl(${hue} 42% 30%)`;
      skyBottom = `hsl(${hue2} 68% 58%)`;
      accent = `hsl(${hue} 92% 66%)`;
      glow = `hsl(42 100% 70%)`;
      land1 = `hsl(${hue} 32% 26%)`;
      land2 = `hsl(${hue} 38% 15%)`;
      break;
    case 2: // 午战
      skyTop = `hsl(${hue} 55% 38%)`;
      skyBottom = `hsl(${hue2} 78% 68%)`;
      accent = `hsl(${hue} 94% 60%)`;
      glow = `hsl(46 100% 66%)`;
      land1 = `hsl(${hue} 30% 28%)`;
      land2 = `hsl(${hue} 36% 17%)`;
      break;
    default: // 暮省
      skyTop = `hsl(${hue} 53% 13%)`;
      skyBottom = `hsl(${hue2} 64% 34%)`;
      accent = `hsl(26 96% 64%)`;
      glow = `hsl(18 96% 58%)`;
      land1 = `hsl(${hue} 38% 14%)`;
      land2 = `hsl(${hue} 44% 7%)`;
      break;
  }
  return {
    skyTop,
    skyBottom,
    accent,
    glow,
    land1,
    land2,
    style: {
      "--h": String(hue),
      "--h2": String(hue2),
      "--sky-top": skyTop,
      "--sky-bottom": skyBottom,
      "--accent": accent,
      "--accent-2": `hsl(${hue2} 92% 68%)`,
      "--glow": glow,
      "--land-1": land1,
      "--land-2": land2,
    },
  };
}

function isCompact() {
  return typeof window.matchMedia === "function"
    && window.matchMedia("(max-width: 560px)").matches;
}

function createStars(scene, mini) {
  // 星点不是越多越好：减半后画面仍然有星海感，DOM 与动画数量却直接砍半。
  let count = mini
    ? (scene.periodIndex === 0 ? 7 : 4)
    : (scene.periodIndex === 0 ? 26 : scene.periodIndex === 3 ? 18 : scene.periodIndex === 1 ? 14 : 8);
  if (!mini && isCompact()) {
    count = Math.max(6, Math.round(count * 0.55));
  }
  const random = seededRandom(scene.artSeed || scene.id * 7919);
  const root = svg("svg", {
    class: "scene__stars",
    viewBox: "0 0 100 100",
    preserveAspectRatio: "none",
    "aria-hidden": "true",
  });
  const points = [];
  for (let i = 0; i < count; i++) {
    const x = Math.round(random() * 1000) / 10;
    const y = Math.round(random() * 620) / 10;
    const r = Math.round((0.18 + random() * 0.42) * 100) / 100;
    const opacity = 0.25 + random() * 0.7;
    const delay = Math.round(random() * 420) / 100;
    // 只让一半星点闪烁，另一半保持静止，减少同时运行的动画数量。
    const twinkle = i % 2 === 0;
    const star = svg("circle", {
      class: twinkle ? "star" : "star star--still",
      cx: x,
      cy: y,
      r,
      opacity,
      style: twinkle ? `animation-delay:${delay}s;animation-duration:${2.4 + random() * 3.2}s` : null,
    });
    root.appendChild(star);
    points.push([x, y]);
  }
  // 星座连线：几根若隐若现的线，让星图不是随机噪点。
  if (!mini && points.length > 8) {
    for (let i = 0; i < 4; i++) {
      const a = points[Math.floor(random() * points.length)];
      const b = points[Math.floor(random() * points.length)];
      root.appendChild(svg("line", {
        x1: a[0], y1: a[1], x2: b[0], y2: b[1],
        stroke: "rgba(255,255,255,0.16)",
        "stroke-width": "0.18",
      }));
    }
  }
  return root;
}

function createLand(scene, colors) {
  const random = seededRandom((scene.artSeed || 1) * 31 + 7);
  const variant = Math.floor(random() * 3);
  const root = svg("svg", {
    class: "scene__land",
    viewBox: "0 0 100 100",
    preserveAspectRatio: "none",
    "aria-hidden": "true",
  });
  root.appendChild(svg("rect", {
    x: 0, y: 72, width: 100, height: 28, fill: colors.land2, opacity: 0.35,
  }));
  if (variant === 0) {
    root.appendChild(svg("path", {
      d: "M0 72 L14 61 L24 67 L36 55 L50 66 L64 56 L78 65 L90 58 L100 66 V100 H0 Z",
      fill: colors.land1, opacity: 0.82,
    }));
  } else if (variant === 1) {
    root.appendChild(svg("path", {
      d: "M0 74 C10 64 18 69 27 60 C36 51 43 66 52 62 C62 58 67 48 77 57 C87 66 92 61 100 67 V100 H0 Z",
      fill: colors.land1, opacity: 0.85,
    }));
  } else {
    root.appendChild(svg("path", {
      d: "M0 70 L10 70 L18 60 L27 72 L39 54 L51 69 L62 59 L74 71 L85 62 L94 70 L100 66 V100 H0 Z",
      fill: colors.land1, opacity: 0.8,
    }));
  }
  root.appendChild(svg("path", {
    d: "M0 85 C14 79 24 84 38 80 C52 76 61 84 76 81 C88 78 94 82 100 79 V100 H0 Z",
    fill: colors.land2,
  }));
  root.appendChild(svg("path", {
    d: "M0 85 C14 79 24 84 38 80 C52 76 61 84 76 81 C88 78 94 82 100 79",
    fill: "none",
    stroke: "rgba(255,255,255,0.14)",
    "stroke-width": "0.35",
  }));
  return root;
}

function createParticles(scene, mini) {
  const season = scene.season || "spring";
  const type = season === "spring" ? "petal" : season === "summer" ? "firefly" : season === "autumn" ? "leaf" : "snow";
  const count = mini ? 4 : (isCompact() ? 6 : 10);
  const random = seededRandom((scene.artSeed || 3) + 911);
  const root = h("div", { class: "scene__particles", "aria-hidden": "true" });
  for (let i = 0; i < count; i++) {
    const x = 4 + random() * 92;
    const y = mini ? 8 + random() * 60 : 10 + random() * 65;
    const size = 2.5 + random() * 5.5;
    const duration = 8 + random() * 12;
    const delay = -random() * 18;
    const drift = -28 + random() * 56;
    const p = h("span", {
      class: "particle particle--" + type,
      style: {
        "--x": x + "%",
        "--y": y + "%",
        "--s": size.toFixed(1) + "px",
        "--dur": duration.toFixed(1) + "s",
        "--delay": delay.toFixed(1) + "s",
        "--drift": drift.toFixed(0) + "px",
      },
    });
    root.appendChild(p);
  }
  // 夜景额外撒几颗会呼吸的星尘
  if (!mini && scene.periodIndex === 0) {
    const dust = isCompact() ? 2 : 4;
    for (let i = 0; i < dust; i++) {
      const p = h("span", {
        class: "particle particle--star",
        style: {
          "--x": (6 + random() * 88).toFixed(1) + "%",
          "--y": (8 + random() * 62).toFixed(1) + "%",
          "--s": "3px",
          "--dur": (4 + random() * 6).toFixed(1) + "s",
          "--delay": (-random() * 8).toFixed(1) + "s",
        },
      });
      root.appendChild(p);
    }
  }
  return root;
}

function capybaraSVG(scene) {
  const night = scene.periodIndex === 0;
  const noon = scene.periodIndex === 2;
  const eye = night
    ? `<path d="M45 58q4 4 8 0" fill="none" stroke="#3b2a22" stroke-width="2.2" stroke-linecap="round"/><path d="M66 58q4 4 8 0" fill="none" stroke="#3b2a22" stroke-width="2.2" stroke-linecap="round"/>`
    : noon
      ? `<path d="M43 58h11" stroke="#3b2a22" stroke-width="2.6" stroke-linecap="round"/><path d="M65 58h11" stroke="#3b2a22" stroke-width="2.6" stroke-linecap="round"/>`
      : `<circle cx="49" cy="57" r="3.4" fill="#3b2a22"/><circle cx="70" cy="57" r="3.4" fill="#3b2a22"/><circle cx="50.2" cy="55.8" r="1.1" fill="#fff"/><circle cx="71.2" cy="55.8" r="1.1" fill="#fff"/>`;
  return `
    <svg viewBox="0 0 120 120" role="img" aria-label="水豚学长">
      <ellipse cx="60" cy="105" rx="31" ry="7" fill="rgba(0,0,0,.28)"/>
      <ellipse cx="60" cy="88" rx="27" ry="24" fill="#c99363"/>
      <ellipse cx="60" cy="91" rx="19" ry="17" fill="#dfb181"/>
      <circle cx="60" cy="58" r="27" fill="#c99363"/>
      <circle cx="60" cy="60" r="21" fill="#dfb181"/>
      <ellipse cx="40" cy="37" rx="8" ry="7" fill="#c99363"/>
      <ellipse cx="80" cy="37" rx="8" ry="7" fill="#c99363"/>
      <ellipse cx="40" cy="37" rx="4" ry="3.4" fill="#f0b7a4"/>
      <ellipse cx="80" cy="37" rx="4" ry="3.4" fill="#f0b7a4"/>
      <circle cx="60" cy="55" r="34" fill="rgba(190,235,255,.10)" stroke="rgba(210,245,255,.85)" stroke-width="2.4"/>
      <path d="M38 33c5-8 14-12 22-12" fill="none" stroke="rgba(255,255,255,.65)" stroke-width="2" stroke-linecap="round"/>
      <circle cx="34" cy="84" r="3" fill="rgba(255,255,255,.6)"/>
      <path d="M56 44c1-2 3-3 4-3s3 1 4 3" fill="none" stroke="#a9764c" stroke-width="1.6" stroke-linecap="round"/>
      ${eye}
      <ellipse cx="42" cy="68" rx="5.5" ry="3" fill="#f09b91" opacity=".5"/>
      <ellipse cx="78" cy="68" rx="5.5" ry="3" fill="#f09b91" opacity=".5"/>
      <ellipse cx="60" cy="69" rx="5" ry="3.6" fill="#8d5a3c"/>
      <path d="M60 72v3M56 77q4 3 8 0" fill="none" stroke="#6d4430" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M31 89c-4 2-6 5-6 8M89 89c4 2 6 5 6 8" fill="none" stroke="#c99363" stroke-width="5" stroke-linecap="round"/>
      <path d="M60 21v-6" stroke="rgba(210,245,255,.85)" stroke-width="2" stroke-linecap="round"/>
      <circle cx="60" cy="13" r="3" fill="#ffc93c" stroke="rgba(255,255,255,.8)" stroke-width="1"/>
    </svg>`;
}

function createMiniStars(scene) {
  const count = scene.periodIndex === 0 ? 7 : 5;
  const random = seededRandom((scene.artSeed || scene.id * 7919) + 17);
  const root = svg("svg", {
    class: "scene__stars",
    viewBox: "0 0 100 100",
    preserveAspectRatio: "none",
    "aria-hidden": "true",
  });
  for (let i = 0; i < count; i++) {
    root.appendChild(svg("circle", {
      cx: (4 + random() * 92).toFixed(1),
      cy: (4 + random() * 62).toFixed(1),
      r: (0.2 + random() * 0.4).toFixed(2),
      opacity: (0.3 + random() * 0.65).toFixed(2),
      fill: "#fff",
    }));
  }
  return root;
}

function escapeHtml(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[ch]));
}

/**
 * 图鉴缩略图用 HTML 字符串一次性生成，再交给浏览器解析。
 * 96 张卡片逐个 createElementNS 太慢，尤其在 4 倍 CPU 限速的轻薄本上；
 * 一次 innerHTML 解析能把首轮滚动的长任务压下去。
 */
export function createMiniSceneHTML(scene, options = {}) {
  const locked = Boolean(options.locked);
  const colors = palette(scene);
  const period = Number(scene.periodIndex) || 0;
  const season = scene.season || "spring";
  const className = [
    "scene",
    "scene--" + (PERIOD_CLASS[period] || "night"),
    "scene--" + season,
    "scene--mini",
    locked ? "scene--locked" : "",
  ].filter(Boolean).join(" ");
  const style = Object.keys(colors.style).map((key) =>
    key + ":" + escapeHtml(colors.style[key])
  ).join(";");
  const code = scene.code || ("S" + String(scene.id).padStart(3, "0"));
  const seasonText = (SEASON_EN[season] || "SEASON") + " · " + (SEASON_CN[season] || "");
  // 缩略图刻意不用内联 SVG：96 张卡各带两个 SVG 时，浏览器的解析和样式计算
  // 会成为首轮滚动的长任务。山形交给 CSS 伪元素，星点交给天空渐变。
  return '<div class="' + className + '" style="' + style + '" aria-label="'
    + escapeHtml(scene.name + "，第 " + scene.id + " 种签到画面") + '">'
    + '<div class="scene__sky"></div>'
    + '<div class="scene__sun"></div>'
    + '<div class="scene__watermark">' + escapeHtml(scene.termChar || scene.term || "签") + '</div>'
    + '<div class="scene__topline"><span class="scene__code">' + escapeHtml(code) + '</span>'
    + '<span class="scene__season">' + escapeHtml(seasonText) + '</span></div>'
    + '<div class="scene__mini-label"><b>' + escapeHtml(scene.term || "") + '</b>'
    + '<span>' + escapeHtml(scene.period || "") + '</span></div>'
    + '</div>';
}

/**
 * 图鉴缩略图专用轻量画面：保留天空、山形、星点、节气字与标签，
 * 去掉极光、轨道、粒子、水豚和全部循环动画，避免 96 张缩略图同时跑动画造成卡顿。
 */
function createMiniScene(scene, locked, colors) {
  const period = Number(scene.periodIndex) || 0;
  const season = scene.season || "spring";
  const root = h("div", {
    class: [
      "scene",
      "scene--" + (PERIOD_CLASS[period] || "night"),
      "scene--" + season,
      "scene--mini",
      locked ? "scene--locked" : "",
    ].filter(Boolean).join(" "),
    style: colors.style,
    "aria-label": scene.name + "，第 " + scene.id + " 种签到画面",
  });
  root.appendChild(h("div", { class: "scene__sky" }));
  root.appendChild(createMiniStars(scene));
  root.appendChild(h("div", { class: "scene__sun" }));
  root.appendChild(createLand(scene, colors));
  root.appendChild(h("div", { class: "scene__watermark", text: scene.termChar || scene.term || "签" }));
  root.appendChild(h("div", { class: "scene__topline" },
    h("span", { class: "scene__code", text: scene.code || ("S" + String(scene.id).padStart(3, "0")) }),
    h("span", { class: "scene__season", text: (SEASON_EN[season] || "SEASON") + " · " + (SEASON_CN[season] || "") })
  ));
  root.appendChild(h("div", { class: "scene__mini-label" },
    h("b", { text: scene.term || "" }),
    h("span", { text: scene.period || "" })
  ));
  return root;
}

/**
 * 创建一幅签到画面。
 * @param {object} scene 服务端画面元数据
 * @param {{mini?:boolean, locked?:boolean, floating?:boolean, full?:boolean}} options
 */
export function createScene(scene, options = {}) {
  const mini = Boolean(options.mini);
  const locked = Boolean(options.locked);
  const colors = palette(scene);
  const period = Number(scene.periodIndex) || 0;
  const season = scene.season || "spring";

  if (mini) return createMiniScene(scene, locked, colors);

  const root = h("div", {
    class: [
      "scene",
      "scene--" + (PERIOD_CLASS[period] || "night"),
      "scene--" + season,
      mini ? "scene--mini" : "",
      options.full ? "scene--full" : "",
      options.floating ? "scene--floating" : "",
      locked ? "scene--locked" : "",
    ].filter(Boolean).join(" "),
    style: colors.style,
    "aria-label": scene.name + "，第 " + scene.id + " 种签到画面",
  });

  root.appendChild(h("div", { class: "scene__sky" }));
  root.appendChild(h("div", { class: "scene__aurora" }));
  root.appendChild(createStars(scene, mini));
  root.appendChild(h("div", { class: "scene__orbit scene__orbit--a" }));
  root.appendChild(h("div", { class: "scene__orbit scene__orbit--b" }));
  root.appendChild(h("div", { class: "scene__sun" }));
  root.appendChild(createLand(scene, colors));
  root.appendChild(h("div", { class: "scene__watermark", text: scene.termChar || scene.term || "签" }));
  root.appendChild(createParticles(scene, mini));

  root.appendChild(h("div", { class: "scene__capy", html: capybaraSVG(scene) }));

  root.appendChild(h("div", { class: "scene__topline" },
    h("span", { class: "scene__code", text: scene.code || ("S" + String(scene.id).padStart(3, "0")) }),
    h("span", { class: "scene__season", text: (SEASON_EN[season] || "SEASON") + " · " + (SEASON_CN[season] || "") })
  ));

  root.appendChild(h("div", { class: "scene__stamp" },
    h("b", { text: scene.termChar || "签" }),
    h("small", { text: (scene.period || "签").slice(0, 1) })
  ));

  const poem = Array.isArray(scene.poem) ? scene.poem : [scene.poem || "", ""];
  root.appendChild(h("div", { class: "scene__meta" },
    h("div", { class: "scene__meta-term", text: "节气 · " + scene.term + "  |  " + scene.period }),
    h("h3", { class: "scene__meta-name", text: scene.name }),
    h("p", { class: "scene__meta-poem", text: poem[0] || "" }),
    h("p", { class: "scene__meta-line", text: scene.periodLine || poem[1] || "" }),
    h("div", { class: "scene__meta-tags" },
      h("span", { text: scene.shichen || "" }),
      h("span", { text: scene.periodHours || "" }),
      h("span", { text: "第 " + String(scene.id).padStart(2, "0") + " / 96 签" })
    )
  ));

  root.appendChild(h("div", { class: "scene__shine" }));

  // 主画面滚出视口后暂停动画，避免一边看图鉴一边还在为首页的星海烧 GPU。
  if (!mini && typeof IntersectionObserver === "function") {
    ensureSceneObserver().observe(root);
  }

  if (locked) {
    root.appendChild(h("div", { class: "scene__lock" },
      icon("lock"),
      h("span", { text: "未解锁" })
    ));
  }

  return root;
}

export function seasonLabel(season) {
  return SEASON_CN[season] || "";
}
