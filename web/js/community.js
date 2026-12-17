/**
 * 408 上岸岛 · 讨论区 / 热点
 * 评论正文用 textContent 渲染，图片只接受服务端审核后的同源地址。
 */
import { h, icon, toast, playTone } from "./ui.js?v=20261214a";

const EMOJIS = ["🌱", "📚", "🧠", "💡", "✅", "❌", "😭", "😂", "🤔", "🔥", "👏", "🎯", "☕", "🌙", "✨", "🫶"];

function formatTime(ms) {
  const diff = Date.now() - Number(ms || 0);
  if (diff < 60_000) return "刚刚";
  if (diff < 3600_000) return Math.floor(diff / 60_000) + " 分钟前";
  if (diff < 86400_000) return Math.floor(diff / 3600_000) + " 小时前";
  const d = new Date(Number(ms));
  return (d.getMonth() + 1) + "月" + d.getDate() + "日";
}

function avatar(name) {
  const text = String(name || "?").trim().slice(0, 1);
  return h("span", { class: "community-avatar", text });
}

function imageFileToData(file) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type)) {
      reject(new Error("请选择图片文件"));
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      reject(new Error("原图请小于 8MB"));
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const max = 1400;
        let w = img.naturalWidth;
        let h = img.naturalHeight;
        const scale = Math.min(1, max / Math.max(w, h));
        w = Math.max(1, Math.round(w * scale));
        h = Math.max(1, Math.round(h * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const g = canvas.getContext("2d");
        g.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.84));
      } catch (error) {
        reject(error);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("图片读取失败"));
    };
    img.src = url;
  });
}

function commentItem(comment, state, reload) {
  const mine = state.user && comment.userId === state.user.userId;
  const like = h("button", {
    class: "community-action" + (comment.liked ? " is-on" : ""),
    type: "button",
    onClick: async () => {
      try {
        const result = await state.api.communityLike(comment.id, !comment.liked);
        comment.liked = result.liked;
        comment.likeCount = result.count;
        like.classList.toggle("is-on", comment.liked);
        like.querySelector("b").textContent = String(result.count);
        if (result.liked) playTone("like");
      } catch (error) {
        toast(error.message, "error");
      }
    },
  }, icon("heart"), h("b", { text: String(comment.likeCount || 0) }));

  const report = h("button", {
    class: "community-action community-action--quiet",
    type: "button",
    title: "举报这条评论",
    onClick: async () => {
      if (!window.confirm("举报后会进入人工复核，确定举报吗？")) return;
      try {
        const result = await state.api.communityReport(comment.id, "用户举报");
        playTone("warn");
        toast(result.message, "success");
      } catch (error) {
        toast(error.message, "error");
      }
    },
  }, icon("flag"));

  const status = comment.status && comment.status !== "published"
    ? h("span", { class: "community-status", text: comment.status === "pending" ? "审核中" : "已折叠" })
    : null;

  return h("article", { class: "community-item" + (mine ? " is-mine" : "") },
    h("div", { class: "community-item__head" },
      avatar(comment.nickname),
      h("div", { class: "community-item__who" },
        h("b", { text: comment.nickname }),
        h("small", { text: formatTime(comment.createdAt) })
      ),
      status
    ),
    h("p", { class: "community-item__body", text: comment.body || "" }),
    comment.imageUrl ? h("img", {
      class: "community-item__image",
      src: comment.imageUrl,
      alt: "评论图片",
      loading: "lazy",
      decoding: "async",
    }) : null,
    h("div", { class: "community-item__foot" }, like, report)
  );
}

