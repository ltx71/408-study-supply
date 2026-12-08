/**
 * 408 补给站 · 签到画面引擎
 *
 * 每张签是一幅单 SVG 海报：天空、极光、星图、山形、日轮、节气字与印章
 * 全部由固定种子生成。相比以前几十层 DOM + 滤镜，单 SVG 在手机上也能
 * 保留细节，同时只让少量元素做 transform / opacity 动画。
 *
 * 版权声明：本项目全部代码、文案、题目与视觉设计版权归 罗天祥 所有。
 */

import { h, icon, seededRandom } from "./ui.js?v=20261209d";

const PERIOD_CLASS = ["night", "morning", "noon", "dusk"];
const SEASON_CN = { spring: "春", summer: "夏", autumn: "秋", winter: "冬" };
const SEASON_EN = { spring: "SPRING", summer: "SUMMER", autumn: "AUTUMN", winter: "WINTER" };

let posterSeq = 0;
let sceneObserver = null;

function ensureSceneObserver() {
  if (!sceneObserver) {
    sceneObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        entry.target.classList.toggle("scene--paused", !entry.isIntersecting);
      }
    }, { rootMargin: "160px 0px" });
  }
  return sceneObserver;
}

function esc(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[ch]));
}

/**
 * 更克制的画册色系：保留节气色相，但降低饱和度、加入香槟金与墨色。
 */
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
  if (period === 0) {
    skyTop = `hsl(${hue}, 34%, 8%)`;
    skyBottom = `hsl(${hue2}, 38%, 21%)`;
    accent = `hsl(${hue}, 62%, 72%)`;
    glow = "hsl(40, 82%, 68%)";
    land1 = `hsl(${hue}, 30%, 12%)`;
    land2 = `hsl(${hue2}, 34%, 7%)`;
  } else if (period === 1) {
    skyTop = `hsl(${hue}, 28%, 27%)`;
    skyBottom = `hsl(${hue2}, 42%, 62%)`;
    accent = `hsl(${hue}, 58%, 70%)`;
    glow = "hsl(42, 88%, 72%)";
    land1 = `hsl(${hue}, 26%, 22%)`;
    land2 = `hsl(${hue2}, 30%, 13%)`;
  } else if (period === 2) {
    skyTop = `hsl(${hue}, 30%, 36%)`;
    skyBottom = `hsl(${hue2}, 46%, 68%)`;
    accent = `hsl(${hue}, 60%, 62%)`;
    glow = "hsl(46, 84%, 70%)";
    land1 = `hsl(${hue}, 26%, 24%)`;
    land2 = `hsl(${hue2}, 30%, 15%)`;
  } else {
    skyTop = `hsl(${hue}, 32%, 13%)`;
    skyBottom = `hsl(24, 40%, 33%)`;
    accent = `hsl(30, 72%, 66%)`;
    glow = "hsl(26, 88%, 62%)";
    land1 = `hsl(${hue}, 30%, 13%)`;
    land2 = `hsl(${hue2}, 32%, 7%)`;
  }
  return {
    skyTop,
    skyBottom,
    accent,
    glow,
    land1,
    land2,
    sunCore: period === 0 ? "#f7f1d8" : "#fff8e8",
    style: {
      "--h": String(hue),
      "--h2": String(hue2),
      "--sky-top": skyTop,
      "--sky-bottom": skyBottom,
      "--accent": accent,
      "--accent-2": `hsl(${hue2}, 58%, 68%)`,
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

function starsMarkup(scene, id, mini) {
  const night = Number(scene.periodIndex) === 0;
  let count = mini ? (night ? 12 : 7) : (night ? 48 : Number(scene.periodIndex) === 3 ? 34 : 24);
  if (!mini && isCompact()) count = Math.round(count * 0.72);
  const random = seededRandom(scene.artSeed || scene.id * 7919);
  let markup = '<g class="poster-stars">';
  const points = [];
  for (let i = 0; i < count; i++) {
    const x = 8 + random() * 384;
    const y = 10 + random() * 300;
    const r = 0.5 + random() * 1.35;
    const opacity = (0.22 + random() * 0.7).toFixed(2);
    const twinkle = i < (mini ? 0 : 7);
    points.push([x, y]);
    markup += `<circle class="poster-star${twinkle ? " poster-star--twinkle" : ""}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" opacity="${opacity}" style="animation-delay:${(random() * 4).toFixed(1)}s"/>`;
  }
  markup += "</g>";
  if (!mini && points.length > 12) {
    markup += '<g class="poster-constellation">';
    for (let i = 0; i < 3; i++) {
      const a = points[Math.floor(random() * points.length)];
      const b = points[Math.floor(random() * points.length)];
      markup += `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}"/>`;
    }
    markup += "</g>";
  }
  return markup;
}

function sunMarkup(scene, c, mini) {
  const period = Number(scene.periodIndex) || 0;
  const spot = period === 1
    ? { x: 104, y: 300, r: mini ? 26 : 38 }
    : period === 3
      ? { x: 300, y: 252, r: mini ? 28 : 42 }
      : period === 2
        ? { x: 306, y: 118, r: mini ? 26 : 40 }
        : { x: 292, y: 132, r: mini ? 22 : 34 };
  return `
    <circle cx="${spot.x}" cy="${spot.y}" r="${spot.r * 3.2}" fill="url(#${c.id}-glow)" opacity="0.55"/>
    <circle cx="${spot.x}" cy="${spot.y}" r="${spot.r * 1.8}" fill="url(#${c.id}-glow)" opacity="0.35"/>
    <circle class="poster-sun" cx="${spot.x}" cy="${spot.y}" r="${spot.r}" fill="url(#${c.id}-sun)"/>
    <circle cx="${spot.x}" cy="${spot.y}" r="${spot.r + 1}" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="1"/>
    <ellipse cx="${spot.x - spot.r * 0.22}" cy="${spot.y - spot.r * 0.24}" rx="${spot.r * 0.28}" ry="${spot.r * 0.18}" fill="rgba(120,86,42,0.12)"/>
  `;
}

function mountainMarkup(scene, c) {
  const random = seededRandom((scene.artSeed || 1) * 31 + 7);
  const variant = Math.floor(random() * 3);
  const ridge = variant === 0
    ? "M0 356 L58 282 L92 306 L142 236 L194 302 L248 248 L300 312 L352 258 L400 326 V500 H0 Z"
    : variant === 1
      ? "M0 348 C34 300 58 322 88 276 C118 230 150 296 184 268 C220 238 248 206 284 250 C318 290 346 274 400 320 V500 H0 Z"
      : "M0 342 L48 342 L74 292 L112 352 L158 236 L204 330 L252 272 L310 344 L354 292 L400 326 V500 H0 Z";
  return `
    <path d="${ridge}" fill="url(#${c.id}-land-a)" opacity="0.95"/>
    <path d="M0 390 C56 350 106 386 162 362 C220 338 262 382 320 360 C354 348 378 356 400 342 V500 H0 Z" fill="url(#${c.id}-land-b)"/>
    <path d="M0 390 C56 350 106 386 162 362 C220 338 262 382 320 360 C354 348 378 356 400 342" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="1.2"/>
    <path d="M0 438 C72 414 128 446 196 424 C270 400 326 436 400 414 V500 H0 Z" fill="${c.land2}" opacity="0.9"/>
  `;
}

function posterSvg(scene, mini) {
  const c = palette(scene);
  const id = "sc" + (++posterSeq);
  c.id = id; // only used while composing markup
  const period = Number(scene.periodIndex) || 0;
  const season = scene.season || "spring";
  const term = scene.termChar || scene.term || "签";
  const poem = Array.isArray(scene.poem) ? scene.poem : [scene.poem || "", ""];
  const aurora = period === 1
    ? '<ellipse cx="92" cy="210" rx="160" ry="58" fill="url(#' + id + '-aurora)" opacity="0.45" transform="rotate(-16 92 210)"/>'
    : '<ellipse cx="286" cy="188" rx="190" ry="54" fill="url(#' + id + '-aurora)" opacity="0.38" transform="rotate(14 286 188)"/>';
  return `<svg class="scene__poster-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(scene.name)}，第 ${scene.id} 种签到画面">
    ${mini ? `<style>
      .poster-star{fill:#fff}
      .poster-constellation line{stroke:rgba(255,255,255,.14);stroke-width:.7}
      .poster-sun{transform-box:fill-box;transform-origin:center}
      .poster-term{font-family:"KaiTi","STKaiti","Songti SC","Noto Serif SC","SimSun",serif;font-weight:400;letter-spacing:.04em}
    </style>` : ""}
    <defs>
      <linearGradient id="${id}-sky" x1="0" y1="0" x2="0.8" y2="1">
        <stop offset="0" stop-color="${c.skyTop}"/>
        <stop offset="0.58" stop-color="${c.skyBottom}"/>
        <stop offset="1" stop-color="${c.land2}"/>
      </linearGradient>
      <radialGradient id="${id}-glow" cx="50%" cy="50%" r="50%">
        <stop offset="0" stop-color="${c.glow}" stop-opacity="0.9"/>
        <stop offset="0.45" stop-color="${c.glow}" stop-opacity="0.28"/>
        <stop offset="1" stop-color="${c.glow}" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="${id}-aurora" cx="50%" cy="50%" r="50%">
        <stop offset="0" stop-color="${c.accent}" stop-opacity="0.5"/>
        <stop offset="1" stop-color="${c.accent}" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="${id}-sun" cx="38%" cy="32%" r="72%">
        <stop offset="0" stop-color="#fffaf0"/>
        <stop offset="0.55" stop-color="${c.glow}"/>
        <stop offset="1" stop-color="#d8b36c"/>
      </radialGradient>
      <radialGradient id="${id}-vignette" cx="50%" cy="42%" r="72%">
        <stop offset="0" stop-color="#05090d" stop-opacity="0"/>
        <stop offset="0.7" stop-color="#05090d" stop-opacity="0.04"/>
        <stop offset="1" stop-color="#05090d" stop-opacity="0.48"/>
      </radialGradient>
      <linearGradient id="${id}-land-a" x1="0" y1="0" x2="0.4" y2="1">
        <stop offset="0" stop-color="${c.land1}"/>
        <stop offset="1" stop-color="${c.land2}"/>
      </linearGradient>
      <linearGradient id="${id}-land-b" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${c.land1}" stop-opacity="0.94"/>
        <stop offset="1" stop-color="${c.land2}"/>
      </linearGradient>
    </defs>
    <rect width="400" height="500" fill="url(#${id}-sky)"/>
    ${aurora}
    ${starsMarkup(scene, id, mini)}
    ${sunMarkup(scene, c, mini)}
    ${mountainMarkup(scene, c)}
    <rect width="400" height="500" fill="url(#${id}-vignette)"/>
    <text class="poster-term" x="200" y="292" text-anchor="middle" font-size="${mini ? 120 : 146}" fill="rgba(255,255,255,0.075)" transform="rotate(-7 200 292)">${esc(term)}</text>
    ${mini ? "" : `<g class="poster-seal" transform="translate(42 454)" opacity="0.7">
      <circle r="22" fill="none" stroke="${c.accent}" stroke-width="1"/>
      <circle r="17" fill="none" stroke="${c.accent}" stroke-width="0.6" opacity="0.65"/>
      <text x="0" y="5" text-anchor="middle" font-size="13" fill="${c.accent}" font-family="'Bodoni 72','Didot',serif">408</text>
    </g>`}
  </svg>`;
}

function particles(scene) {
  const season = scene.season || "spring";
  const type = season === "spring" ? "petal" : season === "summer" ? "firefly" : season === "autumn" ? "leaf" : "snow";
  const count = isCompact() ? 5 : 9;
  const random = seededRandom((scene.artSeed || 3) + 911);
  const root = h("div", { class: "scene__particles", "aria-hidden": "true" });
  for (let i = 0; i < count; i++) {
    root.appendChild(h("span", {
      class: "particle particle--" + type,
      style: {
        "--x": (5 + random() * 90).toFixed(1) + "%",
        "--y": (12 + random() * 62).toFixed(1) + "%",
        "--s": (2.5 + random() * 4.5).toFixed(1) + "px",
        "--dur": (9 + random() * 11).toFixed(1) + "s",
        "--delay": (-random() * 16).toFixed(1) + "s",
        "--drift": (-20 + random() * 44).toFixed(0) + "px",
      },
    }));
  }
  return root;
}

function sceneClass(scene, options) {
  return [
    "scene",
    "scene--" + (PERIOD_CLASS[Number(scene.periodIndex) || 0] || "night"),
    "scene--" + (scene.season || "spring"),
    options.full ? "scene--full" : "",
    options.floating ? "scene--floating" : "",
    options.mini ? "scene--mini" : "",
    options.locked ? "scene--locked" : "",
  ].filter(Boolean).join(" ");
}

function topline(scene) {
  return h("div", { class: "scene__topline" },
    h("span", { class: "scene__code", text: scene.code || ("S" + String(scene.id).padStart(3, "0")) }),
    h("span", { class: "scene__season", text: (scene.term || "") + " · " + (scene.period || "") })
  );
}

function meta(scene) {
  const poem = Array.isArray(scene.poem) ? scene.poem : [scene.poem || "", ""];
  return h("div", { class: "scene__meta" },
    h("div", { class: "scene__meta-kicker", text: "节气 · " + scene.term }),
    h("h3", { class: "scene__meta-name", text: scene.name }),
    h("p", { class: "scene__meta-poem", text: poem[0] || "" }),
    h("p", { class: "scene__meta-line", text: scene.periodLine || poem[1] || "" }),
    h("div", { class: "scene__meta-tags" },
      h("span", { text: scene.shichen || "" }),
      h("span", { text: scene.periodHours || "" }),
      h("span", { text: "第 " + String(scene.id).padStart(2, "0") + " / 96 签" })
    )
  );
}

export function createScene(scene, options = {}) {
  const mini = Boolean(options.mini);
  const colors = palette(scene);
  const root = h("div", {
    class: sceneClass(scene, options),
    style: colors.style,
    "aria-label": scene.name + "，第 " + scene.id + " 种签到画面",
  });
  root.appendChild(h("div", { class: "scene__poster", html: posterSvg(scene, mini) }));
  root.appendChild(topline(scene));
  if (mini) {
    root.appendChild(h("div", { class: "scene__mini-label" },
      h("b", { text: scene.term || "" }),
      h("span", { text: scene.period || "" })
    ));
  } else {
    root.appendChild(particles(scene));
    root.appendChild(meta(scene));
    root.appendChild(h("div", { class: "scene__shine", "aria-hidden": "true" }));
    if (typeof IntersectionObserver === "function") {
      ensureSceneObserver().observe(root);
    }
  }
  if (options.locked) {
    root.appendChild(h("div", { class: "scene__lock" }, icon("lock"), h("span", { text: "未解锁" })));
  }
  return root;
}

export function createMiniSceneHTML(scene, options = {}) {
  const colors = palette(scene);
  const style = Object.keys(colors.style).map((key) => key + ":" + esc(colors.style[key])).join(";");
  const cls = [
    "scene", "scene--mini", "scene--" + (PERIOD_CLASS[Number(scene.periodIndex) || 0] || "night"),
    "scene--" + (scene.season || "spring"), options.locked ? "scene--locked" : "",
  ].filter(Boolean).join(" ");
  const code = scene.code || ("S" + String(scene.id).padStart(3, "0"));
  // 图鉴缩略图优先使用构建时预渲染的 WebP：浏览器直接走图像解码，
  // 滚动时不再创建几十个 SVG 节点，也不再拼接 6KB 的 data-URI。
  const imageSrc = options.thumbUrl
    ? esc(options.thumbUrl)
    : "data:image/svg+xml;charset=utf-8," + encodeURIComponent(posterSvg(scene, true));
  return '<div class="' + cls + '" style="' + style + '" aria-label="' + esc(scene.name) + '，第 ' + scene.id + ' 种签到画面">'
    + '<img class="scene__mini-img" src="' + imageSrc + '" alt="" draggable="false" decoding="async" loading="lazy">'
    + '<div class="scene__topline"><span class="scene__code">' + esc(code) + '</span>'
    + '<span class="scene__season">' + esc((SEASON_EN[scene.season] || "SEASON") + " · " + (SEASON_CN[scene.season] || "")) + '</span></div>'
    + '<div class="scene__mini-label"><b>' + esc(scene.term || "") + '</b><span>' + esc(scene.period || "") + '</span></div>'
    + (options.locked ? '<div class="scene__lock"><span>未解锁</span></div>' : '')
    + '</div>';
}

export function seasonLabel(season) {
  return SEASON_CN[season] || "";
}
