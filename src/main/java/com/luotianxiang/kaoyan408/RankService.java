package com.luotianxiang.kaoyan408;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 段位与「408 人格」计算器。
 *
 * <p>不是只看对了几题：命中率、答题速度、知识广度、学科均衡、错题复盘、签到持久力
 * 六个维度共同决定研值（0-1000）与段位；再根据偏科、速度、错题习惯生成一张
 * 「408 学力档案」。</p>
 *
 * 版权声明：本项目全部代码、文案、题目与视觉设计版权归 罗天祥 所有。
 */
public final class RankService {

    private RankService() {
    }

    private static final class Tier {
        final int min;
        final String name;
        final String icon;
        final String color;
        final String tagline;

        Tier(int min, String name, String icon, String color, String tagline) {
            this.min = min;
            this.name = name;
            this.icon = icon;
            this.color = color;
            this.tagline = tagline;
        }
    }

    private static final Tier[] TIERS = {
            new Tier(0, "入门 · 初始阶段", "🫥", "#9AA4B2", "从完成第一组练习开始。"),
            new Tier(120, "青铜 · 基础阶段", "🦫", "#B07D4A", "已开始积累，继续完成基础题。"),
            new Tier(280, "白银 · 方法建立", "🧱", "#7C8DA6", "基本方法已建立，需加强变式训练。"),
            new Tier(430, "黄金 · 稳定阶段", "⚙️", "#D89B2B", "整体表现稳定，仍有提升空间。"),
            new Tier(580, "铂金 · 复盘阶段", "🧹", "#2FA7A0", "错题复盘开始形成习惯。"),
            new Tier(720, "钻石 · 强化阶段", "💎", "#4D7CFE", "能识别常见命题陷阱，进入强化阶段。"),
            new Tier(850, "星耀 · 均衡阶段", "🌌", "#8B5CF6", "四科较均衡，建议进行整卷训练。"),
            new Tier(940, "王者 · 冲刺阶段", "👑", "#F25C54", "整体能力稳定，进入冲刺阶段。")
    };

    private static final String[] SUBJECT_ORDER = {"DS", "CO", "OS", "CN"};

