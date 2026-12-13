/**
 * 补给宇宙 · 通用空间运行时
 * 每个空间有自己的视觉皮肤、签到卡、段位和练习方式；进度只存本地。
 */
import { h, icon, toast, playTone } from "../ui.js?v=20261213a";
import { getSpace, categoryName } from "../spaces.js";

const STORE = "dsh408.space.";
const MODE_LABEL = {
  arena: "排位练习",
  words: "词义训练",
  formula: "公式直觉",
  timeline: "时间线",
  terminal: "终端排错",
  explore: "探索记录",
  ops: "行动简报",
  classic: "经典空间",
};

function todayKey() {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function dayNumber() {
  return Math.floor(Date.now() / 86400000);
}

function loadState(space) {
  const fallback = { xp: 0, solved: 0, correct: 0, streak: 0, lastSign: "", scenes: [], bestCombo: 0 };
  try {
    const raw = JSON.parse(localStorage.getItem(STORE + space.id) || "null");
    return Object.assign(fallback, raw || {});
  } catch (e) {
    return fallback;
  }
}

function saveState(space, state) {
  try { localStorage.setItem(STORE + space.id, JSON.stringify(state)); } catch (e) { /* ignore */ }
}

function rankOf(space, xp) {
  const list = space.ranks || [{ name: "新手", need: 0 }, { name: "熟练", need: 100 }];
  let current = list[0];
  let next = null;
  for (const item of list) {
    if (xp >= item.need) current = item;
    else { next = item; break; }
  }
  const floor = current.need || 0;
  const ceil = next ? next.need : Math.max(floor + 1, xp + 1);
  const pct = Math.max(0, Math.min(100, ((xp - floor) / Math.max(1, ceil - floor)) * 100));
  return { current, next, floor, ceil, pct };
}

function hashString(value) {
  let hash = 0;
  for (let i = 0; i < value.length; i++) hash = (hash * 31 + value.charCodeAt(i)) | 0;
  return Math.abs(hash);
}

function sceneFor(space, state) {
  const pool = space.scenes || [
    { name: "今日补给", line: "慢一点，也是在向前。", glyph: space.glyph },
  ];
  const day = dayNumber();
  const index = (day + hashString(space.id)) % pool.length;
  return { ...pool[index], index };
}

export async function render(view, ctx) {
  const space = getSpace(ctx.route.query.id || "");
  if (!space) {
    view.innerHTML = "";
    view.appendChild(h("div", { class: "card", style: { "max-width": "620px", margin: "60px auto", "text-align": "center" } },
      h("h2", { text: "这个宇宙还没有被点亮" }),
      h("p", { class: "section-sub", text: "回到补给宇宙，重新选择一个空间。" }),
      h("a", { class: "btn btn--primary", href: "#/hub", style: { "margin-top": "18px" } }, "回到大厅")
    ));
    return { title: "未找到空间" };
  }

  const state = loadState(space);
  let index = Math.min(state.solved || 0, (space.questions || []).length - 1);
  if (index < 0) index = 0;
  let selected = -1;
  let answered = false;
  let combo = 0;
  let sessionCorrect = 0;
  let sessionCount = 0;

  const mode = space.mode || "timeline";
  const shell = h("div", {
    class: "space-page space-mode-" + mode,
    style: {
      "--space": space.accent,
      "--space-deep": space.accent2 || "#13202a",
    },
  });

  const rankBar = h("span", { class: "space-rank__bar" });
  const rankText = h("b", { class: "space-rank__name" });
  const rankNext = h("small", { class: "space-rank__next" });
  const xpText = h("span", { class: "space-rank__xp" });
  const signButton = h("button", { class: "btn btn--primary", type: "button", onClick: () => signToday() });
  const sceneCard = h("div", { class: "space-scene" });
  const sceneCollection = h("div", { class: "space-scenes" });
  const practice = h("div", { class: "space-practice" });

  function persist() {
    saveState(space, state);
  }

  function signToday() {
    const today = todayKey();
    if (state.lastSign === today) {
      toast("今天已经签过了，明天再来。", "info");
      return;
    }
    const scene = sceneFor(space, state);
    const yesterday = new Date(Date.now() - 86400000);
    const yKey = yesterday.getFullYear() + "-" + String(yesterday.getMonth() + 1).padStart(2, "0") + "-" + String(yesterday.getDate()).padStart(2, "0");
    state.streak = state.lastSign === yKey ? (state.streak || 0) + 1 : 1;
    state.lastSign = today;
    if (!state.scenes.includes(scene.index)) state.scenes.push(scene.index);
    state.xp = (state.xp || 0) + 8;
    persist();
    playTone("sign");
    paint();
    toast("今日补给已收入图鉴 +8 XP", "success");
  }

  function signScene() {
    const today = state.lastSign === todayKey();
    return today ? sceneFor(space, state) : null;
  }

  function paintRank() {
    const rank = rankOf(space, state.xp || 0);
    rankText.textContent = rank.current.name;
    rankNext.textContent = rank.next ? ("下一阶 · " + rank.next.name) : "已到当前最高阶";
    xpText.textContent = (state.xp || 0) + " XP";
    rankBar.style.width = rank.pct + "%";
  }

  function paintScene() {
    const signed = state.lastSign === todayKey();
    const scene = signScene() || (space.scenes && space.scenes[0]) || { name: "等待开启", line: "签下今天的第一笔。", glyph: space.glyph };
    sceneCard.innerHTML = "";
    sceneCard.classList.toggle("is-signed", signed);
    sceneCard.appendChild(h("div", { class: "space-scene__sky" },
      h("span", { class: "space-scene__glyph", text: scene.glyph }),
      h("span", { class: "space-scene__no", text: "S" + String((scene.index || 0) + 1).padStart(2, "0") }),
      h("span", { class: "space-scene__season", text: signed ? "TODAY · SIGNED" : "TODAY · OPEN" })
    ));
    sceneCard.appendChild(h("div", { class: "space-scene__body" },
      h("small", { text: signed ? "今日签 · 已收下" : "今日签 · 待开启" }),
      h("h3", { text: scene.name }),
      h("p", { text: scene.line })
    ));
    signButton.innerHTML = "";
    signButton.appendChild(icon(signed ? "check" : "spark"));
    signButton.appendChild(h("span", { text: signed ? "今天已签 · 明天再来" : "抽取今日补给" }));
    signButton.disabled = signed;

    sceneCollection.innerHTML = "";
    (space.scenes || []).forEach((item, sceneIndex) => {
      const got = state.scenes.includes(sceneIndex);
      sceneCollection.appendChild(h("div", {
        class: "space-scene-mini" + (got ? " is-got" : ""),
        title: got ? item.line : "尚未收入图鉴",
      },
        h("span", { text: got ? item.glyph : "?" }),
        h("small", { text: got ? item.name : "未收集" })
      ));
    });
  }

  function optionLetter(i) {
    return String.fromCharCode(65 + i);
  }

  function paintPractice() {
    practice.innerHTML = "";
    const list = space.questions || [];
    if (!list.length) {
      practice.appendChild(h("p", { class: "space-empty", text: "这个空间的题库还在整理。" }));
      return;
    }
    if (index >= list.length) index = 0;
    const q = list[index];
    const rank = rankOf(space, state.xp || 0);
    const progress = ((index + (answered ? 1 : 0)) / list.length) * 100;

    practice.appendChild(h("div", { class: "space-practice__head" },
      h("div", null,
        h("div", { class: "eyebrow", text: MODE_LABEL[mode] || "练习" }),
        h("div", { class: "space-practice__meta" },
          h("span", { text: (q.topic || "综合") }),
          h("span", { text: "第 " + (index + 1) + " / " + list.length + " 题" }),
          combo > 1 ? h("span", { class: "space-combo", text: "COMBO ×" + combo }) : null
        )
      ),
      h("div", { class: "space-rank" },
        h("span", { class: "space-rank__label", text: rank.current.name }),
        rankBar,
        h("small", { text: state.xp + " XP" })
      )
    ));

    practice.appendChild(h("div", { class: "space-progress" }, h("span", { style: { width: progress + "%" } })));

    const questionBox = h("div", { class: "space-question" });
    if (mode === "words" && q.word) {
      questionBox.appendChild(h("div", { class: "space-word" },
        h("span", { class: "space-word__eyebrow", text: "WORD OF THE MOMENT" }),
        h("b", { text: q.word }),
        h("small", { text: q.phonetic || "语境 · 搭配 · 词义" })
      ));
    }
    if (mode === "formula") {
      questionBox.appendChild(h("div", { class: "space-formula-mark", text: "ƒ(x)" }));
    }
    if (mode === "terminal") {
      questionBox.appendChild(h("div", { class: "space-terminal-bar" },
        h("span", { text: "C:\\study>" }),
        h("small", { text: "排查模式 / 只读" })
      ));
    }
    questionBox.appendChild(h("h2", { class: "space-question__stem", text: q.q }));

    const options = h("div", { class: "space-options" });
    (q.options || []).forEach((text, i) => {
      const correct = i === q.answer;
      const button = h("button", {
        class: "space-option" + (answered && correct ? " is-correct" : "") + (answered && selected === i && !correct ? " is-wrong" : ""),
        type: "button",
        disabled: answered,
        onClick: () => choose(i),
      },
        h("span", { class: "space-option__letter", text: optionLetter(i) }),
        h("span", { class: "space-option__text", text })
      );
      options.appendChild(button);
    });
    questionBox.appendChild(options);

    if (answered) {
      const correct = selected === q.answer;
      questionBox.appendChild(h("div", { class: "space-explain" + (correct ? " is-correct" : " is-wrong") },
        h("div", { class: "space-explain__title" },
          icon(correct ? "check" : "info"),
          h("b", { text: correct ? "判断正确" : "再看一遍" }),
          h("span", { text: correct ? "+" + (10 + Math.min(10, combo * 2)) + " XP" : "不进连击" })
        ),
        h("p", { text: q.explain || "回到题目关键词，先排除明显不符合的选项。" })
      ));
    }

    practice.appendChild(questionBox);
    practice.appendChild(h("div", { class: "space-practice__foot" },
      h("button", { class: "space-link", type: "button", onClick: resetProgress }, icon("refresh"), h("span", { text: "重置本地进度" })),
      answered ? h("button", { class: "btn btn--primary", type: "button", onClick: nextQuestion },
        h("span", { text: index === list.length - 1 ? "再来一轮" : "下一题" }), icon("arrow-right"))
        : h("span", { class: "space-hint", text: "选择一个答案，题解会立即出现。" })
    ));
  }

  function choose(i) {
    if (answered) return;
    const q = (space.questions || [])[index];
    if (!q) return;
    selected = i;
    answered = true;
    const correct = i === q.answer;
    sessionCount++;
    if (correct) {
      sessionCorrect++;
      combo++;
      const gain = 10 + Math.min(10, combo * 2);
      state.xp = (state.xp || 0) + gain;
      state.correct = (state.correct || 0) + 1;
      state.bestCombo = Math.max(state.bestCombo || 0, combo);
      playTone("correct");
    } else {
      combo = 0;
      playTone("wrong");
    }
    state.solved = Math.max(state.solved || 0, index + 1);
    persist();
    paint();
  }

  function nextQuestion() {
    const list = space.questions || [];
    if (!list.length) return;
    if (index >= list.length - 1) {
      toast("一轮结束。换个空间，或再来一轮。", "success");
      index = 0;
    } else {
      index++;
    }
    selected = -1;
    answered = false;
    combo = 0;
    persist();
    paint();
  }

  function resetProgress() {
    if (!window.confirm("只重置这个空间的本地 XP、连击和签到图鉴？")) return;
    state.xp = 0; state.solved = 0; state.correct = 0; state.streak = 0;
    state.lastSign = ""; state.scenes = []; state.bestCombo = 0;
    index = 0; selected = -1; answered = false; combo = 0;
    persist();
    paint();
    toast("这个空间的本地进度已清空。", "info");
  }

  function paint() {
    paintRank();
    paintScene();
    paintPractice();
  }

  // 空间头部
  shell.appendChild(h("div", { class: "space-crumb" },
    h("a", { href: "#/hub" }, icon("arrow-left"), h("span", { text: "补给宇宙" })),
    h("span", { class: "space-crumb__slash", text: "/" }),
    h("span", { text: categoryName(space.category) }),
    h("span", { class: "space-crumb__slash", text: "/" }),
    h("b", { text: space.name })
  ));

  shell.appendChild(h("header", { class: "space-hero" },
    h("div", { class: "space-hero__mark", "aria-hidden": "true" },
      h("span", { text: space.glyph }),
      h("small", { text: space.en })
    ),
    h("div", { class: "space-hero__copy" },
      h("div", { class: "eyebrow", text: space.badge + " · " + space.en }),
      h("h1", { text: space.name }),
      h("p", { text: space.desc }),
      h("div", { class: "space-hero__meta" },
        h("span", null, icon("star"), h("b", { text: String(state.xp || 0) }), " XP"),
        h("span", null, icon("flame"), h("b", { text: String(state.streak || 0) }), " 天"),
        h("span", null, icon("target"), h("b", { text: String(state.correct || 0) }), " 题答对")
      )
    ),
    h("div", { class: "space-hero__rank" },
      h("small", { text: "当前阶位" }),
      rankText,
      rankNext,
      xpText
    )
  ));

  shell.appendChild(h("div", { class: "space-layout" },
    h("section", { class: "space-signin panel" },
      h("div", { class: "space-panel-head" },
        h("div", null,
          h("div", { class: "eyebrow", text: "DAILY SUPPLY" }),
          h("h2", { class: "section-title", text: "今日补给" })
        ),
        h("span", { class: "space-pill", text: "连续 " + (state.streak || 0) + " 天" })
      ),
      sceneCard,
      signButton,
      h("div", { class: "space-collection-head" },
        h("span", { text: "空间图鉴" }),
        h("small", { text: state.scenes.length + " / " + (space.scenes || []).length })
      ),
      sceneCollection,
      h("p", { class: "space-footnote", text: space.note || "本地签到只保存在这台设备。" })
    ),
    h("section", { class: "space-play panel" }, practice)
  ));

  shell.appendChild(h("div", { class: "space-bottom-note" },
    h("span", { text: "本空间为独立玩法；408 的服务器题库、错题和讨论区不受影响。" }),
    h("a", { href: "#/hub" }, "换一个宇宙 ", icon("arrow-right"))
  ));

  view.innerHTML = "";
  view.appendChild(shell);
  paint();

  return {
    title: space.name,
    destroy() {},
  };
}
