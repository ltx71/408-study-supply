/**
 * 408 上岸岛 · 应用壳与路由
 * 版权声明：本项目全部代码、文案、题目与视觉设计版权归 罗天祥 所有。
 */

import api from "./api.js";
import { mountMusicWidget } from "./music.js?v=20261216a";
import {
  h, mount, icon, modal, toast, isSoundOn, toggleSound, playTone, scrollTop, copyText, clearConfetti,
} from "./ui.js?v=20261216a";

// 每个页面按需加载：首屏只需要签到页，答题/段位/错题本的代码等点进去再下载。
// 公网隧道下少几个请求，进入速度会明显不同。
if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) {
  document.body.classList.add("is-touch");
  const cores = navigator.hardwareConcurrency || 8;
  const memory = navigator.deviceMemory || 8;
  if (cores <= 4 || memory <= 3) document.body.classList.add("fx-lite");
}

const V = "?v=18a";
const ROUTES = {
  signin: { title: "今日签", load: () => import("./pages/signin.js" + V) },
  study: { title: "考点图谱", load: () => import("./pages/study.js" + V) },
  quiz: { title: "答题", load: () => import("./pages/quiz.js" + V) },
  wrong: { title: "错题档案", load: () => import("./pages/wrong.js" + V) },
  profile: { title: "学力报告", load: () => import("./pages/profile.js" + V) },
  hub: { title: "答案群岛", load: () => import("./pages/hub.js" + V) },
  space: { title: "空间", load: () => import("./pages/space.js" + V) },
  admin: { title: "审核台", load: () => import("./pages/admin.js" + V) },
  principles: { title: "原理实验室", load: () => import("./pages/principles.js" + V) },
};

const appState = {
  authed: false,
  user: null,
  status: null,
  meta: null,
  profile: null,
  profileAt: 0,
  statusAt: 0,
  metaStale: false,
  scenes: null,
  guard: null,
  currentPage: null,
  currentHash: "",
  rendering: false,
};

const ctx = {
  api,
  state: appState,
  navigate,
  refreshGlobal,
  refreshStatus,
  refreshProfile,
  setGuard,
  logout,
};

let lastHash = "#/hub";

// ---------------------------------------------------------------------------
// 进入空间（昵称 + 访问码）
// ---------------------------------------------------------------------------
function isAuthError(error) {
  return Boolean(error && (error.status === 401
    || /请先输入昵称和访问码/.test(String(error.message || ""))));
}

function isWeChat() {
  return /MicroMessenger/i.test(navigator.userAgent || "");
}

function setLocked(locked) {
  document.body.classList.toggle("is-locked", locked);
  const themeButton = document.getElementById("tideDock");
  if (themeButton) {
    if (locked) document.body.prepend(themeButton);
    else document.querySelector(".top-actions").prepend(themeButton);
  }
}

function updateUserChip() {
  const user = appState.user || {};
  const name = String(user.nickname || "408 考生");
  const avatar = document.getElementById("userAvatar");
  const nameEl = document.getElementById("userName");
  const meta = document.getElementById("userMeta");
  const chip = document.getElementById("userChip");
  if (avatar) avatar.textContent = name.slice(0, 1);
  if (nameEl) nameEl.textContent = name;
  if (meta) meta.textContent = "答案群岛旅人";
  if (chip) chip.title = name + " 的学习档案";
}

function showLoginError(message) {
  const line = document.getElementById("loginError");
  if (!line) return;
  line.textContent = message;
  line.hidden = false;
}

