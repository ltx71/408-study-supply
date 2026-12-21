import {href} from "../journey.js";
import {tracks,trackNav} from "../paths.js?v=181";
/**
 * 408 上岸岛 · 考点图谱
 * 版权声明：本项目全部代码、文案、题目与视觉设计版权归 罗天祥 所有。
 */

import { h, mount, icon, toast, formatPercent, debounce } from "../ui.js?v=20261214a";
import { hotSection } from "../community.js?v=17b";

export async function render(view, ctx) {
  // 进入空间时不再预取 meta；从别的页面回来时也尽量复用缓存，
  // 只有答过题（metaStale）或第一次进来才重新拉 37KB。
  let meta = ctx.state.meta;
  if (!meta || ctx.state.metaStale) {
    meta = await ctx.api.meta();
    ctx.state.meta = meta;
    ctx.state.metaStale = false;
  }

  let subjectFilter = Object.hasOwn(tracks,ctx.route.query?.subject) ? ctx.route.query.subject : "all";
  let search = ctx.route.query.q||"";
  let sortByFrequency = ctx.route.query.order!=="default";
  let destroyed = false;

  const subjects = meta.subjects || [];
  const allTopics = subjects.flatMap((subject) =>
    (subject.topics || []).map((topic) => ({ ...topic, subjectColor: subject.color }))
  );

  function startQuiz(options) {
    const params = new URLSearchParams({back:currentUrl()});
    if(subjectFilter !== "all") params.set("subject",subjectFilter);
    Object.entries(options).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
    });
    location.hash = "#/quiz?" + params.toString();
  }

  function hero() {
    const answered = meta.totalAnswered || 0;
    const accuracy = meta.accuracy || 0;
    return h("section", { class: "study-hero" },
      h("div", { class: "study-hero__main" },
        h("span", { class: "eyebrow", text: "408 STUDY ATLAS" }),
        h("h2", { class: "study-hero__title" }, "四科综合练习"),
        h("p", { class: "study-hero__sub", text: "挑一个考点练四道题，或者从四科里随机抽八道。" }),
        h("div", { class: "study-hero__actions" },
          h("button", { class: "btn btn--yellow", type: "button", onClick: () => startQuiz({ mode: "random", count: 8 }) },
            icon("zap"), h("span", { text: "随机练习 8 题" })),
          h("button", { class: "btn btn--ghost", type: "button", onClick: () => startQuiz({ mode: "weak", count: 8 }) },
            icon("target"), h("span", { text: "再练薄弱题" }))
        )
      ),
      h("div", { class: "study-hero__stats" },
        h("div", { class: "hero-stat" }, h("b", { text: String(meta.totalTopics) }), h("small", { text: "高频专题" })),
        h("div", { class: "hero-stat" }, h("b", { text: String(meta.totalQuestions) }), h("small", { text: "题目总数" })),
        h("div", { class: "hero-stat" }, h("b", { text: String(answered) }), h("small", { text: "累计作答" })),
        h("div", { class: "hero-stat" }, h("b", { text: formatPercent(accuracy) }), h("small", { text: "当前正确率" }))
      )
    );
  }

  function filteredTopics() {
    let list = allTopics.slice();
    if (subjectFilter !== "all") list = list.filter((topic) => topic.subject === subjectFilter);
    if (search.trim()) {
      const keyword = search.trim().toLowerCase();
      list = list.filter((topic) => {
        const haystack = [
          topic.title,
          topic.summary,
          topic.subjectName,
          ...(topic.mustKnow || []),
          ...(topic.years || []).map(String),
        ].join(" ").toLowerCase();
        return haystack.includes(keyword);
      });
    }
    if (sortByFrequency) {
      list.sort((a, b) => (b.frequency || 0) - (a.frequency || 0) || b.answered - a.answered);
    }
    return list;
  }

  function frequencyStars(value) {
    const filled = Math.max(0, Math.min(5, Number(value) || 0));
    // 用文字星星代替 5 个 SVG：40 个考点 * 5 个图标 = 200 个节点，手机上省下来很可观。
    return h("span", { class: "topic-card__frequency", title: "高频指数 " + filled + "/5" },
      "★".repeat(filled) + "☆".repeat(5 - filled));
  }

  function topicCard(topic) {
    return h("article", { class: "topic-card", style: { "--subj": topic.subjectColor } },
      topic.wrongCount ? h("span", { class: "topic-card__wrong", text: "错题 " + topic.wrongCount }) : null,
      h("div", { class: "topic-card__top" },
        h("span", { class: "topic-card__subject", text: topic.subjectCode || topic.subjectName }),
        frequencyStars(topic.frequency)
      ),
      h("div", { class: "topic-card__years" },
        (topic.years || []).map((year) => h("span", { text: String(year) }))
      ),
      h("h3", { text: topic.title }),
      h("p", { class: "topic-card__summary", text: topic.summary }),
      h("div", { class: "topic-card__must" },
        (topic.mustKnow || []).slice(0, 2).map((text) => h("p", { text }))
      ),
      h("div", { class: "topic-card__bottom" },
        h("div", { class: "topic-card__progress" },
          h("div", { class: "progress" },
            h("div", { class: "progress__bar", style: { width: (topic.progress || 0) + "%" } })
          ),
          h("small", { text: topic.answered ? "已作答 " + topic.answered + " 次 · 正确率 " + formatPercent(topic.accuracy) : "4 道题 · 未练习" })
        )
      ),
      h("div", { class: "topic-card__bottom" },
        h("button", {
          class: "btn btn--sm btn--primary", type: "button",
          onClick: () => startQuiz({ topic: topic.id, count: 4, mode: "random" }),
        }, icon("play"), h("span", { text: "开练 4 题" })),
        h("button", {
          class: "btn btn--sm btn--ghost", type: "button",
          onClick: () => startQuiz({ topic: topic.id, count: 1, original: 1 }),
        }, icon("quill"), h("span", { text: "母题" }))
      )
    );
  }

  function topicGrid() {
    const list = filteredTopics();
    if (!list.length) {
      return h("div", { class: "empty-state" },
        h("div", { class: "empty-state__icon", text: "🔍" }),
        h("h3", { text: "没找到匹配的考点" }),
        h("p", { text: "换个词试试，比如“Cache”“PV”“TCP”“KMP”。" }),
        h("button", { class: "btn btn--primary", type: "button", onClick: () => {
          search = "";
          const input = document.getElementById("topicSearch");
          if (input) input.value = "";
          updateAll();
        } }, icon("refresh"), h("span", { text: "重置筛选" }))
      );
    }
    return h("div", { class: "topic-grid" }, list.map(topicCard));
  }

  function toolbar() {
    return h("div", { class: "study-toolbar" },
      h("div", { class: "study-filters" },
        h("button", { class: "filter-pill" + (subjectFilter === "all" ? " active" : ""), type: "button", onClick: () => { subjectFilter = "all"; updateAll(); } }, "全部"),
        subjects.map((subject) =>
          h("button", {
            class: "filter-pill" + (subjectFilter === subject.code ? " active" : ""),
            type: "button",
            onClick: () => { subjectFilter = subjectFilter === subject.code ? "all" : subject.code; updateAll(); },
          }, subject.name)
        )
      ),
      h("div", { style: { display: "flex", gap: "9px", "align-items": "center", "flex-wrap": "wrap" } },
        h("div", { class: "search-box" },
          icon("search"),
          h("input", {
            class: "input", id: "topicSearch", type: "search",
            placeholder: "搜考点 / 年份 / 关键词",
            value: search,
            "aria-label": "搜索考点",
            onInput: debounce((event) => {
              if(destroyed)return;
              search = event.target.value;
              ctx.replaceRoute(currentUrl());
              updateTopicsHost();
            }, 160),
          })
        ),
        h("button", {
          class: "filter-pill" + (sortByFrequency ? " active" : ""),
          type: "button",
          title: "切换排序",
          dataset: { sortPill: "1" },
          onClick: () => { sortByFrequency = !sortByFrequency; updateAll(); },
        }, sortByFrequency ? "高频优先 ↓" : "默认顺序")
      )
    );
  }

  function syncFilterPills() {
    view.querySelectorAll(".study-filters .filter-pill").forEach((pill, index) => {
      const key = index === 0 ? "all" : (subjects[index - 1] && subjects[index - 1].code);
      pill.classList.toggle("active", subjectFilter === key);
    });
    const sortPill = view.querySelector('[data-sort-pill="1"]');
    if (sortPill) {
      sortPill.classList.toggle("active", sortByFrequency);
      sortPill.textContent = sortByFrequency ? "高频优先 ↓" : "默认顺序";
    }
  }

  function updateTopicsHost() {
    view.querySelector("#pathCount").textContent=filteredTopics().length+" 个考点";
    const host = document.getElementById("topicGridHost");
    if (host) mount(host, topicGrid());
    const count = document.getElementById("topicCount");
    if (count) count.textContent = String(filteredTopics().length);
  }

  function updateSubjectsHost() {
    syncFilterPills();
  }

  function currentUrl(){
    return href("study",{subject:subjectFilter==="all"?null:subjectFilter,q:search,order:sortByFrequency?null:"default"});
  }
  function updateAll() {
    if (destroyed) return;
    // 只更新受影响的区域，避免每次筛选/排序都把 40 张考点卡整页重建。
    ctx.replaceRoute(currentUrl());
    mount(view.querySelector("#pathHost"),subjectFilter==="all"?hero():trackNav(h,subjectFilter));
    updateSubjectsHost();
    updateTopicsHost();
  }

  function body() {
    return h("div", { class: "study-page" },
      h("a",{class:"trail",href:"#/signin",text:"← 计算机 408"}),
      h("div",{id:"pathHost"}, subjectFilter === "all" ? hero() : trackNav(h,subjectFilter)),

      h("div", { class: "section-head", style: { "margin-bottom": "0" } },
        h("div", null,
          h("div", { class: "eyebrow", text: "ALL TOPICS" }),
          h("h2", { class: "section-title", style: { "margin-top": "6px" } },
            "考点清单"
          )
        ),
        h("span", { class:"chip",id:"pathCount",text: filteredTopics().length+" 个考点" })
      ),
      toolbar(),
      h("div", { id: "topicGridHost" }, topicGrid()),
      hotSection(ctx),
      h("p", { class: "small muted", style: { "margin-top": "18px", "text-align": "center" } },
        "题目均为 2020-2025 真题考点改编 + 原创变式；若发现争议，以 408 统考大纲与官方教材口径为准。")
    );
  }

  function paint() {
    mount(view, body());
  }

  paint();

  return {
    title: "考点图谱",
    destroy() {
      destroyed = true;
    },
  };
}
