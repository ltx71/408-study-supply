import {sections,navKey,remember,bindGlass} from "./journey.js";
import {opening} from "./opening.js";
/**
 * 答案群岛 · 应用壳与路由
 * 版权声明：本项目全部代码、文案、题目与视觉设计版权归 罗天祥 所有。
 */

import api from "./api.js";
import { mountMusicWidget } from "./music.js?v=233";
import {
  h, mount, icon, modal, toast, isSoundOn, toggleSound, playTone, scrollTop, copyText, clearConfetti,
} from "./ui.js?v=20261216a";

// 每个页面按需加载：首屏只需要藏书阁，答题/段位/错题本的代码等点进去再下载。
// 公网隧道下少几个请求，进入速度会明显不同。
if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) {
  document.body.classList.add("is-touch");
  const cores = navigator.hardwareConcurrency || 8;
  const memory = navigator.deviceMemory || 8;
  if (cores <= 4 || memory <= 3) document.body.classList.add("fx-lite");
}

const V = "?v=233";
const ROUTES = {
  ...Object.fromEntries(sections.slice(1).map(([name,title])=>[name,{title,load:()=>import("./pages/collection.js"+V)}])),
  signin: { title: "计算机 408", load: () => import("./pages/signin.js" + V) },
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
  replaceRoute(hash){
    history.replaceState(null,"",hash);
    lastHash=location.hash;
  },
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
  const name = String(user.nickname || "同学");
  const avatar = document.getElementById("userAvatar");
  const nameEl = document.getElementById("userName");
  const meta = document.getElementById("userMeta");
  const chip = document.getElementById("userChip");
  if (avatar) avatar.textContent = name.slice(0, 1);
  if (nameEl) nameEl.textContent = name;
  if (meta) meta.textContent = "我的学习记录";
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
    autocomplete: "username", placeholder: "2–16 位，支持中文、字母和数字",
  });
  const code = h("input", {
    class: "input", id: "loginCode", type: "password", maxlength: 32,
    autocomplete: "off", placeholder: "输入邀请码",
  });
  const errorLine = h("p", { class: "login-error", id: "loginError", hidden: true });
  const submit = h("button", { class: "btn btn--primary btn--lg btn--block", type: "submit" },
    icon("lock"), h("span", { text: "进入藏书阁" }));

  const form = h("form", {
    class: "login-form",
    onSubmit: async (event) => {
      event.preventDefault();
      errorLine.hidden = true;
      const nick = nickname.value.trim();
      const value = code.value.trim();
      if (!nick) { showLoginError("先给自己起个昵称吧。"); nickname.focus(); return; }
      if (!value) { showLoginError("请输入邀请码。"); code.focus(); return; }
      submit.disabled = true;
      submit.querySelector("span").textContent = "正在进入…";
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
        submit.querySelector("span").textContent = "进入藏书阁";
      }
    },
  },
    errorLine,
    h("div", { class: "field" }, h("label", { for: "loginNickname", text: "昵称" }), nickname),
    h("div", { class: "field" }, h("label", { for: "loginCode", text: "邀请码" }), code),
    submit
  );

  return h("div", { class: "card login-card" },
    h("div", { class: "login-brand" },
      h("span", { class: "avatar", text: "∞" }),
      h("div", null,
        h("h1", { class: "login-title", text: "欢迎来到答案群岛" }),
        h("p", { class: "login-sub", text: "第一次来，给自己起个昵称。回来时用原来的昵称就好。" })
      )
    ),
    form,
    isWeChat() ? h("p", { class: "login-wx", text: "你正在微信里打开：微信内置浏览器可能拦截登录或图片下载。请点右上角「…」→「在浏览器打开」，体验会正常很多。" }) : null,
    h("p", { class: "login-hint", text: "邀请码由站点管理员提供。如果在本机运行，可在启动窗口查看。" }),
    h("p", { class: "login-foot", text: "答案群岛　·　海边藏书阁" }),
    h("p", { class: "login-build", text: "v1.8.3 · BUILD 2.3.3 · 2026-12-23 · Answer Isles" })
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
  appState.currentPage?.destroy?.();
  appState.currentPage = null;
  delete document.body.dataset.route;
  setLocked(true);
  updateUserChip();
  const view = document.getElementById("view");
  if (!view) return;
  mount(view, loginCard());
  if (message) showLoginError(message);
  const first = document.getElementById("loginNickname");
  if (first && !document.querySelector("dialog[open]") && matchMedia("(pointer:fine)").matches) first.focus({preventScroll:true});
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
  document.dispatchEvent(new Event("dsh408:logout"));
  try {
    await api.authLeave();
  } catch (error) {
    console.warn("退出空间失败：", error.message);
  }
  history.replaceState(null,"","#/hub");
  await showLogin("已退出。输入昵称和邀请码就能重新进入。");
  toast("已退出答案群岛");
}