    public static Map<String, Object> compute(State state, Bank bank, SceneCatalog scenes) {
        State.Stats stats = state.stats;
        double accuracy = stats.accuracy();
        int answered = stats.answered;

        double ratioSum = 0;
        int ratioCount = 0;
        for (Map.Entry<String, State.QuestionStat> e : state.questionStats.entrySet()) {
            Bank.Question q = bank.question(e.getKey());
            State.QuestionStat qs = e.getValue();
            if (q != null && qs.lastSeconds > 0) {
                ratioSum += qs.lastSeconds * 1.0 / Math.max(20, q.seconds);
                ratioCount++;
            }
        }
        double ratio = ratioCount > 0 ? ratioSum / ratioCount : 1.0;
        double speedScore = clamp(100.0 - (ratio - 0.6) * 62.5, 15, 100);
        if (answered == 0) {
            speedScore = 0;
        }

        int answeredTopics = 0;
        for (State.TopicStat t : stats.topics.values()) {
            if (t.answered > 0) {
                answeredTopics++;
            }
        }
        double breadth = clamp(answeredTopics * 100.0 / Math.max(1, bank.totalTopics()), 0, 100);

        double balance = balanceScore(stats);
        int wrongTotal = state.wrongBook.size();
        int wrongMastered = 0;
        for (State.WrongEntry w : state.wrongBook.values()) {
            if (w.mastered) {
                wrongMastered++;
            }
        }
        double resilience;
        if (wrongTotal == 0) {
            resilience = answered >= 10 ? 72 : 35;
        } else {
            resilience = wrongMastered * 100.0 / wrongTotal;
        }

        double persistence = clamp(
                state.sign.streak * 6.0 + state.sign.totalDays * 2.0
                        + answered * 0.45 + stats.sessions * 2.0,
                0, 100);

        double scoreRaw = accuracy * 5.5 + speedScore * 1.5 + breadth * 1.2
                + balance * 0.8 + resilience * 0.6 + persistence * 0.4;
        // 题量太少时，100% 命中率并不能说明实力，给一个“样本置信度”折扣。
        scoreRaw *= confidence(answered);
        if (answered == 0) {
            scoreRaw = Math.min(scoreRaw, 40);
        }
        int score = (int) Math.round(clamp(scoreRaw, 0, 1000));
        Tier tier = tierOf(score);
        Tier next = nextTier(tier);
        Map<String, Object> rank = new LinkedHashMap<String, Object>();
        rank.put("score", score);
        rank.put("maxScore", 1000);
        rank.put("tier", tier.name);
        rank.put("icon", tier.icon);
        rank.put("color", tier.color);
        rank.put("tagline", tier.tagline);
        rank.put("nextTier", next == null ? "已满级" : next.name);
        rank.put("nextIcon", next == null ? "👑" : next.icon);
        rank.put("scoreToNext", next == null ? 0 : Math.max(0, next.min - score));
        rank.put("progress", next == null ? 100 : clamp((score - tier.min) * 100.0 / Math.max(1, next.min - tier.min), 0, 100));
        rank.put("tiers", tiersJson());

        Map<String, Object> personality = personality(state, bank, stats, accuracy, speedScore, ratio,
                breadth, balance, resilience, persistence);

        List<Object> dimensions = new ArrayList<Object>();
        dimensions.add(dimension("accuracy", "命中率", accuracy, "做对的比例，段位的压舱石"));
        dimensions.add(dimension("speed", "决断力", speedScore, "不是越快越好，是又快又稳"));
        dimensions.add(dimension("breadth", "知识广度", breadth, "碰过多少个考点"));
        dimensions.add(dimension("balance", "学科均衡", balance, "四科不能有一科拖后腿"));
        dimensions.add(dimension("resilience", "复盘力", resilience, "错题复盘完成度"));
        dimensions.add(dimension("persistence", "持久力", persistence, "签到、刷题、不三天打鱼"));

        List<Object> subjects = new ArrayList<Object>();
        for (String code : SUBJECT_ORDER) {
            Bank.Subject subject = bank.subject(code);
            if (subject == null) {
                continue;
            }
            State.SubjectStat ss = stats.subjects.get(code);
            if (ss == null) {
                ss = new State.SubjectStat();
            }
            double acc = ss.answered == 0 ? 0 : ss.correct * 100.0 / ss.answered;
            Map<String, Object> m = new LinkedHashMap<String, Object>();
            m.put("code", code);
            m.put("name", subject.name);
            m.put("color", subject.color);
            m.put("answered", ss.answered);
            m.put("correct", ss.correct);
            m.put("accuracy", round1(acc));
            m.put("avgSeconds", ss.answered == 0 ? 0 : round1(ss.seconds * 1.0 / ss.answered));
            m.put("topicCount", subject.topics.size());
            subjects.add(m);
        }

        List<Object> weakTopics = weakTopics(state, bank);
        List<Object> strongTopics = strongTopics(state, bank);

        Map<String, Object> wrong = new LinkedHashMap<String, Object>();
        wrong.put("total", wrongTotal);
        wrong.put("mastered", wrongMastered);
        wrong.put("unmastered", wrongTotal - wrongMastered);
        wrong.put("rate", wrongTotal == 0 ? 0 : round1(wrongMastered * 100.0 / wrongTotal));

        Map<String, Object> sign = new LinkedHashMap<String, Object>();
        sign.put("streak", state.sign.streak);
        sign.put("maxStreak", state.sign.maxStreak);
        sign.put("totalDays", state.sign.totalDays);
        sign.put("unlocked", state.sign.unlocked.size());
        sign.put("sceneTotal", scenes.total());
        sign.put("collectionRate", round1(state.sign.unlocked.size() * 100.0 / scenes.total()));
        sign.put("periodCount", new LinkedHashMap<String, Integer>(state.sign.periodCount));

        List<Object> recent = new ArrayList<Object>();
        int from = Math.max(0, state.recent.size() - 8);
        for (int i = state.recent.size() - 1; i >= from; i--) {
            State.Attempt a = state.recent.get(i);
            Bank.Question q = bank.question(a.qid);
            Map<String, Object> m = new LinkedHashMap<String, Object>();
            m.put("qid", a.qid);
            m.put("title", q == null ? "未知题目" : q.topicTitle);
            m.put("subjectName", q == null ? "" : q.subjectName);
            m.put("correct", a.correct);
            m.put("seconds", a.seconds);
            m.put("at", a.at);
            recent.add(m);
        }

        Map<String, Object> statsJson = new LinkedHashMap<String, Object>();
        statsJson.put("answered", stats.answered);
        statsJson.put("correct", stats.correct);
        statsJson.put("accuracy", round1(accuracy));
        statsJson.put("avgSeconds", round1(stats.averageSeconds()));
        statsJson.put("sessions", stats.sessions);
        statsJson.put("bestCombo", stats.bestCombo);
        statsJson.put("perfectSessions", stats.perfectSessions);
        statsJson.put("speedRatio", round1(ratio));
        statsJson.put("answeredTopics", answeredTopics);
        statsJson.put("totalTopics", bank.totalTopics());

        Map<String, Object> profile = new LinkedHashMap<String, Object>();
        profile.put("user", state.user);
        profile.put("createdAt", state.createdAt);
        profile.put("rank", rank);
        profile.put("personality", personality);
        profile.put("dimensions", dimensions);
        profile.put("stats", statsJson);
        profile.put("subjects", subjects);
        profile.put("weakTopics", weakTopics);
        profile.put("strongTopics", strongTopics);
        profile.put("wrong", wrong);
        profile.put("sign", sign);
        profile.put("recent", recent);
        profile.put("badges", badges(state, bank, stats, accuracy, ratio, speedScore, wrongMastered, scenes));
        profile.put("advice", advice(state, bank, stats, accuracy, ratio, balance, weakTopics, wrongTotal, wrongMastered));
        profile.put("shareText", shareText(state, tier, personality, stats, accuracy, wrongMastered, scenes));
        profile.put("copyright", "本产品全部版权归 罗天祥 所有");
        profile.put("reportNo", "LTX-408-" + Math.abs((state.createdAt + state.user).hashCode() % 900000 + 100000));
        return profile;
    }

