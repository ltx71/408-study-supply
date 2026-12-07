package com.luotianxiang.kaoyan408;

import java.time.DayOfWeek;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.HashSet;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ThreadLocalRandom;

/**
 * 96 种签到画面引擎。
 *
 * <p>画面编号 = 节气序号(24) × 时段序号(4) + 1，合计 96 种。
 * 抽签时结合当前节气、时辰、日期与随机数：40% 命中「当前节气 × 当前时段」，
 * 22% 命中同节气，22% 命中同时段，16% 星海随机。这样既有“今日限定”的仪式感，
 * 又保留盲盒式惊喜。</p>
 *
 * 版权声明：本项目全部代码、文案、题目与视觉设计版权归 罗天祥 所有。
 */
public final class SceneCatalog {

    private static final ZoneId CN_ZONE = ZoneId.of("Asia/Shanghai");
    private static final int TOTAL = 96;

    /** 节气顺序按立春起排，和画面编号一致。 */
    private static final String[] TERM_NAMES = {
            "立春", "雨水", "惊蛰", "春分", "清明", "谷雨",
            "立夏", "小满", "芒种", "夏至", "小暑", "大暑",
            "立秋", "处暑", "白露", "秋分", "寒露", "霜降",
            "立冬", "小雪", "大雪", "冬至", "小寒", "大寒"
    };
    private static final String[] TERM_MOTIFS = {
            "芽", "雨", "雷", "分", "明", "谷", "夏", "满", "芒", "至", "暑", "炎",
            "秋", "收", "露", "均", "寒", "霜", "藏", "雪", "白", "阳", "冰", "春"
    };
    private static final String[] TERM_SEASONS = {
            "spring", "spring", "spring", "spring", "spring", "spring",
            "summer", "summer", "summer", "summer", "summer", "summer",
            "autumn", "autumn", "autumn", "autumn", "autumn", "autumn",
            "winter", "winter", "winter", "winter", "winter", "winter"
    };
    /** 每个节气的两个主色相（HSL 中的 H）。 */
    private static final int[] TERM_HUE = {
            138, 195, 268, 330, 172, 105,
            92, 74, 52, 28, 18, 4,
            35, 22, 202, 218, 248, 268,
            216, 200, 192, 225, 210, 206
    };
    private static final int[] TERM_HUE2 = {
            168, 168, 210, 24, 205, 160,
            48, 40, 24, 340, 45, 28,
            18, 165, 230, 40, 198, 210,
            258, 220, 215, 340, 240, 30
    };
    private static final String[][] TERM_POEMS = {
            {"东风解冻，草木先醒", "把第一口春天写进草稿纸"},
            {"天一生水，润物无声", "错题也会被耐心泡软"},
            {"一雷惊蛰，万物抬头", "叫醒你的是目标，不是闹钟"},
            {"昼夜均分，锋芒初试", "把焦虑二等分，一半给行动"},
            {"气清景明，万物皆显", "扫掉脑内缓存，轻装上路"},
            {"雨生百谷，笔生答案", "今天的努力正在灌浆"},
            {"绿意拔节，心气升温", "允许自己热烈地笨拙"},
            {"将满未满，刚刚好", "留一点空白给进步"},
            {"有芒之种，忙而不茫", "忙可以，别瞎忙"},
            {"日长之至，心向远方", "白天够长，足够你翻盘"},
            {"热浪初起，静心生凉", "心静自然凉，题熟自然稳"},
            {"赤日炎炎，淬火成钢", "熬过的热，会变成光"},
            {"一叶知秋，一题知漏", "把漏洞晒成秋天的落叶"},
            {"暑气渐收，锋芒渐露", "收一收浮躁，亮一亮实力"},
            {"露从今夜白，分从今日来", "微小积累，终会凝成露珠"},
            {"昼夜再均，收获在望", "把努力对折，一半已结果"},
            {"露寒而凝，心热而明", "天凉了，正好冷静做题"},
            {"霜降于野，志坚于内", "冷的是天气，热的是目标"},
            {"万物收藏，我在生长", "别人冬眠，你偷偷进化"},
            {"小雪轻落，笔尖不歇", "雪落无声，刷题有声"},
            {"大雪封路，封不住思路", "路滑，但你的逻辑不打滑"},
            {"一阳来复，长夜将尽", "最长的夜，最适合点灯"},
            {"小寒料峭，热血未凉", "冷风灌袖，答案灌脑"},
            {"大寒之后，便是春天", "再撑一下，春天在排队"}
    };
    private static final String[] TERM_ELEMENTS = {
            "木", "木", "木", "木", "木", "木",
            "火", "火", "火", "火", "火", "火",
            "金", "金", "金", "金", "金", "金",
            "水", "水", "水", "水", "水", "水"
    };