// ---------------------------------------------------------------------------
// 路由
// ---------------------------------------------------------------------------
function parseHash() {
  const raw = location.hash || "#/hub";
  const text = raw.startsWith("#") ? raw.slice(1) : raw;
  const [pathPart, queryPart] = text.split("?");
  const segments = pathPart.split("/").filter(Boolean);
  const name = Object.hasOwn(ROUTES,segments[0]) ? segments[0] : "hub";
  const query = Object.create(null);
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
    const active=link.dataset.nav===navKey(name);
    link.classList.toggle("active",active);
    if(active)link.setAttribute("aria-current","page");else link.removeAttribute("aria-current");
  });
  syncDesktopNav(name);
}

function syncDesktopNav(name) {
  const nav = document.querySelector(".mainnav");
  const liquid = nav && nav.querySelector(".nav-liquid");
  if (!nav || !liquid) return;
  const active = nav.querySelector(".mainnav-link.active");
  if (!active) {
    liquid.style.opacity = "0";
    liquid.style.width = "0px";
    return;
  }
  liquid.style.opacity = "1";
  liquid.style.removeProperty("width");
  nav.style.setProperty("--nav-y",active.offsetTop+"px");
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
  document.body.dataset.route=route.name;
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
    h("div", { class: "boot-orbit" }, h("span", { text: "∞" })),
    h("p", { text: "正在打开…" })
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
    remember(route,appState.user);
    syncDock(route.name);
    syncDesktopNav(route.name);
    if (route.name !== "quiz") scrollTop();
    if(route.query.retry!==undefined&&route.name==="space")view.querySelector(".space-play,.lab17 section")?.scrollIntoView({block:"start"});
  } catch (error) {
    console.error(error);
    if (isAuthError(error)) {
      await showLogin("登录已过期，请重新输入昵称和邀请码。");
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
          h("p", { text: "海边藏书阁 · v1.8.3" })
        )
      ),
      h("p", null, "从书架挑一门课，或转动星球仪，看看一颗芯片里都藏着什么。随时点首页，就能回到海边藏书阁。"),
      h("p", null, h("b", {text:"学习空间　"}), "23 个空间分成基础学科、备考、计算机和游戏。可以答题、翻卡片，也可以在放映厅边看边做标记。"),
      h("p", null, h("b", {text:"原理实验室　"}), "25 个主题，每个主题都有一个主实验和四个概念模型。试试旋转、缩放，点标注读讲义，再做一道情境题。"),
      h("p", null, h("b", {text:"错题本　"}), "点笔记本找回做错的题。计算机 408 的错题还能写笔记、标记掌握程度。"),
      h("p", null, h("b", {text:"学习记录　"}), "航海图会列出本机的练习和实验。计算机 408 的答题、错题与签到跟随昵称，其他空间保存在当前浏览器。"),
      h("div", { class: "about-features" },
        h("div", { class: "about-feature" }, h("b", { text: "零依赖" }), "JRE 8 即可运行，不需要 Tomcat / 数据库。"),
        h("div", { class: "about-feature" }, h("b", { text: "本地存档" }), "本机运行时，默认把 408 档案分开保存在 data/users/。"),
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
        const ok = await copyText("「答案群岛」© 2026 罗天祥 · MIT License · https://github.com/ltx71/408-study-supply");
        toast(ok ? "版权声明已复制" : "复制失败，请手动选择文本", ok ? "success" : "error");
      } },
      { label: "知道啦", class: "btn--primary", icon: "check" },
    ],
  });
}

// ---------------------------------------------------------------------------
// 启动
// ---------------------------------------------------------------------------
function mountNavigation(){
  for(const bar of document.querySelectorAll(".mainnav,.mobile-tabbar")){
    const small=bar.classList.contains("mobile-tabbar");
    bar.innerHTML=`<span aria-hidden="true" class="${small?"dock":"nav"}-liquid"></span>`+
      sections.map(([key,name,path])=>`<a class="${small?"tabbar-link":"mainnav-link"}" href="#/${key}" data-nav="${key}">
        <svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${path}"/></svg>
        <span>${name}</span>${!small&&key==="review"?'<em class="nav-dot" id="wrongDot" hidden></em>':""}</a>`).join("");
  }
}
function syncDock(name){
  const key=navKey(name);
  const index=sections.findIndex(s=>s[0]===key);
  document.querySelector(".mobile-tabbar").style.setProperty("--dock-index",Math.max(0,index));
}

function bindShell() {
  mountNavigation();bindGlass();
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
  document.addEventListener("click",event=>{
    const link=event.target.closest(".mainnav-link,.tabbar-link,.brand");
    if(!link)return;
    if(link.hash===location.hash){event.preventDefault();window.scrollTo({top:0,behavior:"auto"});}
    playTone("page");
  });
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
opening();
watchFrameBudget();
mountMusicWidget();

// 页面可见性变化时静默刷新签到状态（跨天时不会显示旧数据）。
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && appState.authed) {
    refreshStatus();
    refreshProfile();
  }
});

// Keep floating tool headers inside the visible viewport when the keyboard opens.
function visibleTools(){
 const port=window.visualViewport;
 document.documentElement.style.setProperty("--tools-top",(port?.offsetTop||0)+"px");
 document.documentElement.style.setProperty("--tools-height",(port?.height||innerHeight)+"px");
}
visibleTools();
window.visualViewport?.addEventListener("resize",visibleTools);
window.visualViewport?.addEventListener("scroll",visibleTools);