function loginCard() {
  const nickname = h("input", {
    class: "input", id: "loginNickname", type: "text", maxlength: 16,
    autocomplete: "username", placeholder: "2-16 位中文 / 字母 / 数字",
  });
  const code = h("input", {
    class: "input", id: "loginCode", type: "text", maxlength: 32,
    autocomplete: "off", placeholder: "服务窗口里显示的访问码",
  });
  const errorLine = h("p", { class: "login-error", id: "loginError", hidden: true });
  const submit = h("button", { class: "btn btn--primary btn--lg btn--block", type: "submit" },
    icon("lock"), h("span", { text: "登岛" }));

  const form = h("form", {
    class: "login-form",
    onSubmit: async (event) => {
      event.preventDefault();
      errorLine.hidden = true;
      const nick = nickname.value.trim();
      const value = code.value.trim();
      if (!nick) { showLoginError("先给自己起个昵称吧。"); nickname.focus(); return; }
      if (!value) { showLoginError("还要输入访问码。"); code.focus(); return; }
      submit.disabled = true;
      submit.querySelector("span").textContent = "正在核对访问码…";
      try {
        const data = await api.authEnter(nick, value);
        appState.authed = true;
        appState.user = (data && data.user) || { nickname: nick };
        if (data && data.status) {
          appState.status = data.status;
          appState.statusAt = Date.now();
        }
        await enterSpace();
      } catch (error) {
        showLoginError(error.message || "进入失败，请重试。");
        submit.disabled = false;
        submit.querySelector("span").textContent = "登岛";
      }
    },
  },
    errorLine,
    h("div", { class: "field" }, h("label", { for: "loginNickname", text: "昵称" }), nickname),
    h("div", { class: "field" }, h("label", { for: "loginCode", text: "访问码" }), code),
    submit
  );

  return h("div", { class: "card login-card" },
    h("div", { class: "login-brand" },
      h("span", { class: "avatar", text: "∞" }),
      h("div", null,
        h("h1", { class: "login-title", text: "今晚，去哪座岛？" }),
        h("p", { class: "login-sub", text: "用昵称 + 访问码登岛。同一张船票，会回到同一份档案。" })
      )
    ),
    form,
    isWeChat() ? h("p", { class: "login-wx", text: "你正在微信里打开：微信内置浏览器可能拦截登录或图片下载。请点右上角「…」→「在浏览器打开」，体验会正常很多。" }) : null,
    h("p", { class: "login-hint", text: "访问码是船票：向站长要一张；本地启动窗口或 data/access-code.txt 也能查到。" }),
    h("p", { class: "login-foot", text: "答案群岛 · 档案存在这台服务器；不同昵称各自独立。© 2026 罗天祥 版权所有" }),
    h("p", { class: "login-build", text: "v1.8 · BUILD 2.3.0 · 2026-12-21 · Answer Isles" })
  );
}

async function showLogin(message) {
  document.body.classList.remove("is-authed", "is-hub", "is-space", "is-principles");
  appState.authed = false;
  appState.user = null;
  appState.status = null;
  appState.statusAt = 0;
  appState.profile = null;
  appState.profileAt = 0;
  appState.meta = null;
  appState.metaStale = false;
  appState.scenes = null;
  appState.currentPage = null;
  setLocked(true);
  updateUserChip();
  const view = document.getElementById("view");
  if (!view) return;
  mount(view, loginCard());
  if (message) showLoginError(message);
  const first = document.getElementById("loginNickname");
  if (first) first.focus();
}

async function enterSpace() {
  setLocked(false);
  document.body.classList.add("is-authed");
  document.dispatchEvent(new CustomEvent("dsh408:authed"));
  updateUserChip();
  if (!location.hash) history.replaceState(null, "", "#/hub");
  lastHash = location.hash || "#/hub";
  if (appState.status) {
    // auth/status 或 auth/enter 已经把签到状态带回来了，直接渲染，profile 后台补。
    refreshProfile();
  } else {
    await refreshGlobal();
  }
  await renderRoute();
  const view = document.getElementById("view");
  if (view) {
    view.setAttribute("tabindex", "-1");
    view.focus({ preventScroll: true });
  }
}

async function logout() {
  try {
    await api.authLeave();
  } catch (error) {
    console.warn("退出空间失败：", error.message);
  }
  await showLogin("已退出。换一个昵称 + 访问码，就能进入自己的学习档案。");
  toast("已退出 408 空间");
}