    private static Map<String, Object> dimension(String key, String name, double value, String note) {
        Map<String, Object> m = new LinkedHashMap<String, Object>();
        m.put("key", key);
        m.put("name", name);
        m.put("value", Math.round(clamp(value, 0, 100)));
        m.put("note", note);
        return m;
    }

    private static Map<String, Object> personality(State state, Bank bank, State.Stats stats,
                                                   double accuracy, double speedScore, double ratio,
                                                   double breadth, double balance, double resilience,
                                                   double persistence) {
        int answered = stats.answered;
        String title;
        String subtitle;
        String description;
        String tag = "潜力股";
        String icon = "🌱";
        if (answered < 10) {
            title = "基础阶段 · 建立节奏";
            subtitle = "已完成初始练习，仍在建立答题节奏";
            description = "当前处于基础阶段。建议先把做题质量放在首位，完成一题即理解一题，再逐步提高速度。";
            icon = "🌱";
            tag = "基础阶段";
        } else if (accuracy >= 88 && speedScore >= 72 && breadth >= 35 && balance >= 65) {
            title = "均衡型 · 稳定高分";
            subtitle = "四科较均衡，正确率与速度均达标";
            description = "四科表现较均衡，正确率与答题速度均处于较高水平。建议保持现有节奏，重点进行整卷模拟与时间分配训练。";
            icon = "🌌";
            tag = "均衡型";
        } else if (accuracy >= 82 && ratio >= 1.3) {
            title = "稳健型 · 正确率优先";
            subtitle = "答题速度适中，正确率较高";
            description = "当前正确率较高，但答题速度偏慢。建议为单题设置时间上限，避免在个别题目上消耗过多时间。";
            icon = "🐢";
            tag = "稳健型";
        } else if (accuracy < 55 && speedScore >= 72) {
            title = "速度型 · 正确率待提升";
            subtitle = "答题速度较快，正确率波动明显";
            description = "答题速度较快，但正确率尚未稳定。建议先完成选项排除，再确认答案，并针对错题进行专项复盘。";
            icon = "⚡";
            tag = "速度型";
        } else if (balance < 58 && answered >= 16) {
            title = "不均衡型 · 短板待补";
            subtitle = "学科发展不均衡，存在明显短板";
            description = "优势学科表现较好，但 408 为四科联考，薄弱学科会直接影响总分。建议将最弱学科纳入每日固定复习计划。";
            icon = "🎯";
            tag = "不均衡";
        } else if (resilience >= 70 && state.wrongBook.size() >= 8) {
            title = "复盘型 · 错题利用率高";
            subtitle = "错题复盘完成度较高";
            description = "错题复盘完成度较高，能够持续利用错题修正知识漏洞。建议继续保持“错一道、通一类”的复盘方式。";
            icon = "🧹";
            tag = "复盘型";
        } else if (persistence >= 70) {
            title = "持续型 · 稳定积累";
            subtitle = "学习节奏稳定，持续积累";
            description = "当前优势在于学习持续性。建议记录每日完成情况，并定期回顾阶段目标。";
            icon = "🦫";
            tag = "持续型";
        } else {
            title = "稳定型 · 潜力阶段";
            subtitle = "基础已具备，优势尚待稳定";
            description = "已具备一定基础，但优势尚未稳定。建议减少新内容，优先把已会题目做对，并集中补强薄弱专题。";
            icon = "🚀";
            tag = "潜力阶段";
        }

        String strongest = "";
        String weakest = "";
        double best = -1;
        double worst = 101;
        for (String code : SUBJECT_ORDER) {
            Bank.Subject subject = bank.subject(code);
            if (subject == null) {
                continue;
            }
            State.SubjectStat ss = stats.subjects.get(code);
            if (ss == null || ss.answered < 3) {
                continue;
            }
            double acc = ss.correct * 100.0 / ss.answered;
            if (acc > best) {
                best = acc;
                strongest = subject.name;
            }
            if (acc < worst) {
                worst = acc;
                weakest = subject.name;
            }
        }
        String timeType = "均衡作息";
        String maxPeriod = "";
        int maxCount = 0;
        for (Map.Entry<String, Integer> e : state.sign.periodCount.entrySet()) {
            if (e.getValue() > maxCount) {
                maxCount = e.getValue();
                maxPeriod = e.getKey();
            }
        }
        if (!maxPeriod.isEmpty()) {
            if ("夜航".equals(maxPeriod)) {
                timeType = "夜航型";
            } else if ("晨读".equals(maxPeriod)) {
                timeType = "晨读型";
            } else if ("午战".equals(maxPeriod)) {
                timeType = "午战型";
            } else {
                timeType = "暮省型";
            }
        }
        if (!strongest.isEmpty() && strongest.equals(weakest)) {
            weakest = "";
        }
        StringBuilder detail = new StringBuilder(description);
        if (!strongest.isEmpty()) {
            detail.append(" 目前最稳的是「").append(strongest).append("」");
            if (!weakest.isEmpty() && !strongest.equals(weakest)) {
                detail.append("，最需要补的是「").append(weakest).append("」");
            }
            detail.append("。");
        }
        detail.append(" 学习时段偏向「").append(timeType).append("」。");

        Map<String, Object> m = new LinkedHashMap<String, Object>();
        m.put("code", tag);
        m.put("title", title);
        m.put("subtitle", subtitle);
        m.put("description", detail.toString());
        m.put("icon", icon);
        m.put("tag", tag);
        m.put("timeType", timeType);
        m.put("strongest", strongest);
        m.put("weakest", weakest);
        m.put("accuracy", round1(accuracy));
        m.put("speed", Math.round(speedScore));
        m.put("breadth", Math.round(breadth));
        m.put("balance", Math.round(balance));
        m.put("resilience", Math.round(resilience));
        m.put("persistence", Math.round(persistence));
        return m;
    }

