/**
 * 408 上岸岛 · 学力报告 / 408 学力档案
 * 版权声明：本项目全部代码、文案、题目与视觉设计版权归 罗天祥 所有。
 */

import {
  h, mount, icon, toast, copyText, downloadBlob, formatPercent, formatSeconds,
  timeAgo, truncate, confirmDialog,
} from "../ui.js?v=20261214a";

const NS = "http://www.w3.org/2000/svg";

function svg(tag, attrs, ...children) {
  const el = document.createElementNS(NS, tag);
  if (attrs) {
    for (const [key, value] of Object.entries(attrs)) {
      if (value === null || value === undefined || value === false) continue;
      if (key === "class") el.setAttribute("class", value);
      else if (key === "text") el.textContent = value;
      else el.setAttribute(key, String(value));
    }
  }
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    if (child instanceof Node) el.appendChild(child);
  }
  return el;
}

export async function render(view, ctx) {
  // 进入空间时已经取过一份 profile（顶栏红点要用），刚打开段位页可以直接复用。
  const cached = ctx.state.profile;
  const fresh = cached && ctx.state.profileAt && Date.now() - ctx.state.profileAt < 5000;
  const profile = fresh ? cached : await ctx.api.profile();
  ctx.state.profile = profile;
  ctx.state.profileAt = Date.now();
  let destroyed = false;

  const rank = profile.rank || {};
  const personality = profile.personality || {};
  const stats = profile.stats || {};
  const dimensions = profile.dimensions || [];
  const subjects = profile.subjects || [];
  const badges = profile.badges || [];
  const advice = profile.advice || [];
  const recent = profile.recent || [];
  const sign = profile.sign || {};
  const wrong = profile.wrong || {};
  const tiers = rank.tiers || [];

  function scoreRing() {
    const radius = 55;
    const circumference = 2 * Math.PI * radius;
    const score = Math.max(0, Math.min(1000, Number(rank.score) || 0));
    const offset = circumference * (1 - score / 1000);
    return h("div", { class: "score-ring", "aria-label": "研值 " + score + " / 1000" },
      svg("svg", { viewBox: "0 0 130 130", "aria-hidden": "true" },
        svg("circle", { class: "score-ring__track", cx: 65, cy: 65, r: radius }),
        svg("circle", {
          class: "score-ring__bar", cx: 65, cy: 65, r: radius,
          "stroke-dasharray": circumference.toFixed(1),
          "stroke-dashoffset": offset.toFixed(1),
        })
      ),
      h("div", { class: "score-ring__label" },
        h("b", { text: String(score) }),
        h("small", { text: "研值 / 1000" })
      )
    );
  }

  function hero() {
    return h("section", { class: "report-hero" },
      h("div", { class: "report-head" },
        h("div", { class: "report-head__left" },
          h("div", { class: "eyebrow", text: "408 STUDY PROFILE · NO." + (profile.reportNo || "LTX-408") }),
          h("h1", { class: "report-title" }, "408 学力", h("em", { text: "档案" })),
          h("p", { class: "report-no", text: "检测对象：" + profile.user + " · 生成时间：" + new Date().toLocaleString("zh-CN") + " · 数据仅存本机" }),
          h("div", { class: "tier-badge" }, h("span", { text: rank.icon || "🫥" }), h("span", { text: rank.tier || "未定级" }))
        ),
        h("div", { class: "report-head__right" },
          scoreRing()
        )
      ),
      h("div", { class: "report-hero__body" },
        h("div", null,
          h("div", { class: "personality-title" },
            h("span", { text: personality.icon || "🦫" }),
            h("span", { text: personality.title || "408 萌新" })
          ),
          h("p", { class: "personality-sub", text: personality.subtitle || "刚开始，但已经在路上" }),
          h("p", { class: "personality-desc", text: personality.description || "完成更多练习后，这份档案会更贴近实际水平。" }),
          h("div", { class: "personality-meta" },
            h("span", { text: "强项：" + (personality.strongest || "待发现") }),
            h("span", { text: "短板：" + (personality.weakest || "待发现") }),
            h("span", { text: "学习时段：" + (personality.timeType || "均衡") }),
            h("span", { text: "命中率：" + formatPercent(stats.accuracy || 0) })
          ),
          h("p", { class: "report-quote", text: rank.tagline ? "“" + rank.tagline + "”" : "“先做起来，再谈天赋。”" })
        ),
        h("div", null,
          h("div", { class: "report-actions" },
            h("button", {
              class: "btn btn--yellow", type: "button",
              onClick: () => generateReport(),
            }, icon("download"), h("span", { text: "保存学力档案" })),
            h("button", {
              class: "btn btn--ghost", type: "button",
              onClick: async () => {
                const ok = await copyText(profile.shareText || "我在 408 上岸岛学习。");
                toast(ok ? "报告摘要已复制。" : "复制失败，请手动选择文本。", ok ? "success" : "error");
              },
            }, icon("share"), h("span", { text: "复制报告摘要" })),
            h("a", { class: "btn btn--ghost", href: "#/quiz?mode=weak&count=8&back=%23%2Fprofile" },
              icon("zap"), h("span", { text: "查看提升建议" }))
          )
        )
      )
    );
  }

  function radar() {
    const cx = 120;
    const cy = 120;
    const radius = 88;
    const values = dimensions.length
      ? dimensions.map((d) => Math.max(0, Math.min(100, Number(d.value) || 0)))
      : [0, 0, 0, 0, 0, 0];
    const labels = dimensions.length
      ? dimensions.map((d) => d.name)
      : ["命中率", "决断力", "知识广度", "学科均衡", "复盘力", "持久力"];
    const count = 6;
    const root = svg("svg", { class: "radar-svg", viewBox: "-30 -20 300 280", role: "img", "aria-label": "六维能力雷达图" });
    [0.25, 0.5, 0.75, 1].forEach((scale) => {
      root.appendChild(svg("polygon", {
        class: "radar-grid",
        points: Array.from({ length: count }, (_, i) => {
          const angle = -Math.PI / 2 + i * (Math.PI * 2 / count);
          return (cx + Math.cos(angle) * radius * scale).toFixed(1) + "," + (cy + Math.sin(angle) * radius * scale).toFixed(1);
        }).join(" "),
      }));
    });
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI / 2 + i * (Math.PI * 2 / count);
      root.appendChild(svg("line", {
        class: "radar-axis", x1: cx, y1: cy,
        x2: (cx + Math.cos(angle) * radius).toFixed(1),
        y2: (cy + Math.sin(angle) * radius).toFixed(1),
      }));
    }
    const points = values.map((value, i) => {
      const angle = -Math.PI / 2 + i * (Math.PI * 2 / count);
      const r = radius * value / 100;
      return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r];
    });
    root.appendChild(svg("polygon", {
      class: "radar-area",
      points: points.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" "),
    }));
    points.forEach((p, i) => {
      root.appendChild(svg("circle", { class: "radar-dot", cx: p[0].toFixed(1), cy: p[1].toFixed(1), r: 3 }));
      const angle = -Math.PI / 2 + i * (Math.PI * 2 / count);
      const lx = cx + Math.cos(angle) * (radius + 12);
      const ly = cy + Math.sin(angle) * (radius + 12);
      const anchor = lx > cx + 8 ? "start" : lx < cx - 8 ? "end" : "middle";
      root.appendChild(svg("text", {
        class: "radar-label", x: lx.toFixed(1), y: (ly + 3).toFixed(1), "text-anchor": anchor,
        text: labels[i] + " " + Math.round(values[i]),
      }));
    });
    return root;
  }

  function radarCard() {
    return h("div", { class: "card radar-card" },
      h("div", { class: "eyebrow", text: "CAPABILITY PROFILE" }),
      h("h3", { class: "section-title", style: { "font-size": "22px", "margin-top": "6px" }, text: "六维能力画像" }),
      h("p", { class: "section-sub", text: "不只看你对了多少题：准确、速度、广度、均衡、复盘和坚持，都是 408 的隐藏属性。" }),
      h("div", { class: "radar-wrap" },
        radar(),
        h("div", { class: "dimension-list" },
          dimensions.map((dimension) =>
            h("div", { class: "dimension-row" },
              h("b", { text: dimension.name }),
              h("div", { class: "progress" },
                h("div", { class: "progress__bar", style: { width: (dimension.value || 0) + "%" } })
              ),
              h("em", { text: String(dimension.value || 0) })
            )
          )
        )
      )
    );
  }

  function statsCard() {
    const items = [
      [stats.answered || 0, "累计答题"],
      [formatPercent(stats.accuracy || 0), "命中率"],
      [formatSeconds(stats.avgSeconds || 0), "平均每题"],
      [sign.streak || 0, "连续签到"],
      [wrong.mastered || 0, "错题掌握"],
      [sign.unlocked || 0, "图鉴收集"],
    ];
    return h("div", { class: "profile-stats" },
      items.map(([value, label]) =>
        h("div", { class: "profile-stat" },
          h("b", { text: String(value) }),
          h("small", { text: label })
        )
      )
    );
  }

  function subjectCard() {
    return h("div", { class: "card" },
      h("div", { class: "eyebrow", text: "SUBJECT BREAKDOWN" }),
      h("h3", { class: "section-title", style: { "font-size": "21px", "margin-top": "6px" }, text: "四科表现" }),
      h("div", { class: "subject-bars" },
        subjects.map((subject) =>
          h("div", { class: "subject-bar", style: { "--subj": subject.color } },
            h("div", { class: "subject-bar__head" },
              h("i"),
              h("span", { text: subject.name }),
              h("em", { text: subject.answered ? subject.correct + "/" + subject.answered + " · " + formatPercent(subject.accuracy) : "还没练过" })
            ),
            h("div", { class: "progress" },
              h("div", { class: "progress__bar", style: { width: (subject.answered ? subject.accuracy : 0) + "%" } })
            )
          )
        )
      )
    );
  }

  function tierCard() {
    return h("div", { class: "card" },
      h("div", { class: "eyebrow", text: "RANK ELEVATOR" }),
      h("h3", { class: "section-title", style: { "font-size": "21px", "margin-top": "6px" }, text: "阶段进程" }),
      h("div", { class: "tier-ladder" },
        tiers.map((tier) =>
          h("div", { class: "tier-row" + (tier.name === rank.tier ? " current" : "") },
            h("span", { class: "tier-icon", text: tier.icon }),
            h("b", { text: tier.name }),
            h("em", { text: tier.min + " 研值" })
          )
        )
      ),
      h("p", { class: "tier-next" },
        "距离下一段「" + (rank.nextTier || "已满级") + "」还差 ",
        h("b", { text: String(rank.scoreToNext || 0) }),
        " 研值。提高正确率、完成错题复盘、保持签到，都会提升。"
      ),
      h("div", { class: "progress", style: { "margin-top": "8px" } },
        h("div", { class: "progress__bar", style: { width: (rank.progress || 0) + "%" } })
      )
    );
  }

  function badgeCard() {
    return h("div", { class: "card" },
      h("div", { class: "eyebrow", text: "ACHIEVEMENTS" }),
      h("h3", { class: "section-title", style: { "font-size": "21px", "margin-top": "6px" }, text: "补给站徽章" }),
      h("div", { class: "badge-grid" },
        badges.map((badge) =>
          h("div", {
            class: "badge-item" + (badge.unlocked ? " unlocked" : ""),
            title: badge.desc + (badge.unlocked ? " · 已解锁" : " · 未解锁"),
          },
            h("span", { class: "badge-item__icon", text: badge.icon }),
            h("b", { text: badge.name }),
            h("small", { text: badge.unlocked ? "已解锁" : "未解锁" })
          )
        )
      )
    );
  }

  function adviceCard() {
    return h("div", { class: "card" },
      h("div", { class: "eyebrow", text: "PRESCRIPTION" }),
      h("h3", { class: "section-title", style: { "font-size": "21px", "margin-top": "6px" }, text: "提升建议" }),
      h("div", { class: "advice-list" },
        advice.map((text, i) =>
          h("div", { class: "advice-item" },
            h("b", { text: String(i + 1) }),
            h("span", { text })
          )
        )
      )
    );
  }

  function topicsCard() {
    const strong = profile.strongTopics || [];
    const strongIds = new Set(strong.map((topic) => topic.id));
    const weak = (profile.weakTopics || []).filter((topic) => !strongIds.has(topic.id));
    if (!weak.length && !strong.length) return null;
    return h("div", { class: "card" },
      h("div", { class: "eyebrow", text: "TOPIC CHECKUP" }),
      h("h3", { class: "section-title", style: { "font-size": "21px", "margin-top": "6px" }, text: "专题表现" }),
      strong.length ? h("div", { style: { "margin-top": "12px" } },
        h("div", { class: "eyebrow", text: "强项 · KEEP" }),
        h("div", { style: { display: "flex", "flex-wrap": "wrap", gap: "6px", "margin-top": "7px" } },
          strong.map((topic) => h("span", { class: "chip chip--teal", text: topic.title + " · " + formatPercent(topic.accuracy, 0) }))
        )
      ) : null,
      weak.length ? h("div", { style: { "margin-top": "14px" } },
        h("div", { class: "eyebrow", text: "待补 · FIX" }),
        h("div", { style: { display: "flex", "flex-direction": "column", gap: "6px", "margin-top": "7px" } },
          weak.map((topic) =>
            h("a", {
              href: "#/quiz?topic=" + encodeURIComponent(topic.id) + "&count=4&back=%23%2Fprofile",
              style: { display: "flex", "align-items": "center", gap: "8px", padding: "7px 9px", background: "var(--paper)", "border-radius": "9px", "font-size": "10.5px" },
            },
              h("span", { style: { width: "6px", height: "6px", "border-radius": "50%", background: "var(--coral)" } }),
              h("b", { text: topic.title }),
              h("span", { class: "muted", style: { "margin-left": "auto" }, text: formatPercent(topic.accuracy, 0) + " · 去补" })
            )
          )
        )
      ) : null
    );
  }

  function recentCard() {
    return h("div", { class: "card" },
      h("div", { class: "eyebrow", text: "RECENT ACTIVITY" }),
      h("h3", { class: "section-title", style: { "font-size": "21px", "margin-top": "6px" }, text: "最近答题" }),
      recent.length
        ? h("div", { class: "recent-list" },
          recent.map((item) =>
            h("div", { class: "recent-row" },
              h("span", { class: "recent-row__dot" + (item.correct ? "" : " wrong") }),
              h("b", { text: item.subjectName + " · " + item.title }),
              h("span", { text: timeAgo(item.at) })
            )
          )
        )
        : h("p", { class: "empty-mini", text: "暂无答题记录。可从考点图谱开始第一组练习。" })
    );
  }

  function page() {
    return h("div", { class: "profile-page" },
      h("a",{class:"trail",href:"#/progress",text:"← 学习记录"}),
      h("div", { class: "page-head" },
        h("div", null,
          h("div", { class: "eyebrow", text: "MY PROFILE · 408" }),
          h("h1", { class: "page-head__title" }, "408 ", h("span", { class: "highlight", text: "学力报告" })),
          h("p", { class: "page-head__sub", text: "看看哪科进步了，哪几道题还值得再练。" })
        ),
        h("div", { class: "page-head__actions" },
          h("button", { class: "btn btn--sm btn--ghost", type: "button", onClick: async () => {
            const ok = await confirmDialog({
              title: "切换用户",
              message: "退出后回到「进入 408 空间」页面，换一个昵称 + 访问码就能进入自己的档案。当前进度已自动保存。",
              confirmText: "退出空间",
              cancelText: "继续学习",
            });
            if (ok) await ctx.logout();
          } }, icon("lock"), h("span", { text: "切换用户" })),
          h("a", { class: "btn btn--sm btn--ghost", href: "#/wrong" }, icon("notebook"), h("span", { text: "错题档案" })),
          h("a", { class: "btn btn--sm btn--primary", href: "#/study" }, icon("play"), h("span", { text: "继续刷题" }))
        )
      ),
      hero(),
      h("div", { class: "profile-grid" },
        h("div", { class: "profile-stack" },
          radarCard(),
          subjectCard(),
          topicsCard(),
          recentCard()
        ),
        h("div", { class: "profile-stack" },
          h("div", { class: "card" },
            h("div", { class: "eyebrow", text: "KEY METRICS" }),
            h("h3", { class: "section-title", style: { "font-size": "21px", "margin-top": "6px", "margin-bottom": "13px" }, text: "数据切片" }),
            statsCard()
          ),
          tierCard(),
          badgeCard(),
          adviceCard()
        )
      ),
      h("p", { class: "tiny muted", style: { "text-align": "center", "margin-top": "24px" } },
        "档案编号 " + (profile.reportNo || "LTX-408") + " · 档案保存在本机 data/users/ · © 2026 罗天祥 版权所有")
    );
  }

  function paint() {
    if (destroyed) return;
    mount(view, page());
  }

  // -------------------------------------------------------------------------
  // 导出学力档案（Canvas，零外部依赖）
  // -------------------------------------------------------------------------
  function generateReport() {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1440;
      const g = canvas.getContext("2d");
      const ink = "#1b2233";
      const paper = "#f6f0e4";
      const coral = "#ff6b6b";
      const yellow = "#ffc93c";
      const blue = "#4d96ff";
      const muted = "#7c8398";

      g.fillStyle = paper;
      g.fillRect(0, 0, 1080, 1440);
      // 背景装饰
      g.fillStyle = "rgba(255,201,60,.20)";
      g.beginPath();
      g.arc(930, 180, 210, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "rgba(77,150,255,.12)";
      g.beginPath();
      g.arc(120, 1180, 260, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "rgba(27,34,51,.08)";
      g.lineWidth = 1;
      for (let y = 40; y < 1440; y += 26) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(1080, y);
        g.stroke();
      }
      // 外框
      g.strokeStyle = ink;
      g.lineWidth = 8;
      g.strokeRect(26, 26, 1028, 1388);

      g.fillStyle = ink;
      g.font = '900 24px "Microsoft YaHei", sans-serif';
      g.fillText("408 STUDY PROFILE", 64, 88);
      g.font = '900 64px "Microsoft YaHei", sans-serif';
      g.fillText("408 学力档案", 60, 160);
      g.font = '500 20px "Microsoft YaHei", sans-serif';
      g.fillStyle = muted;
      g.fillText("检测对象：" + profile.user + "  ·  编号：" + (profile.reportNo || "LTX-408"), 64, 198);
      g.fillText("生成时间：" + new Date().toLocaleString("zh-CN"), 64, 228);

      // 段位徽章
      g.fillStyle = ink;
      g.fillRect(64, 268, 952, 170);
      g.fillStyle = yellow;
      g.font = '900 90px "Microsoft YaHei", sans-serif';
      g.fillText(rank.icon || "🫥", 86, 380);
      g.fillStyle = "#fffaf0";
      g.font = '900 42px "Microsoft YaHei", sans-serif';
      g.fillText(rank.tier || "未定级", 190, 342);
      g.fillStyle = "rgba(255,250,240,.6)";
      g.font = '500 20px "Microsoft YaHei", sans-serif';
      g.fillText(rank.tagline || "", 192, 382);
      g.fillStyle = yellow;
      g.font = '900 64px "Microsoft YaHei", sans-serif';
      g.fillText(String(rank.score || 0), 820, 360);
      g.fillStyle = "rgba(255,250,240,.55)";
      g.font = '500 18px "Microsoft YaHei", sans-serif';
      g.fillText("/ 1000 研值", 826, 390);

      // 人格
      g.fillStyle = coral;
      g.font = '900 22px "Microsoft YaHei", sans-serif';
      g.fillText("MY 408 PERSONA", 64, 500);
      g.fillStyle = ink;
      g.font = '900 46px "Microsoft YaHei", sans-serif';
      g.fillText((personality.icon || "") + " " + (personality.title || "408 萌新"), 64, 560);
      g.fillStyle = muted;
      g.font = '500 22px "Microsoft YaHei", sans-serif';
      g.fillText(personality.subtitle || "", 64, 598);
      g.fillStyle = "#3f4961";
      g.font = '500 21px "Microsoft YaHei", sans-serif';
      wrapText(g, personality.description || "", 64, 638, 940, 32, 4);

      // 六维
      g.fillStyle = ink;
      g.font = '900 26px "Microsoft YaHei", sans-serif';
      g.fillText("六维能力", 64, 800);
      const dims = dimensions.slice(0, 6);
      dims.forEach((dim, i) => {
        const y = 846 + i * 46;
        g.fillStyle = "#3f4961";
        g.font = '700 20px "Microsoft YaHei", sans-serif';
        g.fillText(dim.name, 64, y);
        g.fillStyle = "rgba(27,34,51,.12)";
        roundRect(g, 190, y - 18, 620, 16, 8);
        g.fill();
        g.fillStyle = i % 2 === 0 ? blue : coral;
        roundRect(g, 190, y - 18, 620 * Math.max(0, Math.min(100, dim.value)) / 100, 16, 8);
        g.fill();
        g.fillStyle = ink;
        g.font = '900 20px "Microsoft YaHei", sans-serif';
        g.fillText(String(dim.value), 830, y);
      });

      // 四科
      g.fillStyle = ink;
      g.font = '900 26px "Microsoft YaHei", sans-serif';
      g.fillText("四科体检", 64, 1150);
      subjects.forEach((subject, i) => {
        const x = 64 + i * 244;
        g.fillStyle = subject.color || coral;
        roundRect(g, x, 1174, 220, 126, 16);
        g.fill();
        g.fillStyle = ink;
        g.font = '900 22px "Microsoft YaHei", sans-serif';
        g.fillText(subject.name, x + 16, 1204);
        g.font = '900 38px "Microsoft YaHei", sans-serif';
        g.fillText(subject.answered ? formatPercent(subject.accuracy, 0) : "—", x + 16, 1250);
        g.font = '500 16px "Microsoft YaHei", sans-serif';
        g.fillStyle = "rgba(27,34,51,.65)";
        g.fillText((subject.answered || 0) + " 次作答", x + 16, 1278);
      });

      // 页脚
      g.fillStyle = ink;
      g.fillRect(64, 1340, 952, 2);
      g.font = '500 17px "Microsoft YaHei", sans-serif';
      g.fillStyle = muted;
      g.fillText("408 上岸岛 · 把枯燥的 408 做成每天想打开的网页", 64, 1380);
      g.fillStyle = coral;
      g.font = '900 18px "Microsoft YaHei", sans-serif';
      g.fillText("© 2026 罗天祥 版权所有", 790, 1380);

      canvas.toBlob((blob) => {
        if (!blob) {
          toast("导出失败，请换一个浏览器试试。", "error");
          return;
        }
        downloadBlob(blob, "408学力档案-" + (profile.user || "考生") + ".png");
        toast("学力档案已保存到下载文件夹。", "success");
      }, "image/png");
    } catch (error) {
      console.error(error);
      toast("生成图片失败：" + error.message, "error");
    }
  }

  function roundRect(g, x, y, width, height, radius) {
    const r = Math.min(radius, Math.abs(width) / 2, Math.abs(height) / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + width, y, x + width, y + height, r);
    g.arcTo(x + width, y + height, x, y + height, r);
    g.arcTo(x, y + height, x, y, r);
    g.arcTo(x, y, x + width, y, r);
    g.closePath();
  }

  function wrapText(g, text, x, y, maxWidth, lineHeight, maxLines) {
    const chars = String(text).split("");
    let line = "";
    let lineCount = 0;
    for (const char of chars) {
      if (char === "\n") {
        g.fillText(line, x, y + lineCount * lineHeight);
        line = "";
        lineCount++;
        if (lineCount >= maxLines) return y + lineCount * lineHeight;
        continue;
      }
      const test = line + char;
      if (g.measureText(test).width > maxWidth && line) {
        g.fillText(line, x, y + lineCount * lineHeight);
        line = char;
        lineCount++;
        if (lineCount >= maxLines) {
          g.fillText("…", x + g.measureText(line).width, y + (lineCount - 1) * lineHeight);
          return y + lineCount * lineHeight;
        }
      } else {
        line = test;
      }
    }
    if (line) g.fillText(line, x, y + lineCount * lineHeight);
    return y + (lineCount + 1) * lineHeight;
  }

  paint();

  return {
    title: "学力报告",
    destroy() {
      destroyed = true;
    },
  };
}