    private static final class Period {
        final String name;
        final String shichen;
        final String hours;
        final String line;
        final String advice;

        Period(String name, String shichen, String hours, String line, String advice) {
            this.name = name;
            this.shichen = shichen;
            this.hours = hours;
            this.line = line;
            this.advice = advice;
        }
    }

    private static final Period[] PERIODS = {
            new Period("夜航", "子丑寅", "23:00-05:00",
                    "星子替你守夜，灯塔替你押题",
                    "夜深了，别硬熬。再做 5 道就收工，睡饱的大脑更会做题。"),
            new Period("晨读", "卯辰巳", "05:00-11:00",
                    "把晨光折成书签，夹进今天的进度",
                    "早晨适合啃硬骨头：先做今天最不想做的那道题，做完就赚了。"),
            new Period("午战", "午未申", "11:00-17:00",
                    "太阳正中，脑速也正中",
                    "午后犯困就站起来背 3 条口诀，别和困意硬碰硬。"),
            new Period("暮省", "酉戌亥", "17:00-23:00",
                    "把一天的错题，熬成一碗经验",
                    "晚上别开新坑，复盘白天错题、把方法讲给自己听，更划算。")
    };

    private static final String[] SHICHEN = {
            "子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"
    };
    private static final String[] LUCKY_DO = {
            "刷一套选择题", "复盘两道错题", "背一条公式", "画一张知识树",
            "给同学讲一道题", "把错题本读出声", "做一次限时训练", "整理一个易混点"
    };
    private static final String[] LUCKY_AVOID = {
            "反复横跳换资料", "和别人的进度攀比", "熬夜硬撑", "只看视频不动笔",
            "在简单题上刷存在感", "把“看懂了”当“会做了”", "内耗式自责", "开十个新坑"
    };
    private static final String[] LUCKY_COLORS = {
            "珊瑚橙", "薄荷绿", "宇宙蓝", "葡萄紫", "奶油黄", "樱花粉",
            "青柠绿", "海盐白", "枫叶红", "极光青", "蜜桃橘", "星夜蓝"
    };
    private static final String[] STUDY_TIPS = {
            "先把题干里的“不”“至少”“最多”圈出来，408 的坑一半在限定词里。",
            "计算题别心算到底，中间结果写在草稿纸上，阅卷老师看不到你的脑内小剧场。",
            "遇到不会的题先标记跳过，408 的时间不是用来和一道题殉情的。",
            "每个错题只问三件事：考什么、我为什么错、下次怎么认出来。",
            "把公式当成工具而不是咒语，先想“它在解决什么问题”。",
            "复习不是把书再看一遍，而是把不会的题再做对一次。",
            "选择题先排错再选对，两个选项打架时回到定义。",
            "今天的目标不是全对，是比昨天少错一个知识点。",
            "口诀是拐杖，能帮你走路，但别拄着拐杖进考场。",
            "错题复盘的目标，是下一次遇到同类题时能够独立完成。",
            "把大目标切成一页纸：今天只解决一个考点。",
            "实在学不动就睡 20 分钟，醒来比硬撑两小时更划算。"
    };

    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd");
    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("HH:mm:ss");
    private static final String[] WEEKDAYS = {"周一", "周二", "周三", "周四", "周五", "周六", "周日"};

    private static final long BASE_MILLIS = 31556925974L;
    private static final long[] TERM_INFO = {
            0, 21208, 42467, 63836, 85337, 107014, 128867, 150921,
            173149, 195551, 218072, 240693, 263343, 285989, 308563, 331033,
            353350, 375494, 397447, 419210, 440795, 462224, 483532, 504758
    };
    /** 天文节气名的计算顺序（从小寒开始，与 TERM_NAMES 的立春序不同）。 */
    private static final String[] SOLAR_ORDER = {
            "小寒", "大寒", "立春", "雨水", "惊蛰", "春分", "清明", "谷雨",
            "立夏", "小满", "芒种", "夏至", "小暑", "大暑", "立秋", "处暑",
            "白露", "秋分", "寒露", "霜降", "立冬", "小雪", "大雪", "冬至"
    };