// ---------------------------------------------------------------------------
// 路由
// ---------------------------------------------------------------------------
function parseHash() {
  const raw = location.hash || "#/hub";
  const text = raw.startsWith("#") ? raw.slice(1) : raw;
  const [pathPart, queryPart] = text.split("?");
  const segments = pathPart.split("/").filter(Boolean);
  const name = ROUTES[segments[0]] ? segments[0] : "signin";
  const query = {};
  if (queryPart) {
    new URLSearchParams(queryPart).forEach((value, key) => {
      query[key] = value;
    });
  }
  return { name, query, hash: raw };
}

function navigate(hash) {
  if (!hash.startsWith("#/")) hash = "#/" + hash.replace(/^#?\/?/, "");
  if (location.hash === hash) {
    renderRoute();
    return;
  }
  location.hash = hash;
}

function setGuard(fn) {
  appState.guard = fn;
}

async function handleHashChange() {
  if (!appState.authed) return;
  const nextHash = location.hash || "#/hub";
  if (nextHash === lastHash) return;
  if (appState.guard) {
    const canLeave = await appState.guard();
    if (!canLeave) {
      history.replaceState(null, "", lastHash);
      return;
    }
    appState.guard = null;
  }
  lastHash = nextHash;
  renderRoute();
}

window.addEventListener("hashchange", handleHashChange);

// ---------------------------------------------------------------------------
// 壳
// ---------------------------------------------------------------------------
function updateNav(name) {
  document.querySelectorAll("[data-nav]").forEach((link) => {
    link.classList.toggle("active", link.dataset.nav === name);
  });
  syncDesktopNav(name);
}

function syncDesktopNav(name) {
  const nav = document.querySelector(".mainnav");
  const liquid = nav && nav.querySelector(".nav-liquid");
  if (!nav || !liquid) return;
  const active = nav.querySelector(".mainnav-link.active");
  if (!active || name === "hub" || name === "space" || name === "admin") {
    liquid.style.opacity = "0";
    liquid.style.width = "0px";
    return;
  }
  liquid.style.opacity = "1";
  nav.style.setProperty("--nav-x", active.offsetLeft + "px");
  nav.style.setProperty("--nav-w", active.offsetWidth + "px");
}

function updateTopbar() {
  const status = appState.status;
  const profile = appState.profile;
  const streakEl = document.getElementById("topStreak");
  if (streakEl && status) streakEl.textContent = String(status.streak || 0);
  const dot = document.getElementById("wrongDot");
  if (dot) {
    const unmastered = profile && profile.wrong ? profile.wrong.unmastered : 0;
    dot.hidden = !(unmastered > 0);
    dot.title = unmastered > 0 ? unmastered + " 道错题等待复盘" : "错题本已清空";
  }
}

function updateSoundButton() {
  const button = document.getElementById("soundToggle");
  if (!button) return;
  button.classList.toggle("sound-muted", !isSoundOn());
  button.setAttribute("aria-pressed", String(isSoundOn()));
  button.title = isSoundOn() ? "关闭音效" : "开启音效";
}

async function refreshStatus() {
  try {
    appState.status = await api.signStatus();
    appState.statusAt = Date.now();
    updateTopbar();
    return appState.status;
  } catch (error) {
    console.warn("刷新签到状态失败：", error.message);
    return null;
  }
}

async function refreshProfile() {
  try {
    appState.profile = await api.profile();
    appState.profileAt = Date.now();
    updateTopbar();
    return appState.profile;
  } catch (error) {
    console.warn("刷新段位失败：", error.message);
    return null;
  }
}

async function refreshGlobal() {
  // meta 有 37KB，只有考点/错题/答题页才用得到，不再占用进入空间的关键路径。
  // profile 只影响顶栏错题红点，放到后台更新，不让它拖慢签到页首屏。
  const profileTask = api.profile().then((value) => {
    if (!appState.authed) return null;
    appState.profile = value;
    appState.profileAt = Date.now();
    updateTopbar();
    return value;
  }).catch((error) => {
    console.warn("刷新段位失败：", error.message);
    return null;
  });
  try {
    appState.status = await api.signStatus();
    appState.statusAt = Date.now();
  } catch (error) {
    console.warn("刷新签到状态失败：", error.message);
  }
  updateTopbar();
  void profileTask;
}

// ---------------------------------------------------------------------------
// 页面渲染
// ---------------------------------------------------------------------------
async function renderRoute() {
  if (!appState.authed) return;
  if (appState.rendering) { appState.pendingRoute=true; return; }
  appState.rendering = true;
  const route = parseHash();
  lastHash = route.hash || "#/hub";
  const view = document.getElementById("view");
  if (!view) {
    appState.rendering = false;
    return;
  }
  document.body.classList.toggle("is-hub", route.name === "hub");
  document.body.classList.toggle("is-space", route.name === "space");
  document.body.classList.toggle("is-principles", route.name === "principles");
  updateNav(route.name);
  document.title = routeTitle(route.name) + " · 答案群岛";

  if (appState.currentPage && typeof appState.currentPage.destroy === "function") {
    try {
      appState.currentPage.destroy();
    } catch (error) {
      console.warn("页面清理失败：", error);
    }
  }
  appState.currentPage = null;
  appState.guard = null;
  clearConfetti();

  mount(view, h("div", { class: "boot-screen" },
    h("div", { class: "boot-orbit" }, h("span", { text: "408" })),
    h("p", { text: "正在给脑细胞加油…" })
  ));

  try {
    const module = await ROUTES[route.name].load();
    const page = await module.render(view, {
      ...ctx,
      route,
    });
    appState.currentPage = page || {};
    if (page && page.title) document.title = page.title + " · 答案群岛";
    const first = view.firstElementChild;
    if (first) first.classList.add("page-enter");
    syncDock(route.name);
    syncDesktopNav(route.name);
    if (route.name !== "quiz") scrollTop();
  } catch (error) {
    console.error(error);
    if (isAuthError(error)) {
      await showLogin("登录状态过期了，请重新输入昵称和访问码。");
      return;
    }
    mount(view, errorView(error, () => renderRoute()));
  } finally {
    appState.rendering = false;
    if(appState.pendingRoute){appState.pendingRoute=false;queueMicrotask(renderRoute);}
  }
}

function routeTitle(name) {
  return ROUTES[name] ? ROUTES[name].title : "答案群岛";
}

function errorView(error, retry) {
  return h("div", { class: "card", style: { "max-width": "720px", margin: "50px auto", "text-align": "center" } },
    h("div", { class: "summary-emoji", text: "🛠️" }),
    h("h2", { style: { "font-size": "28px", "font-weight": "900" }, text: "补给站暂时连不上服务器" }),
    h("p", { class: "section-sub", style: { "margin-top": "10px" }, text: error.message || "未知错误" }),
    h("p", { class: "section-sub", text: "请确认 Java 服务窗口还开着，然后点下面重试。" }),
    h("div", { class: "summary-actions", style: { "margin-top": "20px" } },
      h("button", { class: "btn btn--primary", type: "button", onClick: retry },
        icon("refresh"), h("span", { text: "重新连接" }))
    )
  );
}

// ---------------------------------------------------------------------------
// 关于作品 / 版权
// ---------------------------------------------------------------------------
function openAbout() {
  modal({
    title: "关于「答案群岛」",
    subtitle: "每一道题，都是一座岛的入口",
    wide: true,
    content: h("div", { class: "about-copy" },
      h("div", { class: "about-brand" },
        h("span", { class: "brand-mark" }, h("b", { style: { color: "#fffaf0" }, text: "∞" })),
        h("div", null,
          h("h3", { text: "答案群岛 Answer Isles" }),
          h("p", { text: "408 上岸岛 · Java Web 课程设计" })
        )
      ),
      h("p", null,
        h("b", { text: "它是什么：" }),
        "一个用 Java 8 内置 HttpServer + 原生前端写成的多空间学习宇宙。408 是其中一个空间；数学、英语、政治、游戏机制和电脑急诊室各有独立的签到、段位与练习方式。"
      ),
      h("p", null,
        h("b", { text: "408 空间：" }),
        "保留 160 道原创改编题、96 种节气签到、错题档案、学力报告和讨论区。"
      ),
      h("p", null,
        h("b", { text: "题库：" }),
        "覆盖 2020-2025 年 408 高频考点的 4 科 × 10 个专题 × 4 道题，共 40 个专题、160 道原创改编题；每个专题含 1 道真题母题 + 3 道变式，配标准解析、命题陷阱、解题步骤与知识要点。"
      ),
      h("p", null,
        h("b", { text: "96 签：" }),
        "24 节气 × 4 时段 = 96 种签到画面。抽签结合当前节气、时辰、日历与随机数，每日可抽取一张并收入图鉴。"
      ),
      h("p", null,
        h("b", { text: "错题档案：" }),
        "答错自动归档，按“错因分析 / 解题路径 / 考点定位 / 巩固建议”四块整理，支持复盘笔记、重做与掌握标记。"
      ),
      h("p", null,
        h("b", { text: "学力报告：" }),
        "根据正确率、答题用时、知识广度、学科均衡、错题复盘与签到持续性，生成 0-1000 研值、阶段与 408 学力档案。"
      ),
      h("div", { class: "about-features" },
        h("div", { class: "about-feature" }, h("b", { text: "零依赖" }), "JRE 8 即可运行，不需要 Tomcat / 数据库。"),
        h("div", { class: "about-feature" }, h("b", { text: "本地存档" }), "每个昵称的档案分开保存在 data/users/，关掉窗口也不会丢。"),
        h("div", { class: "about-feature" }, h("b", { text: "键盘友好" }), "答题页支持 A/B/C/D 选择、Enter 提交与下一题。"),
        h("div", { class: "about-feature" }, h("b", { text: "无外部资源" }), "所有插图、图标、音效均由代码现场生成，断网也完整。")
      ),
      h("div", { class: "copyright-box" },
        "本产品（含代码、文案、题目、视觉设计与交互）全部版权归 罗天祥 所有。",
        h("br"),
        "© 2026 罗天祥 · MIT License."
      )
    ),
    actions: [
      { label: "复制版权声明", class: "btn--ghost", icon: "share", onClick: async () => {
        const ok = await copyText("「408 上岸岛」© 2026 罗天祥 · MIT License · https://github.com/ltx71/408-study-supply");
        toast(ok ? "版权声明已复制" : "复制失败，请手动选择文本", ok ? "success" : "error");
      } },
      { label: "知道啦", class: "btn--primary", icon: "check" },
    ],
  });
}

// ---------------------------------------------------------------------------
// 启动
// ---------------------------------------------------------------------------
let lastDockIndex = null;

let dockCleanup = null;

const DOCK_ICONS = {
  quiz: "#i-target", signin: "#i-spark", hub: "#i-grid", study: "#i-grid", space: "#i-spark",
  wrong: "#i-notebook", profile: "#i-trophy",
  "cat-kaoyan": "#i-spark", "cat-game": "#i-notebook", "cat-general": "#i-trophy",
  "island-kaoyan": "#i-grid", "island-cet4": "#i-notebook", "island-cet6": "#i-trophy",
  "space-signin": "#i-grid", "space-play": "#i-notebook", "space-modules": "#i-trophy",
};

function moveDockLiquid(index) {
  const bar = document.querySelector(".mobile-tabbar");
  if (!bar) return;
  bar.style.setProperty("--dock-index", String(index));
  const liquid = bar.querySelector(".dock-liquid");
  if (liquid && lastDockIndex !== null && lastDockIndex !== index) {
    liquid.classList.remove("is-moving");
    void liquid.offsetWidth;
    liquid.classList.add("is-moving");
    window.setTimeout(() => liquid.classList.remove("is-moving"), 650);
  }
  lastDockIndex = index;
}

function activateDock(nav) {
  const bar = document.querySelector(".mobile-tabbar");
  if (!bar) return;
  const links = Array.from(bar.querySelectorAll(".tabbar-link"));
  let index = 0;
  links.forEach((link, i) => {
    const on = link.dataset.nav === nav;
    link.classList.toggle("active", on);
    if (on) index = i;
  });
  moveDockLiquid(index);
}

function syncDock(routeName) {
  const bar = document.querySelector(".mobile-tabbar");
  if (!bar) return;
  if (routeName === "principles") {
    if (dockCleanup) { dockCleanup(); dockCleanup = null; }
    return;
  }
  const links = Array.from(bar.querySelectorAll(".tabbar-link[data-nav]"));
  const setItem = (link, item, active) => {
    link.dataset.nav = item.nav;
    link.setAttribute("href", item.href || "#/hub");
    link.classList.toggle("active", !!active);
    if (item.cat) link.dataset.cat = item.cat; else delete link.dataset.cat;
    if (item.scroll) link.dataset.scroll = item.scroll; else delete link.dataset.scroll;
    const icon = DOCK_ICONS[item.nav] || "#i-spark";
    const use = link.querySelector("use");
    if (use) {
      use.setAttribute("href", icon);
      use.setAttribute("xlink:href", icon);
    }
    const text = link.querySelector("span");
    if (text) text.textContent = item.label;
  };

  let items;
  let currentDockNav;
  const spaceHash = location.hash || "#/hub";
  if (routeName === "hub") {
    const cat = localStorage.getItem("dsh408.hubCategory") || "all";
    currentDockNav = cat === "all" ? "hub" : "cat-" + cat;
    items = [
      { nav: "hub", cat: "all", href: "#/hub", label: "大厅" },
      { nav: "cat-kaoyan", cat: "kaoyan", href: "#/hub", label: "考研" },
      { nav: "cat-game", cat: "game", href: "#/hub", label: "游戏" },
      { nav: "cat-general", cat: "general", href: "#/hub", label: "通识" },
    ];
  } else if (routeName === "space") {
    const isArchipelago = !!document.querySelector(".archipelago-grid");
    currentDockNav = "space";
    if (document.querySelector(".lab17")) {
      items = [
        {nav:"hub",href:"#/hub",label:"大厅"},
        {nav:"space",href:spaceHash,label:"社团",scroll:"top"},
        {nav:"quiz",href:"#/quiz?count=5",label:"408 快练"},
        {nav:"profile",href:"#/profile",label:"报告"}
      ];
    } else if (isArchipelago) {
      items = [
        { nav: "space", href: spaceHash, label: "航线", scroll: "top" },
        { nav: "island-kaoyan", href: "#/space?id=english-kaoyan", label: "考研" },
        { nav: "island-cet4", href: "#/space?id=english-cet4", label: "四级" },
        { nav: "island-cet6", href: "#/space?id=english-cet6", label: "六级" },
      ];
    } else {
      items = [
        { nav: "space", href: spaceHash, label: "本空间", scroll: "top" },
        { nav: "space-signin", href: spaceHash, label: "签到", scroll: ".space-signin" },
        { nav: "space-play", href: spaceHash, label: "训练", scroll: ".space-play" },
        { nav: "space-modules", href: spaceHash, label: "训练舱", scroll: ".space-modules" },
      ];
    }
  } else {
    currentDockNav = routeName;
    items = [
      { nav: "signin", href: "#/signin", label: "今日" },
      { nav: "study", href: "#/study", label: "考点" },
      { nav: "wrong", href: "#/wrong", label: "错题" },
      { nav: "profile", href: "#/profile", label: "报告" },
    ];
  }
  links.forEach((link, i) => {
    const item = items[i];
    if (item) setItem(link, item, item.nav === currentDockNav);
  });
  const index = Math.max(0, links.findIndex((link) => link.dataset.nav === currentDockNav));
  moveDockLiquid(index);

  if (dockCleanup) {
    dockCleanup();
    dockCleanup = null;
  }
  if (routeName === "space" && !document.querySelector(".archipelago-grid")) {
    const sections = [
      { nav: "space-signin", el: document.querySelector(".space-signin") },
      { nav: "space-play", el: document.querySelector(".space-play") },
      { nav: "space-modules", el: document.querySelector(".space-modules") },
    ].filter((x) => x.el);
    if (sections.length) {
      const onScroll = () => {
        const line = window.innerHeight * 0.36;
        let nav = "space";
        sections.forEach((s) => {
          if (s.el.getBoundingClientRect().top <= line) nav = s.nav;
        });
        activateDock(nav);
      };
      window.addEventListener("scroll", onScroll, { passive: true });
      dockCleanup = () => window.removeEventListener("scroll", onScroll);
      requestAnimationFrame(onScroll);
    }
  }
}

function bindShell() {
  window.addEventListener("resize", () => syncDesktopNav(parseHash().name));
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => syncDesktopNav(parseHash().name)).catch(() => {});
  }
  const soundButton = document.getElementById("soundToggle");
  if (soundButton) {
    updateSoundButton();
    soundButton.addEventListener("click", () => {
      toggleSound();
      updateSoundButton();
    });
  }
  const about = document.getElementById("aboutBtn");
  if (about) about.addEventListener("click", openAbout);
  document.addEventListener("dsh408:sound", updateSoundButton);
  const dock = document.querySelector(".mobile-tabbar");
  if (dock) {
    document.addEventListener("click", (event) => {
      const link = event.target.closest(".mainnav-link, .tabbar-link[data-nav]");
      if (!link) return;
      playTone("page");
      if (navigator.vibrate) {
        try { navigator.vibrate(8); } catch (e) { /* ignore */ }
      }
      // 大厅底部：切换分类，不离开大厅
      if (link.dataset.cat) {
        event.preventDefault();
        activateDock(link.dataset.nav);
        document.dispatchEvent(new CustomEvent("dsh408:hubcat", { detail: link.dataset.cat }));
        return;
      }
      // 空间底部：签到 / 训练 / 训练舱 / 本空间，滚动到本空间的内容
      if (link.dataset.scroll) {
        event.preventDefault();
        activateDock(link.dataset.nav);
        if (link.dataset.scroll === "top") {
          window.scrollTo({ top: 0, behavior: "smooth" });
        } else {
          const target = document.querySelector(link.dataset.scroll);
          if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }
    });
  }
}

