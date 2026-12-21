import {href} from "../journey.js";
/**
 * 408 上岸岛 · 错题档案
 * 版权声明：本项目全部代码、文案、题目与视觉设计版权归 罗天祥 所有。
 */

import {
  h, mount, icon, toast, modal, formatPercent, timeAgo, truncate,
} from "../ui.js?v=20261214a";

export async function render(view, ctx) {
  let status = ["mastered","unmastered"].includes(ctx.route.query.status)?ctx.route.query.status:"all";
  let subject = "all";
  let data = null;
  let profile = null;
  let meta = ctx.state.meta;
  const metaFresh = meta && !ctx.state.metaStale;
  let openSet = new Set();
  let drafts = new Map();
  let destroyed = false;
  let loading = false;

  if (!metaFresh) {
    meta = await ctx.api.meta();
    ctx.state.meta = meta;
    ctx.state.metaStale = false;
  }

  if(meta.subjects.some(item=>item.code===ctx.route.query.subject))subject=ctx.route.query.subject;
  const subjectColors = {};
  (meta.subjects || []).forEach((s) => { subjectColors[s.code] = s.color; });

  async function load() {
    loading = true;
    try {
      const cachedProfile = ctx.state.profile
        && ctx.state.profileAt
        && Date.now() - ctx.state.profileAt < 10000;
      const [book, prof] = await Promise.all([
        ctx.api.wrongbook({ status, subject }),
        cachedProfile ? Promise.resolve(ctx.state.profile) : ctx.api.profile(),
      ]);
      data = book;
      profile = prof;
      ctx.state.profile = prof;
      ctx.state.profileAt = Date.now();
      // 默认展开第一道待复盘错题，进入页面即可看到错因。
      if (openSet.size === 0) {
        const first = (data.entries || []).find((entry) => !entry.mastered);
        if (first) openSet.add(first.id);
      }
    } finally {
      loading = false;
    }
  }

  await load();

  function currentSubjectColor(name) {
    const subjectObj = (meta.subjects || []).find((s) => s.name === name);
    return subjectObj ? subjectObj.color : "var(--coral)";
  }

  function globalWrong() {
    if (profile && profile.wrong) return profile.wrong;
    if (status === "all" && subject === "all" && data) {
      return { total: data.total, mastered: data.mastered, unmastered: data.unmastered };
    }
    return { total: 0, mastered: 0, unmastered: 0 };
  }

  function hero() {
    const wrong = globalWrong();
    const total = wrong.total || 0;
    const mastered = wrong.mastered || 0;
    const rate = total ? mastered * 100 / total : 0;
    const dash = 2 * Math.PI * 26;
    return h("section", { class: "wrong-hero" },
      h("div", null,
        h("div", { class: "eyebrow", text: "MISTAKE ARCHIVE · 408" }),
        h("h1", { class: "wrong-hero__title" }, "错题档案"),
        h("p", { class: "wrong-hero__sub", text: "每一道错题按「错因分析 / 解题路径 / 考点定位 / 巩固建议」归档。复盘完成后标记为已掌握，并在后续练习中复查。" }),
        h("div", { class: "wrong-hero__counts" },
          h("div", { class: "wrong-count" }, h("b", { text: String(total) }), h("small", { text: "累计错题" })),
          h("div", { class: "wrong-count" }, h("b", { text: String(wrong.unmastered || 0), style: { color: "#e6a294" } }), h("small", { text: "待复盘" })),
          h("div", { class: "wrong-count" }, h("b", { text: String(mastered), style: { color: "#9fd3c4" } }), h("small", { text: "已掌握" }))
        )
      ),
      h("div", { class: "wrong-hero__panel" },
        h("div", null,
          h("h3", { text: "今日复盘目标" }),
          h("p", { text: "选择 2 道错题，先独立复述解题过程，再对照标准解析检查遗漏。" })
        ),
        h("div", { class: "wrong-recovery" },
          h("div", { class: "ring" },
            h("svg", { viewBox: "0 0 64 64" },
              h("circle", { class: "ring__track", cx: 32, cy: 32, r: 26 }),
              h("circle", {
                class: "ring__bar", cx: 32, cy: 32, r: 26,
                "stroke-dasharray": dash.toFixed(1),
                "stroke-dashoffset": (dash * (1 - rate / 100)).toFixed(1),
              })
            ),
            h("div", { class: "ring__label" }, h("b", { text: formatPercent(rate, 0) }), h("small", { text: "掌握率" }))
          ),
          h("div", null,
            h("p", { style: { "font-size": "11px", "font-weight": "600", color: "var(--paper-soft)" }, text: "复盘重点" }),
            h("small", { text: "同一类错误不重复出现，才算真正掌握。" })
          )
        ),
        h("button", {
          class: "btn btn--yellow", type: "button", style: { width: "100%" },
          onClick: () => {
            const entry = (data.entries || []).find((item) => !item.mastered);
            if (entry) openAndScroll(entry.id);
            else toast("当前没有待复盘错题，可先完成一组练习。", "info");
          },
        }, icon("target"), h("span", { text: "随机挑一道复盘" }))
      )
    );
  }

  function toolbar() {
    const tabs = [
      ["all", "全部"],
      ["unmastered", "待复盘"],
      ["mastered", "已掌握"],
    ];
    return h("div", { class: "wrong-toolbar" },
      h("div", { class: "wrong-toolbar__left" },
        h("div", { class: "tabs" },
          tabs.map(([key, label]) =>
            h("button", {
              class: "tabs__item" + (status === key ? " active" : ""),
              type: "button",
              onClick: () => { status = key; refresh(); },
            }, label)
          )
        ),
        h("select", {
          class: "select", style: { width: "auto", "min-width": "120px" },
          "aria-label": "按科目筛选",
          value: subject,
          onChange: (event) => { subject = event.target.value; refresh(); },
        },
          h("option", { value: "all", text: "全部科目" }),
          (meta.subjects || []).map((s) => h("option", { value: s.code, text: s.name }))
        )
      ),
      h("div", { style: { display: "flex", gap: "8px", "flex-wrap": "wrap" } },
        h("button", {
          class: "btn btn--sm btn--ghost", type: "button",
          onClick: () => {
            const allIds = (data.entries || []).map((entry) => entry.id);
            const allOpen = allIds.every((id) => openSet.has(id));
            if (allOpen) openSet.clear();
            else allIds.forEach((id) => openSet.add(id));
            paint();
          },
        }, icon("chevron"), h("span", { text: "展开 / 收起" })),
        h("a", { class: "btn btn--sm btn--primary", href: href("quiz",{mode:"weak",count:8,subject:subject==="all"?null:subject,back:location.hash}) },
          icon("zap"), h("span", { text: "针对弱项再练 8 题" }))
      )
    );
  }

  function diagnosisBlock(kind, label, iconName, text, extra) {
    return h("div", { class: "diag-block diag-block--" + kind },
      h("div", { class: "diag-block__label" }, icon(iconName), h("span", { text: label })),
      h("p", { text }),
      extra || null
    );
  }

  function wrongCard(entry, number) {
    const q = entry.question;
    const diagnosis = entry.diagnosis || {};
    const open = openSet.has(entry.id);
    const note = drafts.has(entry.id) ? drafts.get(entry.id) : entry.note || "";
    const head = h("div", {
      class: "wrong-card__head",
      role: "button",
      tabindex: "0",
      "aria-expanded": String(open),
      onClick: () => toggle(entry.id),
      onKeydown: (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          toggle(entry.id);
        }
      },
    },
      h("div", { class: "wrong-card__num", text: String(number).padStart(2, "0") }),
      h("div", { class: "wrong-card__main" },
        h("div", { class: "wrong-card__meta" },
          h("span", { class: "chip", style: { "border-color": currentSubjectColor(q.subjectName), background: "rgba(255,255,255,0.38)" }, text: q.subjectName }),
          h("span", { class: "chip", text: q.topicTitle }),
          h("span", { class: "chip chip--outline", text: q.source })
        ),
        h("p", { class: "wrong-card__stem", text: q.stem }),
        h("div", { class: "wrong-card__sub" },
          h("span", { text: "错 " + entry.wrongCount + " 次" }),
          h("span", { text: "最近 " + timeAgo(entry.lastWrongAt) }),
          h("span", { text: "本题用时 " + entry.seconds + "s" }),
          entry.mastered ? h("span", { style: { color: "#0f8a71" }, text: "已掌握" }) : h("span", { style: { color: "var(--coral-deep)" }, text: "待复盘" })
        )
      ),
      h("div", { class: "wrong-card__toggle" }, icon("chevron"))
    );

    const body = h("div", { class: "wrong-card__body" },
      h("div", { class: "wrong-card__answer-row" },
        h("div", { class: "wrong-card__answer wrong-card__answer--wrong" },
          h("b", { text: "×" }),
          h("span", null, "作答选择 " + ["A", "B", "C", "D"][entry.selected] + "「" + entry.selectedText + "」")
        ),
        h("div", { class: "wrong-card__answer wrong-card__answer--right" },
          h("b", { text: "✓" }),
          h("span", null, "正确答案 " + ["A", "B", "C", "D"][entry.answer] + "「" + entry.correctText + "」")
        )
      ),
      h("div", { class: "diagnosis-grid" },
        diagnosisBlock("why", "错因分析", "target", diagnosis.why),
        diagnosisBlock("think", "解题路径", "quill", diagnosis.think),
        h("div", { class: "diag-block diag-block--point" },
          h("div", { class: "diag-block__label" }, icon("grid"), h("span", { text: "考点定位" })),
          h("p", { text: diagnosis.point }),
          diagnosis.topicSummary ? h("p", { style: { "margin-top": "5px", color: "var(--muted)", "font-size": "10px" }, text: diagnosis.topicSummary }) : null
        ),
        h("div", { class: "diag-block diag-block--master" },
          h("div", { class: "diag-block__label" }, icon("heart"), h("span", { text: "巩固建议" })),
          h("p", { text: diagnosis.action }),
          h("p", { style: { "margin-top": "6px" }, text: "知识要点：" + (diagnosis.memory || q.memory) }),
          diagnosis.mustKnow && diagnosis.mustKnow.length
            ? h("ul", { class: "must-know-list" }, diagnosis.mustKnow.map((text) => h("li", { text })))
            : null
        )
      ),
      h("details", { class: "wrong-answer-explain", style: { "margin-top": "11px" } },
        h("summary", { class: "small", style: { cursor: "pointer", "font-weight": "800" }, text: "展开完整解析与来源" }),
        h("p", { style: { "margin-top": "8px", color: "var(--ink-2)", "font-size": "11px", "line-height": "1.7" }, text: q.explanation }),
        h("p", { class: "small muted", style: { "margin-top": "5px" }, text: q.source + " · 标签：" + (q.tags || []).join(" / ") })
      ),
      h("div", { class: "wrong-note" },
        h("div", { class: "wrong-note__head" },
          h("span", { text: "我当时在想什么？（可选，写给自己看）" }),
          h("em", { id: "noteCount-" + entry.id, text: note.length + " / 500" })
        ),
        h("textarea", {
          class: "textarea",
          placeholder: "例：我把“最多”看成了“最少”；下次先圈限定词，再动笔。",
          maxlength: "500",
          id: "note-" + entry.id,
          text: note,
          onInput: (event) => {
            drafts.set(entry.id, event.target.value);
            const count = document.getElementById("noteCount-" + entry.id);
            if (count) count.textContent = event.target.value.length + " / 500";
          },
        })
      ),
      h("div", { class: "wrong-actions" },
        h("button", {
          class: "btn btn--sm btn--ghost", type: "button",
          onClick: () => { location.hash=href("quiz",{qid:entry.id,count:1,mode:"wrong",back:location.hash}); },
        }, icon("refresh"), h("span", { text: "重做这道" })),
        h("button", {
          class: "btn btn--sm btn--ghost", type: "button",
          onClick: () => saveNote(entry),
        }, icon("quill"), h("span", { text: "保存笔记" })),
        h("button", {
          class: "btn btn--sm " + (entry.mastered ? "btn--ghost" : "btn--coral"),
          type: "button",
          onClick: () => toggleMaster(entry),
        }, icon(entry.mastered ? "refresh" : "check"),
        h("span", { text: entry.mastered ? "重新标记待复盘" : "标记为已掌握" }))
      )
    );

    return h("article", { class: "wrong-card" + (open ? " open" : "") + (entry.mastered ? " wrong-card--mastered" : ""), id: "wrong-" + entry.id }, head, body);
  }

  function listSection() {
    const entries = data.entries || [];
    if (!entries.length) {
      const empty = status === "all" && subject === "all"
        ? h("div", { class: "empty-state" },
          h("div", { class: "empty-state__icon", text: "🛌" }),
          h("h3", { text: "当前没有待复盘错题" }),
          h("p", { text: "当前没有待复盘错题。可先完成一组练习，系统会自动归档错题。" }),
          h("a", { class: "btn btn--primary", href: "#/study" }, icon("play"), h("span", { text: "去考点图谱" }))
        )
        : h("div", { class: "empty-state" },
          h("div", { class: "empty-state__icon", text: "🔎" }),
          h("h3", { text: "这个筛选条件下没有错题" }),
          h("p", { text: "换个科目或状态看看，别让错题偷偷溜走。" }),
          h("button", { class: "btn btn--primary", type: "button", onClick: () => {
            status = "all";
            subject = "all";
            refresh();
          } }, icon("refresh"), h("span", { text: "重置筛选" }))
        );
      return empty;
    }
    return h("div", { class: "wrong-list" }, entries.map((entry, i) => wrongCard(entry, i + 1)));
  }

  function body() {
    return h("div", { class: "wrong-page" },
      h("a",{href:"#/review",class:"trail",text:"← 全部错题"}),
      hero(),
      toolbar(),
      loading ? h("div", { class: "skeleton", style: { height: "160px" } }) : listSection()
    );
  }

  function paint() {
    if (destroyed) return;
    mount(view, body());
  }

  function toggle(id) {
    if (openSet.has(id)) openSet.delete(id);
    else openSet.add(id);
    const card = document.getElementById("wrong-" + id);
    if (card) {
      card.classList.toggle("open");
      const head = card.querySelector(".wrong-card__head");
      if (head) head.setAttribute("aria-expanded", String(card.classList.contains("open")));
    }
  }

  function openAndScroll(id) {
    if (!openSet.has(id)) openSet.add(id);
    paint();
    const card = document.getElementById("wrong-" + id);
    if (card) {
      card.scrollIntoView({ behavior: "smooth", block: "start" });
      card.classList.add("open");
    }
  }

  async function saveNote(entry) {
    const textarea = document.getElementById("note-" + entry.id);
    const note = textarea ? textarea.value : drafts.get(entry.id) || "";
    try {
      await ctx.api.saveNote(entry.id, note);
      entry.note = note;
      drafts.delete(entry.id);
      toast("笔记已保存，下次复盘能看见。", "success");
    } catch (error) {
      toast(error.message, "error");
    }
  }

  async function toggleMaster(entry) {
    try {
      await ctx.api.masterWrong(entry.id, !entry.mastered);
      toast(entry.mastered ? "已重新标记为待复盘。" : "已标记为已掌握，建议隔天再复查一次。", "success");
      if (entry.mastered) {
        // ignore
      } else {
        openSet.delete(entry.id);
      }
      await load();
      paint();
      ctx.refreshProfile();
    } catch (error) {
      toast(error.message, "error");
    }
  }

  async function refresh() {
    ctx.replaceRoute(href("wrong",{status:status==="all"?null:status,subject:subject==="all"?null:subject}));
    paint();
    try {
      await load();
      paint();
    } catch (error) {
      toast(error.message, "error");
    }
  }

  paint();

  return {
    title: "错题档案",
    destroy() {
      destroyed = true;
    },
  };
}