    private static final class Scene {
        final int id;
        final int termIndex;
        final int periodIndex;

        Scene(int id) {
            this.id = id;
            this.termIndex = (id - 1) / 4;
            this.periodIndex = (id - 1) % 4;
        }

        String name() {
            return TERM_NAMES[termIndex] + "·" + PERIODS[periodIndex].name + "签";
        }
    }

    private static final class Pending {
        final int sceneId;
        final String source;
        final String reason;
        final long createdAt;

        Pending(int sceneId, String source, String reason) {
            this.sceneId = sceneId;
            this.source = source;
            this.reason = reason;
            this.createdAt = System.currentTimeMillis();
        }
    }

    private final List<Scene> scenes = new ArrayList<Scene>();
    private final Map<String, Pending> pending = new ConcurrentHashMap<String, Pending>();
    private final Map<Integer, List<TermDate>> termCache = new ConcurrentHashMap<Integer, List<TermDate>>();

    public SceneCatalog() {
        Set<String> names = new HashSet<String>();
        for (int i = 1; i <= TOTAL; i++) {
            Scene scene = new Scene(i);
            if (!names.add(scene.name())) {
                throw new IllegalStateException("签到画面名称重复：" + scene.name());
            }
            scenes.add(scene);
        }
        if (scenes.size() != TOTAL) {
            throw new IllegalStateException("签到画面数量必须为 96");
        }
    }

    // ------------------------------------------------------------------
    // 时间 / 节气
    // ------------------------------------------------------------------

    private static final class TermDate {
        final LocalDate date;
        final String name;
        final int sceneIndex;

        TermDate(LocalDate date, String name, int sceneIndex) {
            this.date = date;
            this.name = name;
            this.sceneIndex = sceneIndex;
        }
    }

    private List<TermDate> termsOfYear(int year) {
        List<TermDate> cached = termCache.get(year);
        if (cached != null) {
            return cached;
        }
        List<TermDate> list = new ArrayList<TermDate>();
        ZonedDateTime base = ZonedDateTime.of(1900, 1, 6, 2, 5, 0, 0, CN_ZONE);
        for (int i = 0; i < 24; i++) {
            long millis = BASE_MILLIS * (year - 1900L) + TERM_INFO[i] * 60000L;
            ZonedDateTime t = base.plus(Duration.ofMillis(millis));
            String name = SOLAR_ORDER[i];
            int sceneIndex = sceneIndexByTermName(name);
            list.add(new TermDate(t.toLocalDate(), name, sceneIndex));
        }
        list = Collections.unmodifiableList(list);
        termCache.put(year, list);
        return list;
    }

    private static int sceneIndexByTermName(String name) {
        for (int i = 0; i < TERM_NAMES.length; i++) {
            if (TERM_NAMES[i].equals(name)) {
                return i;
            }
        }
        throw new IllegalArgumentException("未知节气：" + name);
    }

    private TermDate currentTerm(LocalDate date) {
        TermDate best = null;
        for (int y = date.getYear() - 1; y <= date.getYear() + 1; y++) {
            for (TermDate t : termsOfYear(y)) {
                if (!t.date.isAfter(date) && (best == null || t.date.isAfter(best.date))) {
                    best = t;
                }
            }
        }
        if (best == null) {
            throw new IllegalStateException("无法计算当前节气");
        }
        return best;
    }

    private static int periodIndexOf(LocalTime time) {
        int hour = time.getHour();
        if (hour >= 23 || hour < 5) {
            return 0; // 夜航
        }
        if (hour < 11) {
            return 1; // 晨读
        }
        if (hour < 17) {
            return 2; // 午战
        }
        return 3; // 暮省
    }

    private static int shichenIndexOf(LocalTime time) {
        int hour = time.getHour();
        return ((hour + 1) % 24) / 2;
    }

    private static String shichenRange(int index) {
        int start = (index * 2 + 23) % 24;
        int end = (start + 1) % 24;
        return String.format("%02d:00-%02d:59", start, end);
    }

    public Map<String, Object> context() {
        return context(LocalDateTime.now(CN_ZONE));
    }