    private static double balanceScore(State.Stats stats) {
        List<Double> accuracies = new ArrayList<Double>();
        for (String code : SUBJECT_ORDER) {
            State.SubjectStat s = stats.subjects.get(code);
            if (s != null && s.answered >= 3) {
                accuracies.add(s.correct * 100.0 / s.answered);
            }
        }
        if (accuracies.size() < 2) {
            return accuracies.isEmpty() ? 0 : 45;
        }
        double mean = 0;
        for (double a : accuracies) {
            mean += a;
        }
        mean /= accuracies.size();
        double variance = 0;
        for (double a : accuracies) {
            variance += (a - mean) * (a - mean);
        }
        variance /= accuracies.size();
        return clamp(100 - Math.sqrt(variance) * 2.4, 0, 100);
    }

    private static double confidence(int answered) {
        if (answered <= 0) {
            return 0;
        }
        if (answered < 5) {
            return 0.13;
        }
        if (answered < 10) {
            return 0.28;
        }
        if (answered < 20) {
            return 0.42;
        }
        if (answered < 40) {
            return 0.58;
        }
        if (answered < 80) {
            return 0.74;
        }
        if (answered < 120) {
            return 0.88;
        }
        return 1.0;
    }

    private static Tier tierOf(int score) {
        Tier result = TIERS[0];
        for (Tier tier : TIERS) {
            if (score >= tier.min) {
                result = tier;
            }
        }
        return result;
    }