async function boot() {
  bindShell();
  setLocked(true);
  const loginError = new URLSearchParams(location.search).get("loginError");
  const authedHint = document.querySelector('meta[name="dsh-authed"]');
  if (authedHint && authedHint.getAttribute("content") !== "1") {
    // 服务端确认没有有效会话：不必再发 auth/status，登录页可以早一个往返出现。
    await showLogin(loginError || undefined);
    return;
  }
  try {
    const auth = await api.authStatus();
    if (auth && auth.authenticated && auth.user) {
      appState.authed = true;
      appState.user = auth.user;
      if (auth.status) {
        appState.status = auth.status;
        appState.statusAt = Date.now();
      }
      await enterSpace();
      if (isWeChat()) {
        toast("微信内打开可能无法下载学力档案或保存登录，建议用系统浏览器打开。", "info", 5000);
      }
      return;
    }
    await showLogin();
  } catch (error) {
    console.error(error);
    await showLogin("连不上服务器：请确认 Java 服务窗口还开着，然后刷新页面。");
  }
}

/**
 * 帧预算探针：只在触屏设备上运行。若首屏后持续低于 44fps，只关闭
 * 装饰性光带/环境飘移，不关闭签到画面、粒子和图鉴动画。
 */
function watchFrameBudget() {
  if (typeof requestAnimationFrame !== "function") return;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!window.matchMedia || !window.matchMedia("(pointer: coarse)").matches) return;
  let frames = 0;
  let start = 0;
  const tick = (now) => {
    if (!start) start = now;
    frames++;
    if (now - start < 900) {
      requestAnimationFrame(tick);
      return;
    }
    const fps = frames * 1000 / (now - start);
    if (fps < 44) document.body.classList.add("fx-lite");
  };
  setTimeout(() => {
    if (document.visibilityState === "visible") requestAnimationFrame(tick);
  }, 2200);
}

boot();
watchFrameBudget();
mountMusicWidget();

// 页面可见性变化时静默刷新签到状态（跨天时不会显示旧数据）。
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && appState.authed) {
    refreshStatus();
    refreshProfile();
  }
});
