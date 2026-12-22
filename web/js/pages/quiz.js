import {safeBack} from "../journey.js";
/**
 * 408 上岸岛 · 答题舱
 * 版权声明：本项目全部代码、文案、题目与视觉设计版权归 罗天祥 所有。
 */

import {
  h, mount, icon, toast, confetti, playTone, formatPercent, formatSeconds,
  confirmDialog, modal, letter, truncate, timeAgo,
} from "../ui.js?v=20261214a";
import { communityPanel } from "../community.js?v=17b";

const KEY_LETTER = { a: 0, b: 1, c: 2, d: 3, A: 0, B: 1, C: 2, D: 3 };

export async function render(view, ctx) {
  const query = ctx.route.query || {};
  const studyLink=safeBack(query.back,query.mode==="wrong"?"#/wrong":"#/study"+(query.subject?"?subject="+encodeURIComponent(query.subject):""));
  const returnLabel=studyLink.startsWith("#/library?book=")?"回知识库":studyLink.startsWith("#/wrong")?"回错题本":studyLink.startsWith("#/profile")?"回学习记录":studyLink.startsWith("#/signin")?"回分科页面":"回考点清单";
  const params = {
    subject: query.subject || "",
    topic: query.topic || "",
    count: query.count || "8",
    mode: query.mode || "random",
    original: query.original || "",
    qid: query.qid || "",
  };

  let destroyed = false;
  let data = await ctx.api.quiz(params);
  let questions = data.questions || [];
  let index = 0;
  let selected = null;
  let submitted = false;
  let feedback = null;
  let busy = false;
  let finished = false;
  let answers = [];
  let combo = 0;
  let maxCombo = 0;
  let sessionStart = performance.now();
  let questionStart = performance.now();
  let totalSeconds = 0;
  let lastResult = null;
  let sessionDone = false;
  let timerId = null;
  let profile = null;

  let meta = ctx.state.meta;

  function findTopicMeta(metaData, topicId) {
    if (!metaData || !topicId) return null;
    for (const subject of metaData.subjects || []) {
      for (const topic of subject.topics || []) {
        if (topic.id === topicId) return topic;
      }
    }
    return null;
  }

  function totalProgress() {
    return { done: answers.length, total: questions.length };
  }

  function question() {
    return questions[index];
  }

  function currentSeconds() {
    return Math.max(1, Math.round((performance.now() - questionStart) / 1000));
  }

  function totalElapsed() {
    return Math.max(0, Math.round((performance.now() - sessionStart) / 1000));
  }

  function guard() {
    if (finished || answers.length === 0) return true;
    return confirmDialog({
      title: "要先离开吗？",
      message: "已提交的答案会保留。离开后，这组练习就结束了。",
      confirmText: "离开",
      cancelText: "继续答题",
      danger: true,
    });
  }

  ctx.setGuard(guard);

  function back() {
    if (finished) {
      location.hash = studyLink;
      return;
    }
    confirmDialog({
      title: "提前交卷？",
      message: "已经答过的题会记录，但这一组不会计入完成。",
      confirmText: "交卷离开",
      cancelText: "再答一会",
      danger: true,
    }).then((ok) => {
      if (ok) {
        ctx.setGuard(null);
        location.hash = studyLink;
      }
    });
  }

  function head() {
    const q = question();
    const subjectName = q ? q.subjectName : "408";
    const topicTitle = q ? q.topicTitle : "随机练习";
    return h("div", { class: "quiz-top" },
      h("button", { class: "quiz-top__back", type: "button", onClick: back, "aria-label": "退出答题" }, icon("arrow-left")),
      h("div", { class: "quiz-top__meta" },
        h("b", { text: topicTitle }),
        h("small", { text: subjectName + " · " + (q && q.source ? q.source : "408 高频考点") })
      ),
      h("div", { class: "quiz-top__spacer" }),
      h("span", { class: "quiz-combo" + (combo >= 3 ? " is-hot" : ""), title: "当前连对" },
        icon("flame"), h("span", { text: "连续答对 " + combo })
      ),
      h("span", { class: "quiz-timer", id: "quizTimer" },
        icon("clock"), h("span", { text: formatSeconds(totalElapsed()) })
      )
    );
  }

  function progressBar() {
    return h("div", { class: "quiz-progress", "aria-label": "本组进度" },
      questions.map((q, i) => {
        const answer = answers[i];
        let className = "quiz-progress__seg";
        if (answer) className += answer.correct ? " done" : " wrong";
        else if (i === index) className += " current";
        return h("div", { class: className, title: "第 " + (i + 1) + " 题" },
          h("span", { style: { width: answer || i === index ? "100%" : "0" } })
        );
      })
    );
  }

  function sourceChips(q) {
    return h("div", { class: "question-source" },
      h("span", { class: "question-number" },
        h("b", { text: String(index + 1).padStart(2, "0") }),
        h("span", { text: " / " + String(questions.length).padStart(2, "0") })
      ),
      q.original
        ? h("span", { class: "chip chip--coral", text: "真题母题" })
        : h("button", {
          class: "chip chip--blue chip--link",
          type: "button",
          title: "用同考点再练一组变式",
          onClick: () => {
            if (!q.topic) return;
            location.hash = "#/quiz?topic=" + encodeURIComponent(q.topic) + "&count=4&back="+encodeURIComponent(studyLink);
          },
        }, h("span", { text: "举一反三" }), h("span", { class: "chip__arrow", text: "↗" })),
      h("span", { class: "chip", text: q.source || (q.year + " · 408 高频") }),
      h("span", { class: "chip chip--outline", text: "难度 " + "●".repeat(q.difficulty || 3) + "○".repeat(Math.max(0, 5 - (q.difficulty || 3))) }),
      h("span", { class: "chip", text: "建议 " + q.seconds + "s" })
    );
  }

  function optionButton(q, option, optionIndex) {
    const isSelected = selected === optionIndex;
    let className = "option";
    if (submitted) {
      if (optionIndex === feedback.answer) className += " is-correct";
      else if (optionIndex === selected) className += " is-wrong";
      else className += " is-dim";
    } else if (isSelected) {
      className += " is-selected";
    }
    const mark = h("span", { class: "option__mark" });
    if (submitted) {
      if (optionIndex === feedback.answer) mark.appendChild(icon("check"));
      else if (optionIndex === selected) mark.appendChild(icon("close"));
    }
    return h("button", {
      class: className,
      type: "button",
      disabled: submitted || busy,
      "aria-pressed": String(isSelected),
      onClick: () => {
        if (submitted || busy) return;
        selected = optionIndex;
        playTone("click");
        paint();
      },
    },
      h("span", { class: "option__letter", text: letter(optionIndex) }),
      h("span", { class: "option__text", text: option }),
      mark
    );
  }

  function feedbackPanel() {
    if (!submitted || !feedback) return null;
    const q = feedback.question;
    const correct = feedback.correct;
    const selectedText = q.options[feedback.selected] || "";
    const correctText = q.options[feedback.answer] || "";
    const noteBlocks = [
      h("div", { class: "note-block note-block--pitfall" },
        h("div", { class: "note-block__label" }, icon("target"), h("span", { text: "命题陷阱" })),
        h("p", { text: q.pitfall })
      ),
      h("div", { class: "note-block note-block--method" },
        h("div", { class: "note-block__label" }, icon("quill"), h("span", { text: "解题思路" })),
        h("p", { text: q.method })
      ),
      h("div", { class: "note-block note-block--memory" },
        h("div", { class: "note-block__label" }, icon("spark"), h("span", { text: "知识要点" })),
        h("p", { text: q.memory })
      ),
      h("div", { class: "note-block" },
        h("div", { class: "note-block__label" }, icon("grid"), h("span", { text: "考点坐标" })),
        h("p", { text: q.topicTitle + " · " + q.subjectName + " · " + (q.tags || []).join(" / ") })
      ),
      h("div", { class: "note-block note-block--wide" },
        h("div", { class: "note-block__label" }, icon("book"), h("span", { text: "标准解析" })),
        h("p", { text: q.explanation })
      ),
    ];
    return h("div", { class: "feedback" },
      h("div", { class: "feedback-banner feedback-banner--" + (correct ? "correct" : "wrong") },
        h("div", { class: "feedback-banner__icon" }, icon(correct ? "check" : "close")),
        h("div", null,
          h("h3", { text: correct ? comboMessage() : "本题作答有误，已归入错题档案" }),
          h("p", { text: correct
            ? "正确答案为 " + letter(feedback.answer) + "。本题的解题路径与知识要点已记录在下方。"
            : "本题选择 " + letter(feedback.selected) + "「" + truncate(selectedText, 50) + "」，正确答案为 " + letter(feedback.answer) + "「" + truncate(correctText, 50) + "」。请结合标准解析核对推导过程。" })
        ),
        h("span", { class: "feedback-banner__time", text: "用时 " + feedback.seconds + "s" })
      ),
      h("div", { class: "note-grid" }, noteBlocks),
      !correct ? h("div", { class: "master-suggest" },
        icon("notebook"),
        h("span", { text: "已归入错题档案，可在错题页查看错因分析、解题路径与巩固建议。" })
      ) : null,
      feedback.suggestMaster ? h("div", { class: "master-suggest" },
        icon("heart"),
        h("span", { text: "本题已连续答对，可在错题档案中标记为已掌握。" })
      ) : null,
      h("div", { class: "feedback-actions" },
        h("button", {
          class: "btn btn--primary", type: "button",
          onClick: next,
        }, icon(index === questions.length - 1 ? "trophy" : "arrow-right"),
        h("span", { text: index === questions.length - 1 ? "查看本组成绩" : "下一题" })),
        h("button", {
          class: "btn btn--ghost", type: "button",
          onClick: () => { ctx.setGuard(null); location.hash = "#/wrong"; },
        }, icon("notebook"), h("span", { text: "去错题本" }))
      )
    );
  }

  function comboMessage() {
    if (combo >= 10) return "连续答对 10 题";
    if (combo >= 5) return "连续答对 5 题";
    if (combo >= 3) return "连续答对 3 题";
    return "答对了";
  }

  function questionCard() {
    const q = question();
    return h("div", { class: "question-card" },
      sourceChips(q),
      h("h2", { class: "question-stem", text: q.stem }),
      h("div", { class: "options" },
        q.options.map((option, i) => optionButton(q, option, i))
      ),
      !submitted ? h("div", { class: "quiz-submit-row" },
        h("button", {
          class: "btn btn--primary", type: "button",
          disabled: selected === null || busy,
          onClick: submit,
        }, busy ? h("span", { class: "btn-loading" }) : icon("check"),
        h("span", { text: busy ? "正在核对…" : selected === null ? "先选一个答案" : "确认答案" })),
        h("span", { class: "quiz-submit-hint", text: "按 A/B/C/D 选择 · Enter 提交" })
      ) : null,
      feedbackPanel(),
      communityPanel(ctx, q.id)
    );
  }

  function side() {
    const q = question();
    const topicMeta = findTopicMeta(meta, q && q.topic);
    const done = answers.length;
    const correctCount = answers.filter((a) => a.correct).length;
    const acc = done ? correctCount * 100 / done : 0;
    return h("aside", { class: "quiz-side" },
      h("div", { class: "side-card" },
        h("h4", null, icon("target"), h("span", { text: "本组概览" })),
        h("div", { class: "side-stats" },
          h("div", { class: "side-stat" }, h("b", { text: String(done) + "/" + questions.length }), h("small", { text: "已作答" })),
          h("div", { class: "side-stat" }, h("b", { text: formatPercent(acc, 0) }), h("small", { text: "本组正确率" })),
          h("div", { class: "side-stat" }, h("b", { text: formatSeconds(totalElapsed()) }), h("small", { text: "本组用时" })),
          h("div", { class: "side-stat" }, h("b", { text: String(maxCombo) }), h("small", { text: "最高连续答对" }))
        ),
        h("p", { class: "side-tip", text: q.seconds ? "本题建议用时 " + q.seconds + " 秒；超时不影响判分，可继续核对思路。" : "" })
      ),
      h("div", { class: "side-card" },
        h("h4", null, icon("clock"), h("span", { text: "作答计时" })),
        h("div", { style: { display: "flex", "align-items": "baseline", gap: "6px", "margin-top": "8px" } },
          h("b", { id: "questionTimer", style: { "font-size": "28px", "font-weight": "900", "font-variant-numeric": "tabular-nums" }, text: formatSeconds(currentSeconds()) }),
          h("span", { class: "small muted", text: submitted ? "已停表" : "计时中" })
        ),
        h("div", { class: "keyboard-hints" },
          h("span", null, h("kbd", { class: "kbd", text: "A" }), "~", h("kbd", { class: "kbd", text: "D" }), " 选择"),
          h("span", null, h("kbd", { class: "kbd", text: "↵" }), " 提交 / 下一题")
        )
      ),
      q ? h("div", { class: "side-card" },
        h("h4", null, icon("book"), h("span", { text: "考点定位" })),
        h("div", { class: "side-topic", style: { "margin-top": "9px" } },
          h("b", { text: q.topicTitle }),
          h("p", { text: topicMeta && topicMeta.summary ? topicMeta.summary : "完成本题后，可回到考点图谱继续该专题的变式练习。" }),
          h("div", { class: "side-topic__tags" },
            (q.tags || []).map((tag) => h("span", { text: tag }))
          )
        ),
        topicMeta && topicMeta.mustKnow && topicMeta.mustKnow.length
          ? h("div", { style: { "margin-top": "10px" } },
            h("div", { class: "eyebrow", text: "CORE POINTS" }),
            h("ul", { class: "must-know-list", style: { "margin-top": "7px" } },
              topicMeta.mustKnow.slice(0, 3).map((text) => h("li", { text }))
            )
          )
          : null
      ) : null
    );
  }

  function page() {
    if (!questions.length) {
      return h("div", { class: "card", style: { "max-width": "700px", margin: "60px auto", "text-align": "center" } },
        h("div", { class: "summary-emoji", text: "—" }),
        h("h2", { text: "这一组没有题" }),
        h("p", { class: "section-sub", text: "可切换考点，或回到考点图谱开始一组随机练习。" }),
        h("div", { class: "summary-actions", style: { "margin-top": "18px" } },
          h("a", { class: "btn btn--primary", href: studyLink }, icon("grid"), h("span", { text: returnLabel }))
        )
      );
    }
    return h("div", { class: "quiz-page" },
      head(),
      progressBar(),
      h("div", { class: "quiz-grid" },
        h("section", {class:"work-sheet"}, questionCard()),
        side()
      )
    );
  }

  function paint() {
    if (destroyed) return;
    mount(view, page());
    updateTimers();
  }

  function updateTimers() {
    if (destroyed) return;
    const totalEl = document.getElementById("quizTimer");
    if (totalEl) {
      const span = totalEl.querySelector("span");
      if (span) span.textContent = formatSeconds(totalElapsed());
    }
    const questionEl = document.getElementById("questionTimer");
    if (questionEl && !submitted) questionEl.textContent = formatSeconds(currentSeconds());
  }

  async function submit() {
    if (selected === null || busy || submitted) return;
    busy = true;
    paint();
    const seconds = currentSeconds();
    try {
      const result = await ctx.api.answer({
        qid: question().id,
        choice: selected,
        seconds,
        combo,
      });
      totalSeconds += seconds;
      submitted = true;
      busy = false;
      feedback = result;
      lastResult = result;
      if (result.correct) {
        combo++;
        window.dispatchEvent(new Event("isles-correct"));
        maxCombo = Math.max(maxCombo, combo);
        playTone("correct");
        const rect = view.querySelector(".option.is-selected")?.getBoundingClientRect();
        if (!document.documentElement.hasAttribute("data-eco")) confetti(42, rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : {});
      } else {
        combo = 0;
        playTone("wrong");
      }
      answers.push({
        qid: question().id,
        choice: selected,
        correct: result.correct,
        seconds,
        answer: result.answer,
        stem: question().stem,
      });
      // 成绩变了：让考点页下次进入时重新拉 meta，段位页重新拉 profile。
      ctx.state.metaStale = true;
      ctx.state.profileAt = 0;
      paint();
      const feedbackEl = view.querySelector(".feedback");
      if (feedbackEl) {
        setTimeout(() => feedbackEl.scrollIntoView({ behavior: "smooth", block: "nearest" }), 80);
      }
      ctx.refreshProfile();
    } catch (error) {
      busy = false;
      toast(error.message, "error");
      paint();
    }
  }

  function next() {
    if (!submitted) return;
    if (index >= questions.length - 1) {
      finish();
      return;
    }
    index++;
    selected = null;
    submitted = false;
    feedback = null;
    questionStart = performance.now();
    paint();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function finish() {
    if (finished) return;
    finished = true;
    ctx.setGuard(null);
    if (timerId) clearInterval(timerId);
    const correctCount = answers.filter((a) => a.correct).length;
    const accuracy = answers.length ? correctCount * 100 / answers.length : 0;
    const avg = answers.length ? answers.reduce((sum, item) => sum + item.seconds, 0) / answers.length : 0;
    if (!sessionDone) {
      sessionDone = true;
      try {
        await ctx.api.completeSession({ total: answers.length, correct: correctCount, seconds: totalSeconds });
      } catch (error) {
        console.warn("记录本组完成状态失败：", error.message);
      }
    }
    try {
      profile = await ctx.api.profile();
      ctx.state.profile = profile;
      ctx.state.profileAt = Date.now();
    } catch (error) {
      profile = null;
    }
    paintSummary(accuracy, correctCount, avg);
    playTone(accuracy >= 60 ? "level" : "page");
    if (accuracy >= 80) confetti(120, { y: window.innerHeight * 0.4 });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function paintSummary(accuracy, correctCount, avg) {
    const wrongList = answers.filter((a) => !a.correct);
    const emoji = accuracy >= 90 ? "A+" : accuracy >= 70 ? "A" : accuracy >= 50 ? "B" : "C";
    const title = accuracy >= 90 ? "本组表现：优秀" : accuracy >= 70 ? "本组表现：良好" : accuracy >= 50 ? "本组表现：合格" : "本组表现：待加强";
    const rank = profile && profile.rank;
    const content = h("div", { class: "quiz-summary" },
      h("div", { class: "summary-emoji", text: emoji }),
      h("h2", { text: title }),
      h("p", { class: "quiz-summary__sub", text: "本组答对 " + correctCount + " / " + answers.length + " 题。错题已自动归档，并附错因分析、解题路径与巩固建议。" }),
      h("div", { class: "summary-stats" },
        h("div", { class: "summary-stat" }, h("b", { text: String(correctCount) + "/" + answers.length }), h("small", { text: "答对题数" })),
        h("div", { class: "summary-stat" }, h("b", { text: formatPercent(accuracy, 0) }), h("small", { text: "本组命中率" })),
        h("div", { class: "summary-stat" }, h("b", { text: formatSeconds(avg) }), h("small", { text: "平均每题" })),
        h("div", { class: "summary-stat" }, h("b", { text: String(maxCombo) }), h("small", { text: "最高连续" }))
      ),
      rank ? h("div", { class: "sticker", style: { "margin": "0 auto 16px", display: "inline-flex" }, text: "当前阶段：" + rank.tier }) : null,
      wrongList.length ? h("div", { class: "summary-wrong-list" },
        h("h4", { text: "本组错题（已归入错题档案）" }),
        wrongList.map((item) =>
          h("li", null,
            h("span", { text: truncate(item.stem, 78) }),
            h("span", { class: "muted", text: "正确答案 " + letter(item.answer) })
          )
        )
      ) : h("p", { class: "small", style: { color: "#0f8a71", "font-weight": "600", "margin-bottom": "18px" }, text: "本组全部答对。可前往学力报告查看研值变化。" }),
      h("div", { class: "summary-actions" },
        h("button", { class: "btn btn--primary", type: "button", onClick: restart },
          icon("refresh"), h("span", { text: "再练一组" })),
        h("a", { class: "btn btn--ghost", href: "#/wrong" }, icon("notebook"), h("span", { text: "错题档案" })),
        h("a", { class: "btn btn--ghost", href: "#/profile" }, icon("trophy"), h("span", { text: "学力报告" })),
        h("a", { class: "btn btn--ghost", href: studyLink }, icon("grid"), h("span", { text: returnLabel }))
      )
    );
    mount(view, h("div", { class: "quiz-page" }, content));
  }

  async function restart() {
    ctx.setGuard(null);
    const nextData = await ctx.api.quiz(params);
    data = nextData;
    questions = data.questions || [];
    index = 0;
    selected = null;
    submitted = false;
    feedback = null;
    busy = false;
    finished = false;
    answers = [];
    combo = 0;
    maxCombo = 0;
    totalSeconds = 0;
    sessionDone = false;
    questionStart = performance.now();
    sessionStart = performance.now();
    ctx.setGuard(guard);
    paint();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function onKey(event) {
    if (document.querySelector("#tide[open]")) return;
    if (destroyed) return;
    const tag = event.target && event.target.tagName;
    if (tag === "TEXTAREA" || tag === "INPUT" || tag === "SELECT") return;
    if (eventKeyMatches(event)) {
      const idx = KEY_LETTER[event.key];
      if (idx !== undefined) {
        if (!submitted && !busy) {
          selected = idx;
          paint();
        }
        event.preventDefault();
        return;
      }
      if (event.key === "Enter") {
        if (!submitted) {
          if (selected !== null) submit();
        } else {
          next();
        }
        event.preventDefault();
      }
    }
  }

  function eventKeyMatches(event) {
    return event.key && (event.key.length === 1 || event.key === "Enter");
  }

  window.addEventListener("keydown", onKey);
  const onBeforeUnload = (event) => {
    if (!finished && answers.length > 0) {
      event.preventDefault();
      event.returnValue = "";
    }
  };
  window.addEventListener("beforeunload", onBeforeUnload);
  timerId = setInterval(updateTimers, 300);

  paint();

  // 考点雷达需要的 meta 不阻塞答题首屏，等题目显示后再静默补充。
  if (!meta) {
    ctx.api.meta().then((data) => {
      meta = data;
      ctx.state.meta = data;
      ctx.state.metaStale = false;
      if (!destroyed) paint();
    }).catch(() => { /* 侧栏用默认文案即可 */ });
  }

  return {
    title: "答题",
    destroy() {
      destroyed = true;
      if (timerId) clearInterval(timerId);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("beforeunload", onBeforeUnload);
      ctx.setGuard(null);
    },
  };
}