    private static Tier nextTier(Tier current) {
        for (int i = 0; i < TIERS.length - 1; i++) {
            if (TIERS[i] == current) {
                return TIERS[i + 1];
            }
        }
        return null;
    }

    private static List<Object> tiersJson() {
        List<Object> list = new ArrayList<Object>();
        for (Tier tier : TIERS) {
            Map<String, Object> m = new LinkedHashMap<String, Object>();
            m.put("min", tier.min);
            m.put("name", tier.name);
            m.put("icon", tier.icon);
            m.put("color", tier.color);
            list.add(m);
        }
        return list;
    }

    private static List<Object> weakTopics(State state, Bank bank) {
        List<State.TopicStat> list = new ArrayList<State.TopicStat>();
        for (State.TopicStat t : state.stats.topics.values()) {
            if (t.answered > 0) {
                list.add(t);
            }
        }
        Collections.sort(list, new Comparator<State.TopicStat>() {
            @Override
            public int compare(State.TopicStat a, State.TopicStat b) {
                return Double.compare(a.correct * 1.0 / a.answered, b.correct * 1.0 / b.answered);
            }
        });
        List<Object> result = new ArrayList<Object>();
        for (int i = 0; i < list.size() && i < 3; i++) {
            State.TopicStat t = list.get(i);
            Bank.Topic topic = bank.topic(findTopicId(state, t));
            if (topic == null) {
                continue;
            }
            Map<String, Object> m = new LinkedHashMap<String, Object>();
            m.put("id", topic.id);
            m.put("title", topic.title);
            m.put("subject", topic.subjectCode);
            m.put("subjectName", topic.subjectName);
            m.put("answered", t.answered);
            m.put("correct", t.correct);
            m.put("accuracy", round1(t.correct * 100.0 / t.answered));
            result.add(m);
        }
        return result;
    }

    private static List<Object> strongTopics(State state, Bank bank) {
        List<State.TopicStat> list = new ArrayList<State.TopicStat>();
        for (State.TopicStat t : state.stats.topics.values()) {
            if (t.answered >= 2 && t.correct * 100.0 / t.answered >= 75) {
                list.add(t);
            }
        }
        Collections.sort(list, new Comparator<State.TopicStat>() {
            @Override
            public int compare(State.TopicStat a, State.TopicStat b) {
                return Double.compare(b.correct * 1.0 / b.answered, a.correct * 1.0 / a.answered);
            }
        });
        List<Object> result = new ArrayList<Object>();
        for (int i = 0; i < list.size() && i < 3; i++) {
            State.TopicStat t = list.get(i);
            Bank.Topic topic = bank.topic(findTopicId(state, t));
            if (topic == null) {
                continue;
            }
            Map<String, Object> m = new LinkedHashMap<String, Object>();
            m.put("id", topic.id);
            m.put("title", topic.title);
            m.put("subject", topic.subjectCode);
            m.put("subjectName", topic.subjectName);
            m.put("answered", t.answered);
            m.put("correct", t.correct);
            m.put("accuracy", round1(t.correct * 100.0 / t.answered));
            result.add(m);
        }
        return result;
    }

    private static String findTopicId(State state, State.TopicStat target) {
        for (Map.Entry<String, State.TopicStat> e : state.stats.topics.entrySet()) {
            if (e.getValue() == target) {
                return e.getKey();
            }
        }
        return "";
    }