    private Map<String, Object> context(LocalDateTime now) {
        LocalDate date = now.toLocalDate();
        LocalTime time = now.toLocalTime();
        TermDate term = currentTerm(date);
        int period = periodIndexOf(time);
        int shichen = shichenIndexOf(time);
        Map<String, Object> m = new LinkedHashMap<String, Object>();
        m.put("date", date.format(DATE_FMT));
        m.put("dateCn", date.getMonthValue() + "月" + date.getDayOfMonth() + "日");
        m.put("weekday", WEEKDAYS[date.getDayOfWeek().getValue() - 1]);
        m.put("dayOfYear", date.getDayOfYear());
        m.put("year", date.getYear());
        m.put("time", time.format(TIME_FMT));
        m.put("hour", time.getHour());
        m.put("minute", time.getMinute());
        m.put("term", term.name);
        m.put("termIndex", term.sceneIndex);
        m.put("termChar", TERM_MOTIFS[term.sceneIndex]);
        m.put("season", TERM_SEASONS[term.sceneIndex]);
        m.put("shichen", SHICHEN[shichen] + "时");
        m.put("shichenRange", shichenRange(shichen));
        m.put("periodIndex", period);
        m.put("period", PERIODS[period].name);
        m.put("periodHours", PERIODS[period].hours);
        m.put("fatedSceneId", term.sceneIndex * 4 + period + 1);
        m.put("greeting", greeting(time.getHour()));
        LocalDate exam = LocalDate.of(date.getYear(), 12, 20);
        if (date.isAfter(exam)) {
            exam = LocalDate.of(date.getYear() + 1, 12, 20);
        }
        long days = java.time.temporal.ChronoUnit.DAYS.between(date, exam);
        m.put("examDays", days);
        m.put("examLabel", "距年末初试（约）");
        return m;
    }

    private static String greeting(int hour) {
        if (hour < 5) {
            return "夜猫子，星海还亮着";
        }
        if (hour < 9) {
            return "早安，今天也从一道题开始";
        }
        if (hour < 12) {
            return "上午好，脑子正在线";
        }
        if (hour < 14) {
            return "午安，吃饱了再战";
        }
        if (hour < 18) {
            return "下午好，保持专注";
        }
        if (hour < 23) {
            return "晚上好，适合复盘";
        }
        return "夜深了，签个到就去睡";
    }

    // ------------------------------------------------------------------
    // 抽签
    // ------------------------------------------------------------------

    public Map<String, Object> draw() {
        LocalDateTime now = LocalDateTime.now(CN_ZONE);
        Map<String, Object> ctx = context(now);
        int termIndex = ((Number) ctx.get("termIndex")).intValue();
        int periodIndex = ((Number) ctx.get("periodIndex")).intValue();
        int currentId = termIndex * 4 + periodIndex + 1;
        int roll = ThreadLocalRandom.current().nextInt(100);
        int sceneId;
        String source;
        String reason;
        if (roll < 40) {
            sceneId = currentId;
            source = "节气 × 时辰共鸣";
            reason = "此刻的节气与时辰刚好指向这张签，今日限定。";
        } else if (roll < 62) {
            sceneId = termIndex * 4 + ThreadLocalRandom.current().nextInt(4) + 1;
            source = "同节气星群";
            reason = "今日节气频率最强，星群从同一节气里挑了一张。";
        } else if (roll < 84) {
            int term = ThreadLocalRandom.current().nextInt(24);
            sceneId = term * 4 + periodIndex + 1;
            source = "同时辰航道";
            reason = "当前时辰的能量相似，从别的节气里捞到这张。";
        } else {
            sceneId = ThreadLocalRandom.current().nextInt(96) + 1;
            source = "星海随机";
            reason = "日历翻到这一页，星海随手递来一张盲盒签。";
        }
        String token = UUID.randomUUID().toString().replace("-", "");
        pending.put(token, new Pending(sceneId, source, reason));
        cleanupPending();
        Map<String, Object> m = new LinkedHashMap<String, Object>();
        m.put("token", token);
        m.put("scene", sceneJson(sceneId, null));
        m.put("source", source);
        m.put("reason", reason);
        m.put("context", ctx);
        m.put("fated", sceneId == currentId);
        return m;
    }

