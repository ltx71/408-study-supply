/**
 * 408 补给站 · 通用 UI 工具
 * 版权声明：本项目全部代码、文案、题目与视觉设计版权归 罗天祥 所有。
 */

// ---------------------------------------------------------------------------
// DOM
// ---------------------------------------------------------------------------
export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  if (props) {
    for (const [key, value] of Object.entries(props)) {
      if (value === null || value === undefined || value === false) continue;
      if (key === "class") el.className = value;
      else if (key === "text") el.textContent = value;
      else if (key === "html") el.innerHTML = value;
      else if (key === "style" && typeof value === "object") {
        for (const [prop, val] of Object.entries(value)) {
          if (val !== null && val !== undefined) el.style.setProperty(prop, String(val));
        }
      } else if (key === "dataset" && typeof value === "object") {
        Object.assign(el.dataset, value);
      } else if (key.startsWith("on") && typeof value === "function") {
        el.addEventListener(key.slice(2).toLowerCase(), value);
      } else if (key === "href" && tag.toLowerCase() === "use") {
        el.setAttribute("href", value);
      } else if (value === true) {
        el.setAttribute(key, "");
      } else {
        el.setAttribute(key, String(value));
      }
    }
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    if (Array.isArray(child)) append(el, child);
    else if (child instanceof Node) el.appendChild(child);
    else el.appendChild(document.createTextNode(String(child)));
  }
}

export function icon(name, className = "icon") {
  // 必须用 SVG 命名空间创建，否则动态插入的 <svg><use> 不会渲染。
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", className);
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", "#i-" + name);
  svg.appendChild(use);
  return svg;
}

export function clear(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
  return el;
}

export function mount(el, ...nodes) {
  clear(el);
  append(el, nodes);
  return el;
}

// ---------------------------------------------------------------------------
// 文本 / 数值
// ---------------------------------------------------------------------------
export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function formatPercent(value, digits = 1) {
  const n = Number(value) || 0;
  return (Math.round(n * Math.pow(10, digits)) / Math.pow(10, digits)).toFixed(digits) + "%";
}

export function formatSeconds(value) {
  const s = Math.max(0, Math.round(Number(value) || 0));
  if (s < 60) return s + "s";
  const m = Math.floor(s / 60);
  return m + "m " + (s % 60) + "s";
}

export function formatNumber(value) {
  return (Number(value) || 0).toLocaleString("zh-CN");
}

export function letter(index) {
  return ["A", "B", "C", "D"][index] || "?";
}

export function truncate(text, max = 70) {
  const s = String(text || "");
  return s.length > max ? s.slice(0, max) + "…" : s;
}

export function dateCn(text) {
  if (!text) return "";
  const parts = String(text).split("-");
  if (parts.length !== 3) return text;
  return `${Number(parts[1])}月${Number(parts[2])}日`;
}

export function timeAgo(text) {
  if (!text) return "刚刚";
  const time = new Date(String(text).replace(" ", "T"));
  if (Number.isNaN(time.getTime())) return text;
  const diff = Date.now() - time.getTime();
  if (diff < 60 * 1000) return "刚刚";
  if (diff < 60 * 60 * 1000) return Math.floor(diff / 60000) + " 分钟前";
  if (diff < 24 * 60 * 60 * 1000) return Math.floor(diff / 3600000) + " 小时前";
  if (diff < 7 * 24 * 60 * 60 * 1000) return Math.floor(diff / 86400000) + " 天前";
  return String(text).slice(0, 10);
}

export function randomId(prefix = "id") {
  return prefix + "-" + Math.random().toString(36).slice(2, 9);
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function debounce(fn, wait = 400) {
  let timer = null;
  return function debounced(...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), wait);
  };
}

export function seededRandom(seed) {
  let a = (Number(seed) || 1) >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// 本地存储 / 音效
// ---------------------------------------------------------------------------
function readLocal(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : value;
  } catch (e) {
    return fallback;
  }
}

function writeLocal(key, value) {
  try {
    localStorage.setItem(key, String(value));
  } catch (e) {
    /* 忽略隐私模式下的存储异常 */
  }
}

export const storage = {
  get: readLocal,
  set: writeLocal,
};

let audioContext = null;
let soundOn = readLocal("dsh408.sound", "1") !== "0";

function ensureAudio() {
  if (!audioContext) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioContext = new Ctx();
  }
  if (audioContext.state === "suspended") audioContext.resume();
  return audioContext;
}

export function isSoundOn() {
  return soundOn;
}