    private static List<Object> badges(State state, Bank bank, State.Stats stats, double accuracy,
                                       double ratio, double speedScore, int wrongMastered,
                                       SceneCatalog scenes) {
        List<Object> list = new ArrayList<Object>();
        list.add(badge("🌅", "第一次签到", "在 408 星海留下第一枚脚印", state.sign.totalDays >= 1));
        list.add(badge("🔥", "连续 7 天", "连续签到 7 天", state.sign.maxStreak >= 7));
        list.add(badge("💯", "百题斩", "累计答满 100 道题", stats.answered >= 100));
        list.add(badge("🎯", "神枪手", "作答 20 题以上且命中率 ≥ 80%", stats.answered >= 20 && accuracy >= 80));
        list.add(badge("⚡", "闪电五连", "平均答题速度比建议时间快 20%", stats.answered >= 20 && ratio <= 0.8));
        list.add(badge("🧹", "错题复盘", "完成 10 道错题的复盘", wrongMastered >= 10));
        list.add(badge("🧭", "四科开荒", "四个科目都至少做过 5 题",
                allSubjectsTouched(stats)));
        list.add(badge("🌌", "节气收藏家", "解锁 12 种签到画面", state.sign.unlocked.size() >= 12));
        list.add(badge("🪐", "星海漫游者", "解锁 48 种签到画面", state.sign.unlocked.size() >= 48));
        list.add(badge("👑", "全图鉴", "解锁全部 96 种签到画面", state.sign.unlocked.size() >= scenes.total()));
        return list;
    }

    private static boolean allSubjectsTouched(State.Stats stats) {
        for (String code : SUBJECT_ORDER) {
            State.SubjectStat s = stats.subjects.get(code);
            if (s == null || s.answered < 5) {
                return false;
            }
        }
        return true;
    }

    private static Map<String, Object> badge(String icon, String name, String desc, boolean unlocked) {
        Map<String, Object> m = new LinkedHashMap<String, Object>();
        m.put("icon", icon);
        m.put("name", name);
        m.put("desc", desc);
        m.put("unlocked", unlocked);
        return m;
    }

    private static List<Object> advice(State state, Bank bank, State.Stats stats, double accuracy,
                                       double ratio, double balance, List<Object> weakTopics,
                                       int wrongTotal, int wrongMastered) {
        List<Object> list = new ArrayList<Object>();
        if (stats.answered == 0) {
            list.add("先完成今天的签到，再从「高频考点」里挑一个 5 分钟能做完的小节。");
            list.add("第一次答题不用追求满分，先把答题手感找回来。");
            list.add("遇到不会的题目，先查看解析，并记录本题考查的核心概念。");
            return list;
        }
        if (ratio > 1.35) {
            list.add("当前单题耗时偏长。建议为选择题设置 90 秒上限，超时后标记并跳过。");
        } else if (ratio < 0.7) {
            list.add("答题速度较快，但需优先保证正确率；建议在题干中标记限定词。");
        } else {
            list.add("答题节奏较稳定，建议继续保持先排除、再确认的流程。");
        }
        if (!weakTopics.isEmpty()) {
            Object first = weakTopics.get(0);
            if (first instanceof Map) {
                Map<?, ?> m = (Map<?, ?>) first;
                list.add("最该补的是「" + m.get("title") + "」：先看考点卡，再把错题重做一遍并口述方法。");
            }
        }
        if (wrongTotal > 0 && wrongMastered * 1.0 / wrongTotal < 0.4) {
            list.add("错题档案中仍有待复盘题目。建议选择 2 道，用自己的话写出“下次如何识别同类题”。");
        } else if (wrongTotal > 0) {
            list.add("错题复盘做得不错。接下来尝试“隔天再做”，确认不是记住答案而是真会了。");
        } else {
            list.add("当前暂无错题。建议保持每日练习量，并逐步增加题目难度。");
        }
        if (balance < 60 && stats.answered >= 16) {
            list.add("四科成绩不均衡会直接影响总分，建议每天为薄弱学科安排固定复习时间。");
        }
        list.add("今晚睡前用 3 分钟回忆今天学到的 1 个结论，比再刷 10 道新题更划算。");
        return list;
    }

    private static String shareText(State state, Tier tier, Map<String, Object> personality,
                                    State.Stats stats, double accuracy, int wrongMastered, SceneCatalog scenes) {
        return "我在「408 补给站」完成了 " + stats.answered + " 道题，命中率 "
                + String.format("%.1f%%", accuracy) + "，段位是「" + tier.name + "」，"
                + "408 人格是「" + personality.get("title") + "」。"
                + "签到图鉴已收集 " + state.sign.unlocked.size() + "/" + scenes.total()
                + "，错题已掌握 " + wrongMastered + " 道。"
                + " —— 罗天祥 · 408 补给站";
    }

    private static double clamp(double value, double min, double max) {
        return Math.max(min, Math.min(max, value));
    }

    private static double round1(double value) {
        return Math.round(value * 10.0) / 10.0;
    }
}