    public PendingDraw consume(String token) {
        if (token == null || token.isEmpty()) {
            return null;
        }
        Pending p = pending.remove(token);
        if (p == null) {
            return null;
        }
        if (System.currentTimeMillis() - p.createdAt > 15 * 60 * 1000L) {
            return null;
        }
        return new PendingDraw(p.sceneId, p.source, p.reason);
    }

    private void cleanupPending() {
        if (pending.size() < 200) {
            return;
        }
        long now = System.currentTimeMillis();
        for (Map.Entry<String, Pending> e : pending.entrySet()) {
            if (now - e.getValue().createdAt > 15 * 60 * 1000L) {
                pending.remove(e.getKey());
            }
        }
    }

    public static final class PendingDraw {
        public final int sceneId;
        public final String source;
        public final String reason;

        PendingDraw(int sceneId, String source, String reason) {
            this.sceneId = sceneId;
            this.source = source;
            this.reason = reason;
        }
    }

    public int fatedSceneId() {
        Map<String, Object> ctx = context();
        return ((Number) ctx.get("fatedSceneId")).intValue();
    }

    public int currentTermSceneIndex() {
        return ((Number) context().get("termIndex")).intValue();
    }

    public int currentPeriodIndex() {
        return ((Number) context().get("periodIndex")).intValue();
    }

    // ------------------------------------------------------------------
    // 画面 JSON
    // ------------------------------------------------------------------

    public List<Map<String, Object>> allScenes(String unlockedJson) {
        List<Map<String, Object>> list = new ArrayList<Map<String, Object>>();
        for (Scene scene : scenes) {
            list.add(sceneJson(scene.id, null));
        }
        return list;
    }

    public Map<String, Object> sceneJson(int id, Map<String, String> unlocked) {
        Scene scene = new Scene(id);
        int t = scene.termIndex;
        int p = scene.periodIndex;
        Map<String, Object> m = new LinkedHashMap<String, Object>();
        m.put("id", id);
        m.put("code", String.format("S%03d", id));
        m.put("name", scene.name());
        m.put("term", TERM_NAMES[t]);
        m.put("termIndex", t);
        m.put("termChar", TERM_MOTIFS[t]);
        m.put("season", TERM_SEASONS[t]);
        m.put("element", TERM_ELEMENTS[t]);
        m.put("period", PERIODS[p].name);
        m.put("periodIndex", p);
        m.put("periodHours", PERIODS[p].hours);
        m.put("shichen", PERIODS[p].shichen);
        m.put("poem", TERM_POEMS[t]);
        m.put("periodLine", PERIODS[p].line);
        m.put("advice", PERIODS[p].advice);
        m.put("hue", TERM_HUE[t]);
        m.put("hue2", TERM_HUE2[t]);
        m.put("motif", TERM_MOTIFS[t]);
        m.put("luckyNumber", (id * 37 + t * 11 + p * 7) % 99 + 1);
        m.put("luckyDo", LUCKY_DO[(id + p) % LUCKY_DO.length]);
        m.put("luckyAvoid", LUCKY_AVOID[(id + t) % LUCKY_AVOID.length]);
        m.put("luckyColor", LUCKY_COLORS[(id + t * 2) % LUCKY_COLORS.length]);
        m.put("studyTip", STUDY_TIPS[(id + p * 3) % STUDY_TIPS.length]);
        m.put("artSeed", id * 7919 + t * 131 + p * 17);
        m.put("stamp", TERM_MOTIFS[t] + PERIODS[p].name.substring(0, 1));
        m.put("keywords", Json.list(TERM_NAMES[t], PERIODS[p].name, "408", "签到"));
        m.put("unlocked", unlocked != null && unlocked.containsKey(String.valueOf(id)));
        if (unlocked != null && unlocked.containsKey(String.valueOf(id))) {
            m.put("unlockedAt", unlocked.get(String.valueOf(id)));
        }
        return m;
    }

    public Map<String, Object> sceneJson(int id) {
        return sceneJson(id, null);
    }

    public int total() {
        return TOTAL;
    }

    public String periodName(int index) {
        return PERIODS[index].name;
    }

    public String termName(int index) {
        return TERM_NAMES[index];
    }

    /** 给测试与图鉴用的静态校验。 */
    public List<Map<String, Object>> allScenes() {
        return allScenes(null);
    }
}
