import {safeBack} from "../journey.js";
import {trackNav} from "../paths.js?v=232";
/**
 * 408 上岸岛 · 今日签到页
 * 版权声明：本项目全部代码、文案、题目与视觉设计版权归 罗天祥 所有。
 */

import {
  h, mount, icon, modal, toast, confetti, playTone, formatPercent, dateCn, sleep,
} from "../ui.js?v=20261214a";
import { createScene, palette } from "../scene.js?v=20261214a";

export async function render(view, ctx) {
  // 进入空间时壳层已经并行取过签到状态，这里直接复用，避免重复请求。
  const cachedStatus = ctx.state.status;
  const statusFresh = cachedStatus && ctx.state.statusAt
    && Date.now() - ctx.state.statusAt < 8000;
  let status = statusFresh ? cachedStatus : await ctx.api.signStatus();
  ctx.state.status = status;
  ctx.state.statusAt = Date.now();

  // 图鉴 74KB + 96 个 SVG 很重：等页面首帧完成、滚到图鉴附近再加载。
  let scenesData = ctx.state.scenes || null;
  let scenesPromise = null;
  let galleryObserver = null;
  let gallerySceneById = new Map();
  let galleryBuildToken = 0;
  let artObserver = null;
  let artQueue = [];
  let artRaf = 0;
  let artToken = 0;
  let pending = null;
  let filter = "all";
  let drawing = false;
  let signing = false;
  let destroyed = false;

  function currentScene() {
    if (pending) return pending.scene;
    if (status.signedToday && status.todayScene) return status.todayScene;
    return status.fatedScene;
  }

  function currentMeta() {
    if (status.signedToday && status.todayRecord) {
      return {
        source: status.todayRecord.source || "今日已签",
        reason: "今日签已收入图鉴，明天再来抽新的。",
      };
    }
    if (pending) {
      return { source: pending.source, reason: pending.reason };
    }
    return { source: "本命签 · 预览", reason: "这是由当前节气与时辰推演出的本命签。点击抽签后会加入随机数，可能生成其他画面。" };
  }

  function stageAction() {
    if (status.signedToday) {
      return h("a", { class: "btn btn--primary", href: "#/study" },
        icon("play"), h("span", { text: "带着好运去刷题" })
      );
    }
    if (pending) {
      return h("button", {
        class: "btn btn--primary", type: "button", disabled: signing || drawing,
        onClick: sign,
      }, signing ? h("span", { class: "btn-loading" }) : icon("check"),
      h("span", { text: signing ? "正在盖章…" : "就签这张" }));
    }
    return h("button", {
      class: "btn btn--primary", type: "button", disabled: drawing,
      onClick: draw,
    }, drawing ? h("span", { class: "btn-loading" }) : icon("spark"),
    h("span", { text: drawing ? "正在生成…" : "摇今日签" }));
  }

  function secondaryAction() {
    if (status.signedToday) {
      return h("button", { class: "btn btn--ghost", type: "button", onClick: scrollGallery },
        icon("grid"), h("span", { text: "查看 96 签图鉴" }));
    }
    if (pending) {
      return h("button", {
        class: "btn btn--ghost", type: "button", disabled: drawing || signing,
        onClick: draw,
      }, icon("refresh"), h("span", { text: "再摇一次" }));
    }
    return h("button", { class: "btn btn--ghost", type: "button", onClick: scrollGallery },
      icon("grid"), h("span", { text: "先看看图鉴" }));
  }

  function streakPanel() {
    return h("div", { class: "streak-panel" },
      h("div", { class: "streak-panel__head" },
        h("span", { class: "eyebrow", text: "CHECK-IN STREAK" }),
        h("span", { class: "chip", text: status.signedToday ? "今日已签" : "今日未签" })
      ),
      h("div", { class: "streak-main" },
        h("b", { text: String(status.streak || 0) }),
        h("span", { text: "天连续签到" })
      ),
      h("div", { class: "streak-sub" },
        h("span", null, "最长 ", h("b", { text: String(status.maxStreak || 0) }), " 天"),
        h("span", null, "累计 ", h("b", { text: String(status.totalDays || 0) }), " 天"),
        h("span", null, "图鉴 ", h("b", { text: status.unlocked + "/" + status.sceneTotal }))
      ),
      h("div", { class: "streak-panel__footer" },
        h("span", null, "下一里程碑 ", h("b", { text: (status.nextMilestone && status.nextMilestone.target) || 7 }), " 天"),
        h("span", { text: "已收集 " + formatPercent(status.collectionRate || 0, 1) })
      )
    );
  }

  function weekCard() {
    return h("div", { class: "week-card" },
      h("div", { class: "week-card__head" },
        h("span", { text: "这周也有在好好长大" }),
        h("span", { class: "muted", text: "最近 7 天" })
      ),
      h("div", { class: "week-strip" },
        (status.week || []).map((day) =>
          h("div", {
            class: "week-day" + (day.signed ? " signed" : "") + (day.isToday ? " is-today" : ""),
            title: day.date + (day.signed ? " 已签到" : " 未签到"),
          },
            h("b", { text: day.signed ? "✓" : String(day.day) }),
            h("span", { text: day.label })
          )
        )
      )
    );
  }

  function sceneOfLucky() {
    return currentScene();
  }

  function luckyCard() {
    const scene = sceneOfLucky();
    if (!scene) return null;
    return h("div", { class: "lucky-card" },
      h("div", { class: "lucky-card__head" },
        h("div", null,
          h("div", { class: "eyebrow", text: "TODAY'S LUCK" }),
          h("b", { style: { "margin-top": "4px", display: "block" }, text: "今日宜忌 · 第 " + scene.id + " 签" })
        ),
        h("span", { class: "lucky-number", text: String(scene.luckyNumber || 1) })
      ),
      h("div", { class: "lucky-row" },
        h("span", { text: "宜" }),
        h("span", { text: scene.luckyDo || "刷一套选择题" })
      ),
      h("div", { class: "lucky-row lucky-row--avoid" },
        icon("close"),
        h("span", { text: "忌 " + (scene.luckyAvoid || "内耗") })
      ),
      h("div", { class: "lucky-row" },
        icon("spark"),
        h("span", { text: "幸运色：" + (scene.luckyColor || "薄荷绿") })
      ),
      h("p", { class: "lucky-tip", text: "「" + (scene.studyTip || "今天也要好好做题。") + "」" })
    );
  }

  function stationCard() {
    return h("div", { class: "station-card" },
      h("div", { class: "eyebrow", text: "SUPPLY BROADCAST" }),
      h("div", { class: "station-card__head" },
        h("b", { text: "今日补给清单" }),
        h("span", { class: "sticker", text: "今日补给" })
      ),
      h("div", { class: "quest-list" },
        h("div", { class: "quest-item" + (status.signedToday ? " done" : "") },
          h("span", { class: "quest-check", text: status.signedToday ? "✓" : "○" }),
          h("span", { text: "签收今天的 408 签" }),
          h("em", { text: status.signedToday ? "已完成" : "待完成" })
        ),
        h("a", { class: "quest-item", href: "#/quiz?mode=random&count=5" },
          h("span", { class: "quest-check", text: "○" }),
          h("span", { text: "随机做 5 道题" }),
          h("em", { text: "去刷" })
        ),
        h("a", { class: "quest-item", href: "#/wrong" },
          h("span", { class: "quest-check", text: "○" }),
          h("span", { text: "复盘 1 道错题" }),
          h("em", { text: "去复盘" })
        )
      ),
      h("p", { class: "station-note", text: "“签不是护身符，题才是。签完就去刷两题。” —— 水豚学长" })
    );
  }

  function contextBar() {
    const c = status.context || {};
    return h("div", { class: "context-bar" },
      h("div", { class: "context-cell" },
        h("b", { text: c.dateCn || "" }),
        h("small", { text: (c.weekday || "") + " · " + (c.date || "") })
      ),
      h("div", { class: "context-cell" },
        h("b", { text: c.term || "" }),
        h("small", { text: "当前节气" })
      ),
      h("div", { class: "context-cell" },
        h("b", { text: c.shichen || "" }),
        h("small", { text: (c.period || "") + " · " + (c.shichenRange || "") })
      ),
      h("div", { class: "context-cell" },
        h("b", { text: String(c.examDays == null ? "—" : c.examDays) }),
        h("small", { text: "天后初试（约）" })
      )
    );
  }

  function galleryItems() {
    if (!scenesData) return [];
    let list = (scenesData.scenes || []).slice();
    if (filter === "unlocked") list = list.filter((scene) => scene.unlocked);
    else if (["spring", "summer", "autumn", "winter"].includes(filter)) {
      list = list.filter((scene) => scene.season === filter);
    }
    return list;
  }

  function galleryPlaceholder() {
    return h("div", { class: "gallery-grid", id: "galleryGrid" },
      Array.from({ length: 12 }, () =>
        h("div", { class: "gallery-item gallery-item--skeleton" },
          h("div", { class: "gallery-item__ph" })
        )
      ),
      h("p", { class: "gallery-loading", text: "正在载入 96 张签…" })
    );
  }

  function escapeAttr(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[ch]));
  }

  function galleryItemHTML(scene) {
    const today = status.signedToday && status.todayRecord && status.todayRecord.sceneId === scene.id;
    const title = scene.unlocked ? scene.name + " · 已解锁" : "第 " + scene.id + " 签 · 未解锁";
    const aria = scene.name + (scene.unlocked ? " 已解锁" : " 未解锁");
    const colors = palette(scene);
    const style = "--sky-top:" + colors.skyTop
      + ";--sky-bottom:" + colors.skyBottom
      + ";--land:" + colors.land1
      + ";--glow:" + colors.glow
      + ";--accent:" + colors.accent;
    // 图鉴缩略图是纯 CSS 卡片：渐变天空 + 一个节气字 + 标签。
    // 比每张卡 6 层 DOM + SVG 快得多，96 张同屏时滚动才跟得上手。
    return '<button class="gallery-item gallery-item--flat' + (scene.unlocked ? "" : " is-locked")
      + '" type="button" data-scene-id="' + scene.id + '" style="' + style + '"'
      + ' title="' + escapeAttr(title) + '" aria-label="' + escapeAttr(aria) + '">'
      + '<span class="gallery-item__art" aria-hidden="true"></span>'
      + '<span class="gallery-item__code">' + escapeAttr(scene.code || ("S" + scene.id)) + '</span>'
      + '<span class="gallery-item__label"><b>' + escapeAttr(scene.term || "") + '</b><small>'
      + escapeAttr(scene.period || "") + '</small></span>'
      + (today ? '<span class="gallery-item__today">今日</span>' : '')
      + (!scene.unlocked
        ? '<span class="gallery-item__lock"><svg class="icon" aria-hidden="true"><use href="#i-lock"></use></svg></span>'
        : '')
      + '</button>';
  }

  function onGalleryClick(event) {
    const button = event.target && event.target.closest
      ? event.target.closest(".gallery-item[data-scene-id]") : null;
    if (!button || !scenesData) return;
    const scene = gallerySceneById.get(button.dataset.sceneId);
    if (scene) openScene(scene);
  }

  function galleryGrid() {
    if (!scenesData) return galleryPlaceholder();
    const list = galleryItems();
    if (!list.length) {
      return h("div", { class: "empty-state gallery-empty" },
        h("div", { class: "empty-state__icon", text: "🫧" }),
        h("h3", { text: "这一格还是空的" }),
        h("p", { text: "先去摇一张今日签，图鉴就会亮起来。每解锁一张，都是你和 408 的一天。" })
      );
    }
    gallerySceneById = new Map(list.map((scene) => [String(scene.id), scene]));
    // 先铺 12 个骨架；真正的 96 张卡由 startGalleryRender 分批 innerHTML。
    return h("div", { class: "gallery-grid", id: "galleryGrid" },
      Array.from({ length: 12 }, () =>
        h("div", { class: "gallery-item gallery-item--skeleton" },
          h("div", { class: "gallery-item__ph" })
        )
      )
    );
  }

  function startGalleryRender(host) {
    if (!host || !scenesData) return;
    const list = galleryItems();
    if (!list.length) return;
    gallerySceneById = new Map(list.map((scene) => [String(scene.id), scene]));
    const token = ++galleryBuildToken;
    const parts = list.map(galleryItemHTML);
    // 96 张卡分 4 批铺开：单帧不再做一次几百毫秒的大 innerHTML；
    // 用户先看到首屏，剩余卡在随后几帧补齐，功能一张不少。
    setTimeout(() => {
      if (destroyed || token !== galleryBuildToken || !host.isConnected) return;
      const grid = h("div", { class: "gallery-grid", id: "galleryGrid" });
      grid.innerHTML = parts.slice(0, 24).join("");
      grid.addEventListener("click", onGalleryClick);
      mount(host, grid);
      let cursor = 24;
      const appendNext = () => {
        if (destroyed || token !== galleryBuildToken || !grid.isConnected) return;
        if (cursor >= parts.length) {
          setTimeout(() => {
            if (!destroyed && token === galleryBuildToken && grid.isConnected) {
              observeGalleryArt(grid);
            }
          }, 60);
          return;
        }
        const end = Math.min(parts.length, cursor + 24);
        grid.insertAdjacentHTML("beforeend", parts.slice(cursor, end).join(""));
        cursor = end;
        setTimeout(appendNext, 16);
      };
      setTimeout(appendNext, 16);
    }, 60);
  }

  function buildGalleryArt(item) {
    if (!item || item.dataset.art === "1") return;
    const scene = gallerySceneById.get(item.dataset.sceneId);
    const art = item.querySelector(".gallery-item__art");
    if (!scene || !art) return;
    const id = Math.max(1, Math.min(96, Number(scene.id) || 1));
    const col = (id - 1) % 10;
    const row = Math.floor((id - 1) / 10);
    item.dataset.art = "1";
    delete item.dataset.queued;
    art.innerHTML = "";
    art.style.backgroundImage = "url('/img/scenes/scenes-sprite.webp')";
    art.style.backgroundSize = "1000% 1000%";
    art.style.backgroundPosition = (col * 100 / 9).toFixed(2) + "% " + (row * 100 / 9).toFixed(2) + "%";
    art.style.backgroundRepeat = "no-repeat";
  }

  function pumpGalleryArt() {
    artRaf = 0;
    const token = artToken;
    let built = 0;
    const maxPerFrame = window.matchMedia && window.matchMedia("(max-width: 900px)").matches ? 1 : 2;
    while (artQueue.length && built < maxPerFrame) {
      const item = artQueue.shift();
      if (item && item.isConnected) {
        buildGalleryArt(item);
        built++;
      }
    }
    if (artQueue.length && token === artToken) {
      artRaf = requestAnimationFrame(pumpGalleryArt);
    }
  }

  function queueGalleryArt(item) {
    if (!item || item.dataset.art === "1" || item.dataset.queued === "1") return;
    item.dataset.queued = "1";
    artQueue.push(item);
    if (!artRaf) artRaf = requestAnimationFrame(pumpGalleryArt);
  }

  function resetGalleryArt() {
    artToken++;
    if (artObserver) {
      artObserver.disconnect();
      artObserver = null;
    }
    artQueue = [];
    if (artRaf) {
      cancelAnimationFrame(artRaf);
      artRaf = 0;
    }
  }

  function observeGalleryArt(grid) {
    resetGalleryArt();
    const items = grid.querySelectorAll(".gallery-item[data-scene-id]");
    if (!items.length) return;
    if (typeof IntersectionObserver !== "function") {
      items.forEach(buildGalleryArt);
      return;
    }
    artObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const item = entry.target;
        if (entry.isIntersecting && entry.boundingClientRect.height > 20) {
          queueGalleryArt(item);
        } else if (!entry.isIntersecting && item.dataset.art === "1") {
          const art = item.querySelector(".gallery-item__art");
          if (art) art.innerHTML = "";
          delete item.dataset.art;
        }
      }
    }, { rootMargin: window.matchMedia && window.matchMedia("(max-width: 900px)").matches ? "140px 0px" : "320px 0px" });
    items.forEach((item) => artObserver.observe(item));
  }

  function ensureScenes() {
    if (scenesData) return Promise.resolve(scenesData);
    if (!scenesPromise) {
      scenesPromise = ctx.api.scenes().then((data) => {
        scenesData = data;
        ctx.state.scenes = data;
        scenesPromise = null;
        repaintGallery();
        return data;
      }).catch((error) => {
        scenesPromise = null;
        toast(error.message || "图鉴加载失败，请稍后再试。", "error");
        return null;
      });
    }
    return scenesPromise;
  }

  function syncFilterPills() {
    view.querySelectorAll(".gallery-filters .filter-pill").forEach((pill) => {
      pill.classList.toggle("active", pill.dataset.filter === filter);
    });
  }

  function setupGalleryObserver() {
    const section = view.querySelector("#gallerySection");
    if (!section) return;
    if (scenesData) {
      startGalleryRender(view.querySelector("#galleryGridHost"));
      return;
    }
    if (typeof IntersectionObserver !== "function") {
      ensureScenes();
      return;
    }
    galleryObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        if (galleryObserver) {
          galleryObserver.disconnect();
          galleryObserver = null;
        }
        ensureScenes();
        return;
      }
    }, { rootMargin: "700px 0px" });
    galleryObserver.observe(section);
  }

  function gallerySection() {
    const filters = [
      ["all", "全部 96"],
      ["unlocked", "已解锁"],
      ["spring", "春"],
      ["summer", "夏"],
      ["autumn", "秋"],
      ["winter", "冬"],
    ];
    return h("section", { class: "gallery-section", id: "gallerySection" },
      h("div", { class: "gallery-head" },
        h("div", null,
          h("div", { class: "eyebrow", text: "THE 96 SIGNS" }),
          h("h2", { class: "section-title", style: { "margin-top": "6px" } },
            "96 签图鉴 ", h("em", { text: "· 节气 × 时辰" })
          ),
          h("p", { class: "section-sub", text: "24 个节气 × 4 个时段 = 96 种画面。每日可抽签一次，结果结合当前节气、时辰与随机数。" })
        ),
        h("div", { class: "gallery-progress" },
          h("div", { class: "progress progress--teal" },
            h("div", { class: "progress__bar", style: { width: (status.collectionRate || 0) + "%" } })
          ),
          h("b", { text: status.unlocked + " / " + status.sceneTotal })
        )
      ),
      h("div", { class: "gallery-toolbar" },
        h("div", { class: "gallery-filters" },
          filters.map(([key, label]) =>
            h("button", {
              class: "filter-pill" + (filter === key ? " active" : ""),
              type: "button",
              dataset: { filter: key },
              onClick: () => {
                filter = key;
                repaintGallery();
              },
            }, label)
          )
        ),
        h("span", { class: "chip", text: "已解锁不可重复收集 · 每次签到都有机会遇见新签" })
      ),
      h("div", { id: "galleryGridHost" }, galleryGrid())
    );
  }

  function quickGrid() {
    return h("div", { class: "quick-grid" },
      h("a", { class: "quick-card", href: "#/quiz?mode=random&count=5" },
        h("span", { class: "quick-card__icon" }, icon("zap")),
        h("span", null,
          h("b", { text: "随机练习 5 题" }),
          h("small", { text: "四科混抽，专治不知道从哪开始" })
        ),
        h("span", { class: "quick-card__arrow" }, icon("arrow-right"))
      ),
      h("a", { class: "quick-card", href: "#/quiz?mode=weak&count=8" },
        h("span", { class: "quick-card__icon" }, icon("target")),
        h("span", null,
          h("b", { text: "弱项强化 8 题" }),
          h("small", { text: "优先没碰过、正确率低的考点" })
        ),
        h("span", { class: "quick-card__arrow" }, icon("arrow-right"))
      ),
      h("a", { class: "quick-card", href: "#/wrong" },
        h("span", { class: "quick-card__icon" }, icon("notebook")),
        h("span", null,
          h("b", { text: "去错题档案" }),
          h("small", { text: "把“不会”变成“下次会”，顺手救两道" })
        ),
        h("span", { class: "quick-card__arrow" }, icon("arrow-right"))
      )
    );
  }

  function page() {
    const scene = currentScene();
    const meta = currentMeta();
    return h("div", { class: "signin-page" },
      h("a",{class:"trail",href:safeBack(ctx.route.query.back,"#/spaces"),text:"← 学习空间"}),
      h("div", { class: "page-head" },
        h("div", null,
          h("div", { class: "eyebrow", text: "DAILY CHECK-IN · 408" }),
          h("h1", { class: "page-head__title" }, "计算机 408"),
          h("p", { class: "page-head__sub", text: (status.context && status.context.greeting ? status.context.greeting + "。" : "") + "想练哪一科？点科目看考点，点「练一组」直接开始。" })
        ),
        h("div", { class: "page-head__actions" },
          h("span", { class: "sticker", text: status.signedToday ? "今日已签 · 已收录" : "今日待签" }),
          h("button", { class: "btn btn--sm btn--ghost", type: "button", onClick: scrollGallery },
            icon("grid"), h("span", { text: "96 签图鉴" }))
        )
      ),
      trackNav(h),
      h("section", { class: "signin-hero" },
        h("div", { class: "signin-stage" },
          h("div", { class: "stage-label" },
            h("div", { class: "stage-label__left" },
              h("span", { class: "stage-label__title", text: "TODAY'S SIGN · 今日签" }),
              h("span", { class: "chip", text: status.signedToday ? "已收入图鉴" : (pending ? "待盖章" : "预览") })
            ),
            h("span", { class: "stage-label__hint", text: meta.source })
          ),
          h("div", { class: "scene-host" }, createScene(scene, { floating: !status.signedToday && !pending })),
          h("div", { class: "stage-actions" },
            stageAction(),
            secondaryAction(),
            h("p", { class: "stage-hint" },
              status.signedToday
                ? "今天的签已经收好了，明天再来。"
                : "抽一张今天的节气签，喜欢就收进图鉴。"
            )
          ),
          !status.signedToday && !pending ? h("div", { class: "stage-floating-note", text: "本命签为当前节气与时辰的预览，点击抽签后生成正式签。" }) : null
        ),
        h("aside", { class: "signin-side" },
          contextBar(),
          streakPanel(),
          weekCard(),
          luckyCard(),
          stationCard()
        )
      ),
      quickGrid(),
      gallerySection()
    );
  }

  function repaintGallery() {
    if (destroyed) return;
    galleryBuildToken++;
    resetGalleryArt();
    syncFilterPills();
    const host = view.querySelector("#galleryGridHost");
    if (!host) return;
    mount(host, galleryGrid());
    startGalleryRender(host);
  }

  function paint() {
    if (destroyed) return;
    galleryBuildToken++;
    resetGalleryArt();
    if (galleryObserver) {
      galleryObserver.disconnect();
      galleryObserver = null;
    }
    mount(view, page());
    setupGalleryObserver();
  }

  async function draw() {
    if (drawing || signing || status.signedToday) return;
    drawing = true;
    const host = view.querySelector(".scene-host");
    const current = host && host.querySelector(".scene");
    if (current) current.classList.add("is-shuffling");
    try {
      const result = await ctx.api.previewSign();
      await sleep(320);
      if (result.alreadySigned) {
        drawing = false;
        await load();
        paint();
        toast("今天已经签过啦，明天再来。", "info");
        return;
      }
      pending = {
        token: result.token,
        scene: result.scene,
        source: result.source,
        reason: result.reason,
      };
      drawing = false;
      playTone("click");
      paint();
      const nextScene = view.querySelector(".scene-host .scene");
      if (nextScene) {
        nextScene.classList.add("is-revealing");
        setTimeout(() => nextScene.classList.remove("is-revealing"), 800);
      }
      toast(result.source + "：" + result.reason, "info", 3200);
    } catch (error) {
      drawing = false;
      toast(error.message, "error");
      paint();
    }
  }

  function drawfade() {
    const nextScene = view.querySelector(".scene-host .scene");
    if (nextScene) {
      nextScene.classList.add("is-revealing");
      setTimeout(() => nextScene.classList.remove("is-revealing"), 800);
    }
  }

  async function sign() {
    if (!pending || signing) return;
    signing = true;
    paint();
    try {
      const result = await ctx.api.sign(pending.token);
      playTone("sign");
      confetti(110, { y: window.innerHeight * 0.34 });
      await load();
      pending = null;
      signing = false;
      paint();
      showSuccess(result);
      ctx.refreshProfile();
      ctx.refreshStatus();
    } catch (error) {
      signing = false;
      toast(error.message, "error");
      paint();
    }
  }

  async function load() {
    const jobs = [ctx.api.signStatus()];
    // 只有图鉴已经加载过才刷新它，避免每次签到都白拉 74KB。
    if (scenesData) jobs.push(ctx.api.scenes());
    const [nextStatus, nextScenes] = await Promise.all(jobs);
    status = nextStatus;
    ctx.state.status = status;
    ctx.state.statusAt = Date.now();
    if (nextScenes) {
      scenesData = nextScenes;
      ctx.state.scenes = nextScenes;
    }
    if (ctx.state.currentPage) ctx.state.currentPage.status = status;
  }

  function showSuccess(result) {
    const scene = result.scene;
    const record = result.record || {};
    const content = h("div", { class: "sign-success" },
      h("div", { class: "sign-success__scene" },
        createScene(scene, { full: true }),
        h("div", { class: "sign-success__stamp" }, "签", h("br"), "到")
      ),
      h("div", { class: "sign-success__body" },
        h("div", { class: "eyebrow", text: "CHECK-IN COMPLETE" }),
        h("h3", { text: "签到成功，今日签已盖章" }),
        h("p", { text: "“" + (scene.poem && scene.poem[0] ? scene.poem[0] : "今日宜学习") + "”" }),
        h("div", { class: "sign-success__stats" },
          h("div", { class: "sign-success__stat" }, h("b", { text: String(result.streak || status.streak) }), h("small", { text: "连续天数" })),
          h("div", { class: "sign-success__stat" }, h("b", { text: String(result.unlocked || status.unlocked) + "/96" }), h("small", { text: "图鉴收集" })),
          h("div", { class: "sign-success__stat" }, h("b", { text: String(result.totalDays || status.totalDays) }), h("small", { text: "累计签到" }))
        ),
        h("div", { class: "sign-success__reward" },
          h("span", { class: "chip chip--yellow", text: "签号 " + scene.code }),
          h("span", { class: "chip", text: scene.term + " · " + scene.period }),
          result.newUnlock ? h("span", { class: "chip chip--teal", text: "NEW · 新图鉴" }) : h("span", { class: "chip", text: "重复遇见" }),
          h("span", { class: "chip", text: record.source || result.source || "星海随机" })
        ),
        h("p", { class: "small muted", style: { "margin-top": "11px" }, text: result.message || "" })
      )
    );
    const dialog = modal({
      title: "今日签 · " + scene.name,
      subtitle: "第 " + scene.id + " 签 · 由节气 " + scene.term + " 与时段 " + scene.period + " 共同生成",
      wide: true,
      content,
      actions: [
        { label: "收下这张签", class: "btn--ghost", icon: "check" },
        { label: "去刷题", class: "btn--primary", icon: "play", onClick: () => { location.hash = "#/study"; } },
      ],
    });
    void dialog;
  }

  function openScene(scene) {
    const unlocked = Boolean(scene.unlocked);
    const content = h("div", { class: "scene-detail" },
      createScene(scene, { full: true, locked: !unlocked }),
      h("div", { class: "scene-detail__info" },
        h("div", { class: "eyebrow", text: unlocked ? "SIGN UNLOCKED" : "SIGN LOCKED" }),
        h("h3", { text: scene.name }),
        h("p", { class: "section-sub", text: unlocked
          ? "第 " + scene.id + " / 96 签 · " + scene.term + " · " + scene.period + " · " + (scene.shichen || "")
          : "这张签还在星海里。每日签到会按节气、时辰与随机数抽签；遇见过的签会永久留在图鉴里。" }),
        unlocked ? h("div", { class: "scene-detail__grid" },
          h("div", null, h("small", { text: "签号" }), h("b", { text: scene.code })),
          h("div", null, h("small", { text: "节气" }), h("b", { text: scene.term })),
          h("div", null, h("small", { text: "时段" }), h("b", { text: scene.period })),
          h("div", null, h("small", { text: "解锁于" }), h("b", { text: scene.unlockedAt || "今天" }))
        ) : null,
        h("div", { class: "scene-detail__poem" },
          h("p", { text: (scene.poem && scene.poem[0]) || "" }),
          h("p", { text: (scene.poem && scene.poem[1]) || "" })
        ),
        unlocked ? h("div", { class: "lucky-card", style: { "margin-top": "14px" } },
          h("div", { class: "lucky-card__head" },
            h("b", { text: "这张签的今日提示" }),
            h("span", { class: "lucky-number", text: String(scene.luckyNumber) })
          ),
          h("div", { class: "lucky-row" }, h("span", { text: "宜" }), h("span", { text: scene.luckyDo })),
          h("div", { class: "lucky-row lucky-row--avoid" }, icon("close"), h("span", { text: "忌 " + scene.luckyAvoid })),
          h("p", { class: "lucky-tip", text: "「" + scene.studyTip + "」" })
        ) : null
      )
    );
    modal({
      title: unlocked ? "图鉴 · " + scene.name : "未解锁 · 第 " + scene.id + " 签",
      subtitle: unlocked ? "你在 " + (scene.unlockedAt || "某一天") + " 遇见了它" : "继续签到，星海会把它递给你",
      wide: true,
      content,
      actions: [
        { label: "关闭", class: "btn--ghost" },
        unlocked ? { label: "去刷题", class: "btn--primary", icon: "play", onClick: () => { location.hash = "#/study"; } } : null,
      ].filter(Boolean),
    });
  }

  async function scrollGallery() {
    await ensureScenes();
    const gallery = document.getElementById("gallerySection");
    if (gallery) gallery.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  paint();

  // 页面对象：暴露给壳层做数据刷新与销毁。
  return {
    get status() {
      return status;
    },
    set status(value) {
      status = value;
    },
    title: "今日签到",
    destroy() {
      destroyed = true;
      galleryBuildToken++;
      resetGalleryArt();
      if (galleryObserver) {
        galleryObserver.disconnect();
        galleryObserver = null;
      }
    },
  };
}