export function setSoundOn(value) {
  soundOn = Boolean(value);
  writeLocal("dsh408.sound", soundOn ? "1" : "0");
  document.dispatchEvent(new CustomEvent("dsh408:sound", { detail: { on: soundOn } }));
  if (soundOn) playTone("click");
  return soundOn;
}

export function toggleSound() {
  return setSoundOn(!soundOn);
}

function tone(freq, start, duration, type = "sine", volume = 0.055) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(Math.min(5200, freq * 5.5), ctx.currentTime + start);
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
  osc.detune.setValueAtTime((Math.random() - 0.5) * 4, ctx.currentTime + start);
  gain.gain.setValueAtTime(0.0001, ctx.currentTime + start);
  gain.gain.exponentialRampToValueAtTime(volume, ctx.currentTime + start + 0.009);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + duration);
  osc.connect(filter).connect(gain).connect(ctx.destination);
  osc.start(ctx.currentTime + start);
  osc.stop(ctx.currentTime + start + duration + 0.04);
}

export function playTone(kind) {
  if (!soundOn) return;
  try {
    if (kind === "correct") {
      // C5–E5–G5，带一点高音闪光，不刺耳
      tone(523.25, 0, 0.16, "sine", 0.045);
      tone(659.25, 0.07, 0.2, "sine", 0.04);
      tone(783.99, 0.14, 0.32, "sine", 0.038);
      tone(1567.98, 0.16, 0.16, "sine", 0.008);
    } else if (kind === "wrong") {
      tone(220, 0, 0.2, "triangle", 0.04);
      tone(164.81, 0.08, 0.34, "triangle", 0.036);
      tone(110, 0.18, 0.3, "sine", 0.025);
    } else if (kind === "sign") {
      [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.075, 0.32, "sine", 0.035));
    } else if (kind === "level") {
      [523.25, 659.25, 880, 1174.66].forEach((f, i) => tone(f, i * 0.065, 0.28, "sine", 0.03));
    } else if (kind === "click") {
      tone(880, 0, 0.035, "sine", 0.012);
      tone(1320, 0.012, 0.045, "sine", 0.006);
    } else if (kind === "page") {
      tone(329.63, 0, 0.08, "sine", 0.022);
      tone(493.88, 0.025, 0.1, "sine", 0.014);
    } else if (kind === "like") {
      tone(740, 0, 0.12, "sine", 0.03);
      tone(987.77, 0.07, 0.2, "sine", 0.022);
    } else if (kind === "send") {
      tone(440, 0, 0.1, "sine", 0.025);
      tone(659.25, 0.05, 0.18, "sine", 0.018);
    } else if (kind === "warn") {
      tone(246.94, 0, 0.16, "triangle", 0.03);
      tone(196, 0.12, 0.2, "triangle", 0.025);
    }
  } catch (e) {
    /* 浏览器不支持音频时静默降级 */
  }
}

// ---------------------------------------------------------------------------
// Toast
// ---------------------------------------------------------------------------
export function toast(message, type = "info", duration = 2800) {
  const root = document.getElementById("toastRoot");
  if (!root) return;
  const node = h("div", { class: "toast toast--" + type, role: "status" },
    icon(type === "success" ? "check" : type === "error" ? "info" : "spark"),
    h("span", { text: message })
  );
  root.appendChild(node);
  setTimeout(() => {
    node.classList.add("toast--leaving");
    setTimeout(() => node.remove(), 260);
  }, duration);
}

// ---------------------------------------------------------------------------
// Modal
// ---------------------------------------------------------------------------
let openModalCount = 0;

export function modal(options = {}) {
  const root = document.getElementById("modalRoot");
  if (!root) return { close() {} };
  const previousFocus = document.activeElement;
  const close = () => {
    overlay.classList.add("toast--leaving");
    setTimeout(() => {
      overlay.remove();
      openModalCount = Math.max(0, openModalCount - 1);
      if (openModalCount === 0) document.body.style.overflow = "";
      if (previousFocus && previousFocus.focus) previousFocus.focus();
      if (typeof options.onClose === "function") options.onClose();
    }, 180);
  };

  const content = options.content instanceof Node
    ? options.content
    : h("div", { class: "about-copy", text: String(options.content || "") });

  const actions = (options.actions || []).map((action) =>
    h("button", {
      class: "btn " + (action.class || "btn--ghost"),
      type: "button",
      onClick: () => {
        if (action.onClick) action.onClick();
        if (action.close !== false) close();
      },
    }, action.icon ? icon(action.icon) : null, h("span", { text: action.label }))
  );

  const overlay = h("div", { class: "modal-overlay", role: "presentation" },
    h("div", {
      class: "modal-card" + (options.wide ? " modal-card--wide" : ""),
      role: "dialog",
      "aria-modal": "true",
      "aria-label": options.title || "弹窗",
    },
      h("button", { class: "modal-close", type: "button", "aria-label": "关闭", onClick: close }, icon("close")),
      options.title ? h("div", { class: "modal-head" },
        h("div", null,
          h("h3", { text: options.title }),
          options.subtitle ? h("p", { text: options.subtitle }) : null
        )
      ) : null,
      content,
      actions.length ? h("div", { class: "modal-actions" }, actions) : null
    )
  );

  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) close();
  });
  const onKey = (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      document.removeEventListener("keydown", onKey);
    }
  };
  document.addEventListener("keydown", onKey);
  root.appendChild(overlay);
  openModalCount++;
  document.body.style.overflow = "hidden";

  setTimeout(() => {
    const focusable = overlay.querySelector("button, [href], input, textarea, select");
    if (focusable) focusable.focus();
  }, 60);

  return {
    close,
    el: overlay,
    card: overlay.querySelector(".modal-card"),
  };
}