export function communityPanel(ctx, qid) {
  if (document.querySelector('meta[name="community"][content="offline"]')) {
    return h("p", {class:"community-empty", text:"讨论区尚未连接。答题、解析与错题复习照常可用。"});
  }
  const state = {
    api: ctx.api,
    user: ctx.state.user,
    comments: [],
    stats: { comments: 0, favorites: 0, favorited: false },
    image: "",
  };
  const root = h("section", { class: "community-card" },
    h("div", { class: "community-head" },
      h("div", null,
        h("div", { class: "eyebrow", text: "DISCUSSION · 408" }),
        h("h3", { text: "本题讨论" })
      ),
      h("div", { class: "community-head__actions" },
        h("button", { class: "community-fav", type: "button", onClick: toggleFav },
          icon("bookmark"), h("span", { text: "收藏" }), h("b", { text: "0" }))
      )
    ),
    h("div", { class: "community-loading", text: "正在读取讨论…" })
  );
  const loading = root.querySelector(".community-loading");
  const favButton = root.querySelector(".community-fav");
  const favCount = favButton.querySelector("b");

  async function toggleFav() {
    try {
      const result = await ctx.api.communityFavorite(qid, !state.stats.favorited);
      state.stats.favorited = result.favorited;
      state.stats.favorites = result.count;
      favButton.classList.toggle("is-on", result.favorited);
      favCount.textContent = String(result.count);
    } catch (error) {
      toast(error.message, "error");
    }
  }

  let loaded = false;
  let loadingStarted = false;

  async function load() {
    if (loadingStarted) return;
    loadingStarted = true;
    try {
      const [data, stats] = await Promise.all([
        ctx.api.communityComments(qid),
        ctx.api.communityQuestion(qid),
      ]);
      state.comments = data.comments || [];
      state.stats = { ...state.stats, ...stats };
      loaded = true;
      favButton.classList.toggle("is-on", state.stats.favorited);
      favCount.textContent = String(state.stats.favorites || 0);
      paint();
    } catch (error) {
      loading.textContent = error.message || "讨论区暂时不可用";
    } finally {
      loadingStarted = false;
    }
  }

  function beginLoad() {
    if (loaded || loadingStarted) return;
    load();
  }

  if (typeof IntersectionObserver === "function") {
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        beginLoad();
      }
    }, { rootMargin: "320px 0px" });
    observer.observe(root);
  } else {
    beginLoad();
  }

  function paint() {
    if (loading) loading.remove();
    const oldList = root.querySelector(".community-list");
    if (oldList) oldList.remove();
    const oldForm = root.querySelector(".community-form");
    if (oldForm) oldForm.remove();

    const list = h("div", { class: "community-list" },
      state.comments.length
        ? state.comments.map((comment) => commentItem(comment, state, load))
        : h("p", { class: "community-empty", text: "还没有人发言。把你的推导或疑问留在这里。" })
    );
    root.appendChild(list);
    root.appendChild(form());
  }

  function form() {
    const textarea = h("textarea", {
      class: "community-input",
      maxlength: "500",
      rows: "3",
      placeholder: "说说你的思路、疑问或易错点…",
    });
    const preview = h("div", { class: "community-preview", hidden: true });
    const file = h("input", {
      type: "file",
      accept: "image/*",
      hidden: true,
      onChange: async (event) => {
        const f = event.target.files && event.target.files[0];
        if (!f) return;
        try {
          state.image = await imageFileToData(f);
          preview.innerHTML = "";
          preview.appendChild(h("img", { src: state.image, alt: "图片预览" }));
          preview.appendChild(h("button", {
            type: "button", class: "community-preview__x", text: "×",
            onClick: () => { state.image = ""; preview.hidden = true; preview.innerHTML = ""; },
          }));
          preview.hidden = false;
        } catch (error) {
          toast(error.message, "error");
        }
        event.target.value = "";
      },
    });
    const emojiTray = h("div", { class: "community-emojis", hidden: true },
      EMOJIS.map((emoji) => h("button", {
        type: "button", text: emoji,
        onClick: () => {
          const start = textarea.selectionStart || 0;
          const end = textarea.selectionEnd || 0;
          textarea.value = textarea.value.slice(0, start) + emoji + textarea.value.slice(end);
          textarea.focus();
          textarea.selectionStart = textarea.selectionEnd = start + emoji.length;
        },
      }))
    );
    const submit = h("button", {
      class: "btn btn--primary btn--sm",
      type: "button",
      onClick: async () => {
        const body = textarea.value.trim();
        if (!body && !state.image) {
          toast("写点什么再发吧", "info");
          return;
        }
        submit.disabled = true;
        submit.textContent = "发布中…";
        try {
          const result = await ctx.api.communityComment({ qid, body, image: state.image });
          playTone(result.visible ? "send" : "warn");
          toast(result.message, result.visible ? "success" : "info", 5000);
          textarea.value = "";
          state.image = "";
          preview.hidden = true;
          preview.innerHTML = "";
          await load();
        } catch (error) {
          toast(error.message, "error");
        } finally {
          submit.disabled = false;
          submit.textContent = "发布";
        }
      },
    }, icon("send"), h("span", { text: "发布" }));

    return h("div", { class: "community-form" },
      textarea,
      preview,
      h("div", { class: "community-tools" },
        h("button", {
          class: "community-tool", type: "button", title: "表情",
          onClick: () => { emojiTray.hidden = !emojiTray.hidden; },
        }, h("span", { text: "☺" })),
        h("button", {
          class: "community-tool", type: "button", title: "图片",
          onClick: () => file.click(),
        }, icon("image")),
        h("span", { class: "community-tip", text: "链接、二维码、广告会被折叠；图片会自动检测二维码" }),
        submit
      ),
      emojiTray,
      file
    );
  }

  return root;
}

export function hotSection(ctx) {
  if (document.querySelector('meta[name="community"][content="offline"]')) return document.createDocumentFragment();
  const root = h("section", { class: "hot-section" },
    h("div", { class: "hot-head" },
      h("div", null,
        h("div", { class: "eyebrow", text: "TODAY'S HOT · 408" }),
        h("h3", { text: "今日热点" })
      ),
      h("span", { class: "hot-sub", text: "按收藏、点赞与讨论热度排序" })
    ),
    h("div", { class: "hot-grid" }, h("p", { class: "community-empty", text: "正在计算热度…" }))
  );
  const grid = root.querySelector(".hot-grid");
  ctx.api.communityHot(3).then((data) => {
    const items = data.items || [];
    grid.innerHTML = "";
    if (!items.length) {
      grid.appendChild(h("p", { class: "community-empty", text: "还没有讨论。去答题页留下第一条思路。" }));
      return;
    }
    items.forEach((item, index) => {
      grid.appendChild(h("a", {
        class: "hot-card",
        href: "#/quiz?" + new URLSearchParams({ qid: item.qid }).toString(),
      },
        h("span", { class: "hot-rank", text: String(index + 1).padStart(2, "0") }),
        h("div", { class: "hot-body" },
          h("b", { text: item.topic || "408 高频题" }),
          h("p", { text: item.stem || "" }),
          h("div", { class: "hot-meta" },
            h("span", { text: "♥ " + (item.likes || 0) }),
            h("span", { text: "☆ " + (item.favorites || 0) }),
            h("span", { text: "讨论 " + (item.comments || 0) })
          )
        )
      ));
    });
  }).catch((error) => {
    grid.innerHTML = "";
    grid.appendChild(h("p", { class: "community-empty", text: error.message || "热点暂时不可用" }));
  });
  return root;
}
