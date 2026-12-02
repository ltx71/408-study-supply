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
 * 有点毒舌但有用的「408 人格化验单」。</p>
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
            new Tier(0, "纸片人 · 刚开机", "🫥", "#9AA4B2", "先别慌，做十道题压压惊。"),
            new Tier(120, "青铜 · 408 摸鱼水豚", "🦫", "#B07D4A", "会呼吸，会点选项，潜力很大。"),
            new Tier(280, "白银 · 公式搬运工", "🧱", "#7C8DA6", "公式认识你，你还在认识公式。"),
            new Tier(430, "黄金 · 稳定输出机", "⚙️", "#D89B2B", "状态在线，偶尔被命题人偷家。"),
            new Tier(580, "铂金 · 错题清道夫", "🧹", "#2FA7A0", "错题开始怕你了。"),
            new Tier(720, "钻石 · 命题人观察员", "💎", "#4D7CFE", "你开始能猜到命题人想挖什么坑。"),
            new Tier(850, "星耀 · 408 六边形战士", "🌌", "#8B5CF6", "四科通吃，建议给命题人留点面子。"),
            new Tier(940, "王者 · 上岸预言家", "👑", "#F25C54", "不是你在做题，是题在向你报到。")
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
        dimensions.add(dimension("resilience", "复盘力", resilience, "错题能不能真正出院"));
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
            title = "408 萌新 · 水豚幼崽";
            subtitle = "刚下水，但已经比昨天多会一点";
            description = "你还在和水豚一起熟悉 408 的水温。别急着和别人比进度，先把“做一道、懂一道”变成习惯。";
            icon = "🦫";
            tag = "刚下水";
        } else if (accuracy >= 88 && speedScore >= 72 && breadth >= 35 && balance >= 65) {
            title = "六边形战士 · 命题人克星";
            subtitle = "四科通吃，速度和准度都在线";
            description = "你属于那种让命题人有点头疼的选手：不是死磕某一科，而是整张卷子都能稳定拿分。保持节奏，别在最后阶段手痒换资料。";
            icon = "🌌";
            tag = "六边形";
        } else if (accuracy >= 82 && ratio >= 1.3) {
            title = "稳如老狗 · 慢工出细活";
            subtitle = "不抢跑，但每一步都踩在得分点上";
            description = "你做题不快，但正确率很能打。考场上请给自己设一个“单题止损线”，别让一道题吃掉整场考试。";
            icon = "🐢";
            tag = "稳健派";
        } else if (accuracy < 55 && speedScore >= 72) {
            title = "心跳蒙题侠 · 肾上腺素选手";
            subtitle = "手比脑快，选项比思路先到";
            description = "你的答题速度很勇，但正确率还在坐过山车。把“先排错、再选对”写在草稿纸第一行，能救回不少分。";
            icon = "⚡";
            tag = "闪电侠";
        } else if (balance < 58 && answered >= 16) {
            title = "偏科战神 · 单科刺客";
            subtitle = "有一科能封神，也有一科在偷偷报警";
            description = "你的强项很亮眼，但 408 是四科联考，短板会直接写在总分上。接下来把最弱那一科当成每日固定小菜。";
            icon = "🎯";
            tag = "偏科";
        } else if (resilience >= 70 && state.wrongBook.size() >= 8) {
            title = "错题清道夫 · 复盘狂魔";
            subtitle = "别人收藏错题，你让错题出院";
            description = "你愿意回头看，这是 408 里非常稀缺的能力。继续保持“错一道、通一类”的节奏，分数会慢慢向你倾斜。";
            icon = "🧹";
            tag = "复盘怪";
        } else if (persistence >= 70) {
            title = "长期主义水豚 · 日拱一卒";
            subtitle = "不惊天动地，但每天都在往前挪";
            description = "你最强的不是某一科，而是“还在坚持”。把每天的进步记录下来，后期你会感谢现在没有放弃的自己。";
            icon = "🦫";
            tag = "长期主义";
        } else {
            title = "稳中带皮 · 潜力股";
            subtitle = "有实力，也有很大的上升空间";
            description = "你已经摸到了 408 的门道，但还没把优势稳定下来。接下来少开新坑，多把会做的题做对。";
            icon = "🚀";
            tag = "潜力股";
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
        detail.append(" 你的学习时段偏向「").append(timeType).append("」。");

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
        list.add(badge("🔥", "连续 7 天", "连续签到 7 天，水豚都为你鼓掌", state.sign.maxStreak >= 7));
        list.add(badge("💯", "百题斩", "累计答满 100 道题", stats.answered >= 100));
        list.add(badge("🎯", "神枪手", "作答 20 题以上且命中率 ≥ 80%", stats.answered >= 20 && accuracy >= 80));
        list.add(badge("⚡", "闪电五连", "平均答题速度比建议时间快 20%", stats.answered >= 20 && ratio <= 0.8));
        list.add(badge("🧹", "错题出院", "让 10 道错题成功出院", wrongMastered >= 10));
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
            list.add("遇到不会的题别内耗，点开解析，把“命题人想考什么”写下来。");
            return list;
        }
        if (ratio > 1.35) {
            list.add("你思考得很认真，但单题耗时偏长。给选择题设 90 秒止损线，超时就标记跳过。");
        } else if (ratio < 0.7) {
            list.add("手速很快，但别用速度换正确率。每题至少在题干里圈出 1 个限定词。");
        } else {
            list.add("你的答题节奏比较健康，继续保持“先排错、再选对”的流程。");
        }
        if (!weakTopics.isEmpty()) {
            Object first = weakTopics.get(0);
            if (first instanceof Map) {
                Map<?, ?> m = (Map<?, ?>) first;
                list.add("最该补的是「" + m.get("title") + "」：先看考点卡，再把错题重做一遍并口述方法。");
            }
        }
        if (wrongTotal > 0 && wrongMastered * 1.0 / wrongTotal < 0.4) {
            list.add("错题本还有一些题在“住院”。今天挑 2 道，用自己的话写一句“下次怎么认出来”。");
        } else if (wrongTotal > 0) {
            list.add("错题复盘做得不错。接下来尝试“隔天再做”，确认不是记住答案而是真会了。");
        } else {
            list.add("暂时没有错题，别急着高兴——可能是题量还不够。保持每天新增一点挑战。");
        }
        if (balance < 60 && stats.answered >= 16) {
            list.add("四科像四条腿，别让最短的那条决定你的总分。弱科每天固定 15 分钟。");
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
                + "，错题出院 " + wrongMastered + " 道。"
                + " —— 罗天祥 · 408 补给站";
    }

    private static double clamp(double value, double min, double max) {
        return Math.max(min, Math.min(max, value));
    }

    private static double round1(double value) {
        return Math.round(value * 10.0) / 10.0;
    }
}