export function confirmDialog(options = {}) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    const dialog = modal({
      title: options.title || "确认一下",
      content: h("p", { class: "about-copy", text: options.message || "" }),
      actions: [
        {
          label: options.cancelText || "再想想",
          class: "btn--ghost",
          onClick: () => finish(false),
        },
        {
          label: options.confirmText || "确定",
          class: options.danger ? "btn--coral" : "btn--primary",
          onClick: () => finish(true),
        },
      ],
      onClose: () => finish(false),
    });
    void dialog;
  });
}

// ---------------------------------------------------------------------------
// 彩带
// ---------------------------------------------------------------------------
let confettiRunning = false;

export function clearConfetti() {
  confettiRunning = false;
  const canvas = document.getElementById("confettiCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
}

export function confetti(count = 90, options = {}) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const canvas = document.getElementById("confettiCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const colors = options.colors || ["#ff6b6b", "#ffc93c", "#4d96ff", "#14b8a6", "#8b5cf6", "#ff9ec7"];
  const originX = options.x !== undefined ? options.x : width / 2;
  const originY = options.y !== undefined ? options.y : height * 0.38;
  const pieces = Array.from({ length: count }, () => {
    const angle = Math.random() * Math.PI * 2;
    const speed = 4 + Math.random() * 10;
    return {
      x: originX,
      y: originY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 4,
      size: 4 + Math.random() * 8,
      color: colors[Math.floor(Math.random() * colors.length)],
      rotation: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.3,
      shape: Math.random() > 0.55 ? "rect" : "circle",
      life: 1,
    };
  });

  if (confettiRunning) return;
  confettiRunning = true;
  let frames = 0;
  const maxFrames = 110;

  function frame() {
    if (!confettiRunning) {
      ctx.clearRect(0, 0, width, height);
      return;
    }
    ctx.clearRect(0, 0, width, height);
    frames++;
    for (const p of pieces) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.24;
      p.vx *= 0.992;
      p.rotation += p.spin;
      p.life = Math.max(0, 1 - frames / maxFrames);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      if (p.shape === "rect") {
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size / 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    if (frames < maxFrames) requestAnimationFrame(frame);
    else {
      ctx.clearRect(0, 0, width, height);
      confettiRunning = false;
    }
  }
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------------------
// 杂项
// ---------------------------------------------------------------------------
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    try {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      textarea.remove();
      return true;
    } catch (err) {
      return false;
    }
  }
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function scrollTop() {
  // 路由切换要立刻回到顶部；平滑滚动在长页面上会让人误以为“点半天没反应”。
  window.scrollTo(0, 0);
}

export function animateNumber(el, to, duration = 900, formatter) {
  const from = 0;
  const start = performance.now();
  function step(now) {
    const progress = clamp((now - start) / duration, 0, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const value = Math.round(from + (to - from) * eased);
    el.textContent = formatter ? formatter(value) : String(value);
    if (progress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

export function emptyState(title, description, actionLabel, onAction, emoji = "🦫") {
  return h("div", { class: "empty-state" },
    h("div", { class: "empty-state__icon", text: emoji }),
    h("h3", { text: title }),
    h("p", { text: description }),
    actionLabel ? h("button", { class: "btn btn--primary", type: "button", onClick: onAction },
      icon("arrow-right"), h("span", { text: actionLabel })) : null
  );
}

export function skeletonCards(count = 3, height = 180) {
  return h("div", { class: "topic-grid" },
    Array.from({ length: count }, () =>
      h("div", { class: "skeleton", style: { height: height + "px" } })
    )
  );
}
