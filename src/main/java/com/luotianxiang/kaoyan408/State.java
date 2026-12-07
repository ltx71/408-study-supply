package com.luotianxiang.kaoyan408;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 单个使用者的本地学习档案。
 *
 * <p>所有数据保存在 data/state.json，写入时“临时文件 + 原子替换”，避免断电导致半截文件。
 * 状态结构全部有默认值，旧版本数据缺字段时也能平滑升级。</p>
 *
 * 版权声明：本项目全部代码、文案、题目与视觉设计版权归 罗天祥 所有。
 */
public final class State {

    public static final int VERSION = 1;

    public String user = "罗天祥";
    public String createdAt = LocalDateTime.now().toString();
    public String lastActiveAt = LocalDateTime.now().toString();
    public int version = VERSION;

    public SignState sign = new SignState();
    public Stats stats = new Stats();
    public Map<String, WrongEntry> wrongBook = new LinkedHashMap<String, WrongEntry>();
    public Map<String, QuestionStat> questionStats = new LinkedHashMap<String, QuestionStat>();
    public List<Attempt> recent = new ArrayList<Attempt>();
    public Settings settings = new Settings();

    public static final class SignState {
        public String lastDate = "";
        public int streak = 0;
        public int maxStreak = 0;
        public int totalDays = 0;
        public int lastSceneId = 0;
        public String lastSource = "";
        public int totalRerolls = 0;
        public Map<String, String> unlocked = new LinkedHashMap<String, String>();
        public List<SignRecord> history = new ArrayList<SignRecord>();
        public Map<String, Integer> periodCount = new LinkedHashMap<String, Integer>();

        public SignRecord recordOf(String date) {
            for (SignRecord record : history) {
                if (date.equals(record.date)) {
                    return record;
                }
            }
            return null;
        }

        public SignRecord latest() {
            return history.isEmpty() ? null : history.get(history.size() - 1);
        }
    }

    public static final class SignRecord {
        public String date = "";
        public int sceneId = 1;
        public String source = "";
        public String at = "";
        public String term = "";
        public String period = "";

        public SignRecord() {
        }

        public SignRecord(String date, int sceneId, String source, String at, String term, String period) {
            this.date = date;
            this.sceneId = sceneId;
            this.source = source;
            this.at = at;
            this.term = term;
            this.period = period;
        }

        public Map<String, Object> toJson() {
            Map<String, Object> m = new LinkedHashMap<String, Object>();
            m.put("date", date);
            m.put("sceneId", sceneId);
            m.put("source", source);
            m.put("at", at);
            m.put("term", term);
            m.put("period", period);
            return m;
        }

        public static SignRecord fromJson(Map<String, Object> m) {
            SignRecord r = new SignRecord();
            r.date = Json.str(m, "date", "");
            r.sceneId = Json.integer(m, "sceneId", 1);
            r.source = Json.str(m, "source", "");
            r.at = Json.str(m, "at", "");
            r.term = Json.str(m, "term", "");
            r.period = Json.str(m, "period", "");
            return r;
        }
    }

    public static final class Stats {
        public int answered = 0;
        public int correct = 0;
        public int totalSeconds = 0;
        public int sessions = 0;
        public int bestCombo = 0;
        public int perfectSessions = 0;
        public String lastAnsweredAt = "";
        public Map<String, SubjectStat> subjects = new LinkedHashMap<String, SubjectStat>();
        public Map<String, TopicStat> topics = new LinkedHashMap<String, TopicStat>();

        public double accuracy() {
            return answered == 0 ? 0.0 : (correct * 100.0 / answered);
        }

        public double averageSeconds() {
            return answered == 0 ? 0.0 : (totalSeconds * 1.0 / answered);
        }
    }

    public static final class SubjectStat {
        public int answered = 0;
        public int correct = 0;
        public int seconds = 0;

        public Map<String, Object> toJson() {
            Map<String, Object> m = new LinkedHashMap<String, Object>();
            m.put("answered", answered);
            m.put("correct", correct);
            m.put("seconds", seconds);
            return m;
        }

        public static SubjectStat fromJson(Map<String, Object> m) {
            SubjectStat s = new SubjectStat();
            s.answered = Json.integer(m, "answered", 0);
            s.correct = Json.integer(m, "correct", 0);
            s.seconds = Json.integer(m, "seconds", 0);
            return s;
        }
    }

    public static final class TopicStat {
        public int answered = 0;
        public int correct = 0;
        public int seconds = 0;
        public String lastAt = "";

        public Map<String, Object> toJson() {
            Map<String, Object> m = new LinkedHashMap<String, Object>();
            m.put("answered", answered);
            m.put("correct", correct);
            m.put("seconds", seconds);
            m.put("lastAt", lastAt);
            return m;
        }

        public static TopicStat fromJson(Map<String, Object> m) {
            TopicStat s = new TopicStat();
            s.answered = Json.integer(m, "answered", 0);
            s.correct = Json.integer(m, "correct", 0);
            s.seconds = Json.integer(m, "seconds", 0);
            s.lastAt = Json.str(m, "lastAt", "");
            return s;
        }
    }

    public static final class QuestionStat {
        public int attempts = 0;
        public int correct = 0;
        public int lastSeconds = 0;
        public int lastChoice = -1;
        public String lastAt = "";

        public Map<String, Object> toJson() {
            Map<String, Object> m = new LinkedHashMap<String, Object>();
            m.put("attempts", attempts);
            m.put("correct", correct);
            m.put("lastSeconds", lastSeconds);
            m.put("lastChoice", lastChoice);
            m.put("lastAt", lastAt);
            return m;
        }

        public static QuestionStat fromJson(Map<String, Object> m) {
            QuestionStat s = new QuestionStat();
            s.attempts = Json.integer(m, "attempts", 0);
            s.correct = Json.integer(m, "correct", 0);
            s.lastSeconds = Json.integer(m, "lastSeconds", 0);
            s.lastChoice = Json.integer(m, "lastChoice", -1);
            s.lastAt = Json.str(m, "lastAt", "");
            return s;
        }
    }

    public static final class WrongEntry {
        public String qid = "";
        public int selected = -1;
        public int seconds = 0;
        public int wrongCount = 1;
        public String wrongAt = "";
        public String lastWrongAt = "";
        public String note = "";
        public boolean mastered = false;
        public String masteredAt = "";
        public int reviewCount = 0;
        public String lastReviewAt = "";

        public Map<String, Object> toJson() {
            Map<String, Object> m = new LinkedHashMap<String, Object>();
            m.put("qid", qid);
            m.put("selected", selected);
            m.put("seconds", seconds);
            m.put("wrongCount", wrongCount);
            m.put("wrongAt", wrongAt);
            m.put("lastWrongAt", lastWrongAt);
            m.put("note", note);
            m.put("mastered", mastered);
            m.put("masteredAt", masteredAt);
            m.put("reviewCount", reviewCount);
            m.put("lastReviewAt", lastReviewAt);
            return m;
        }

        public static WrongEntry fromJson(Map<String, Object> m) {
            WrongEntry w = new WrongEntry();
            w.qid = Json.str(m, "qid", "");
            w.selected = Json.integer(m, "selected", -1);
            w.seconds = Json.integer(m, "seconds", 0);
            w.wrongCount = Json.integer(m, "wrongCount", 1);
            w.wrongAt = Json.str(m, "wrongAt", "");
            w.lastWrongAt = Json.str(m, "lastWrongAt", "");
            w.note = Json.str(m, "note", "");
            w.mastered = Json.bool(m, "mastered", false);
            w.masteredAt = Json.str(m, "masteredAt", "");
            w.reviewCount = Json.integer(m, "reviewCount", 0);
            w.lastReviewAt = Json.str(m, "lastReviewAt", "");
            return w;
        }
    }

    public static final class Attempt {
        public String qid = "";
        public int choice = -1;
        public boolean correct = false;
        public int seconds = 0;
        public int combo = 0;
        public String at = "";

        public Map<String, Object> toJson() {
            Map<String, Object> m = new LinkedHashMap<String, Object>();
            m.put("qid", qid);
            m.put("choice", choice);
            m.put("correct", correct);
            m.put("seconds", seconds);
            m.put("combo", combo);
            m.put("at", at);
            return m;
        }

        public static Attempt fromJson(Map<String, Object> m) {
            Attempt a = new Attempt();
            a.qid = Json.str(m, "qid", "");
            a.choice = Json.integer(m, "choice", -1);
            a.correct = Json.bool(m, "correct", false);
            a.seconds = Json.integer(m, "seconds", 0);
            a.combo = Json.integer(m, "combo", 0);
            a.at = Json.str(m, "at", "");
            return a;
        }
    }

    public static final class Settings {
        public boolean sound = true;
        public boolean reduceMotion = false;

        public Map<String, Object> toJson() {
            Map<String, Object> m = new LinkedHashMap<String, Object>();
            m.put("sound", sound);
            m.put("reduceMotion", reduceMotion);
            return m;
        }

        public static Settings fromJson(Map<String, Object> m) {
            Settings s = new Settings();
            s.sound = Json.bool(m, "sound", true);
            s.reduceMotion = Json.bool(m, "reduceMotion", false);
            return s;
        }
    }

    // ------------------------------------------------------------------
    // JSON
    // ------------------------------------------------------------------

    public Map<String, Object> toJson() {
        Map<String, Object> m = new LinkedHashMap<String, Object>();
        m.put("user", user);
        m.put("createdAt", createdAt);
        m.put("lastActiveAt", lastActiveAt);
        m.put("version", version);
        m.put("sign", signJson());
        m.put("stats", statsJson());
        Map<String, Object> wrongs = new LinkedHashMap<String, Object>();
        for (Map.Entry<String, WrongEntry> e : wrongBook.entrySet()) {
            wrongs.put(e.getKey(), e.getValue().toJson());
        }
        m.put("wrongBook", wrongs);
        Map<String, Object> qs = new LinkedHashMap<String, Object>();
        for (Map.Entry<String, QuestionStat> e : questionStats.entrySet()) {
            qs.put(e.getKey(), e.getValue().toJson());
        }
        m.put("questionStats", qs);
        List<Object> attempts = new ArrayList<Object>();
        for (Attempt a : recent) {
            attempts.add(a.toJson());
        }
        m.put("recent", attempts);
        m.put("settings", settings.toJson());
        return m;
    }

    private Map<String, Object> signJson() {
        Map<String, Object> m = new LinkedHashMap<String, Object>();
        m.put("lastDate", sign.lastDate);
        m.put("streak", sign.streak);
        m.put("maxStreak", sign.maxStreak);
        m.put("totalDays", sign.totalDays);
        m.put("lastSceneId", sign.lastSceneId);
        m.put("lastSource", sign.lastSource);
        m.put("totalRerolls", sign.totalRerolls);
        m.put("unlocked", new LinkedHashMap<String, String>(sign.unlocked));
        List<Object> history = new ArrayList<Object>();
        for (SignRecord r : sign.history) {
            history.add(r.toJson());
        }
        m.put("history", history);
        m.put("periodCount", new LinkedHashMap<String, Integer>(sign.periodCount));
        return m;
    }

    private Map<String, Object> statsJson() {
        Map<String, Object> m = new LinkedHashMap<String, Object>();
        m.put("answered", stats.answered);
        m.put("correct", stats.correct);
        m.put("totalSeconds", stats.totalSeconds);
        m.put("sessions", stats.sessions);
        m.put("bestCombo", stats.bestCombo);
        m.put("perfectSessions", stats.perfectSessions);
        m.put("lastAnsweredAt", stats.lastAnsweredAt);
        Map<String, Object> subjects = new LinkedHashMap<String, Object>();
        for (Map.Entry<String, SubjectStat> e : stats.subjects.entrySet()) {
            subjects.put(e.getKey(), e.getValue().toJson());
        }
        m.put("subjects", subjects);
        Map<String, Object> topics = new LinkedHashMap<String, Object>();
        for (Map.Entry<String, TopicStat> e : stats.topics.entrySet()) {
            topics.put(e.getKey(), e.getValue().toJson());
        }
        m.put("topics", topics);
        return m;
    }

    public static State fromJson(Map<String, Object> root) {
        State s = new State();
        s.user = Json.str(root, "user", "罗天祥");
        s.createdAt = Json.str(root, "createdAt", s.createdAt);
        s.lastActiveAt = Json.str(root, "lastActiveAt", s.lastActiveAt);
        s.version = Json.integer(root, "version", VERSION);

        Object signObj = root.get("sign");
        if (signObj instanceof Map) {
            Map<String, Object> m = Json.asObject(signObj);
            s.sign.lastDate = Json.str(m, "lastDate", "");
            s.sign.streak = Json.integer(m, "streak", 0);
            s.sign.maxStreak = Json.integer(m, "maxStreak", 0);
            s.sign.totalDays = Json.integer(m, "totalDays", 0);
            s.sign.lastSceneId = Json.integer(m, "lastSceneId", 0);
            s.sign.lastSource = Json.str(m, "lastSource", "");
            s.sign.totalRerolls = Json.integer(m, "totalRerolls", 0);
            Object unlocked = m.get("unlocked");
            if (unlocked instanceof Map) {
                for (Map.Entry<String, Object> e : Json.asObject(unlocked).entrySet()) {
                    s.sign.unlocked.put(e.getKey(), String.valueOf(e.getValue()));
                }
            }
            Object history = m.get("history");
            if (history instanceof List) {
                for (Object item : Json.asList(history)) {
                    if (item instanceof Map) {
                        s.sign.history.add(SignRecord.fromJson(Json.asObject(item)));
                    }
                }
            }
            Object periodCount = m.get("periodCount");
            if (periodCount instanceof Map) {
                for (Map.Entry<String, Object> e : Json.asObject(periodCount).entrySet()) {
                    if (e.getValue() instanceof Number) {
                        s.sign.periodCount.put(e.getKey(), ((Number) e.getValue()).intValue());
                    }
                }
            }
        }

        Object statsObj = root.get("stats");
        if (statsObj instanceof Map) {
            Map<String, Object> m = Json.asObject(statsObj);
            s.stats.answered = Json.integer(m, "answered", 0);
            s.stats.correct = Json.integer(m, "correct", 0);
            s.stats.totalSeconds = Json.integer(m, "totalSeconds", 0);
            s.stats.sessions = Json.integer(m, "sessions", 0);
            s.stats.bestCombo = Json.integer(m, "bestCombo", 0);
            s.stats.perfectSessions = Json.integer(m, "perfectSessions", 0);
            s.stats.lastAnsweredAt = Json.str(m, "lastAnsweredAt", "");
            Object subjects = m.get("subjects");
            if (subjects instanceof Map) {
                for (Map.Entry<String, Object> e : Json.asObject(subjects).entrySet()) {
                    if (e.getValue() instanceof Map) {
                        s.stats.subjects.put(e.getKey(), SubjectStat.fromJson(Json.asObject(e.getValue())));
                    }
                }
            }
            Object topics = m.get("topics");
            if (topics instanceof Map) {
                for (Map.Entry<String, Object> e : Json.asObject(topics).entrySet()) {
                    if (e.getValue() instanceof Map) {
                        s.stats.topics.put(e.getKey(), TopicStat.fromJson(Json.asObject(e.getValue())));
                    }
                }
            }
        }

        Object wrongObj = root.get("wrongBook");
        if (wrongObj instanceof Map) {
            for (Map.Entry<String, Object> e : Json.asObject(wrongObj).entrySet()) {
                if (e.getValue() instanceof Map) {
                    WrongEntry w = WrongEntry.fromJson(Json.asObject(e.getValue()));
                    if (w.qid.isEmpty()) {
                        w.qid = e.getKey();
                    }
                    s.wrongBook.put(e.getKey(), w);
                }
            }
        }

        Object qsObj = root.get("questionStats");
        if (qsObj instanceof Map) {
            for (Map.Entry<String, Object> e : Json.asObject(qsObj).entrySet()) {
                if (e.getValue() instanceof Map) {
                    s.questionStats.put(e.getKey(), QuestionStat.fromJson(Json.asObject(e.getValue())));
                }
            }
        }

        Object recentObj = root.get("recent");
        if (recentObj instanceof List) {
            for (Object item : Json.asList(recentObj)) {
                if (item instanceof Map) {
                    s.recent.add(Attempt.fromJson(Json.asObject(item)));
                }
            }
        }

        Object settingsObj = root.get("settings");
        if (settingsObj instanceof Map) {
            s.settings = Settings.fromJson(Json.asObject(settingsObj));
        }
        return s;
    }

    // ------------------------------------------------------------------
    // 磁盘读写
    // ------------------------------------------------------------------

    public static State load(Path file) throws IOException {
        if (!Files.isRegularFile(file)) {
            State state = new State();
            state.lastActiveAt = LocalDateTime.now().toString();
            return state;
        }
        String text = new String(Files.readAllBytes(file), StandardCharsets.UTF_8);
        if (text.trim().isEmpty()) {
            return new State();
        }
        Map<String, Object> root;
        try {
            root = Json.parseObject(text);
        } catch (RuntimeException ex) {
            Path corrupt = file.resolveSibling(file.getFileName().toString() + ".corrupt-"
                    + System.currentTimeMillis());
            Files.copy(file, corrupt, StandardCopyOption.REPLACE_EXISTING);
            System.err.println("[警告] 学习档案损坏，已备份到 " + corrupt + "，将使用新档案。原因：" + ex.getMessage());
            return new State();
        }
        return fromJson(root);
    }

    public void save(Path file) throws IOException {
        Path parent = file.getParent();
        if (parent != null) {
            Files.createDirectories(parent);
        }
        lastActiveAt = LocalDateTime.now().toString();
        String text = Json.pretty(toJson());
        Path tmp = file.resolveSibling(file.getFileName().toString() + ".tmp");
        Files.write(tmp, text.getBytes(StandardCharsets.UTF_8));
        try {
            Files.move(tmp, file, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
        } catch (IOException ex) {
            Files.move(tmp, file, StandardCopyOption.REPLACE_EXISTING);
        }
    }

    /** 从 JSON 文本还原档案（MySQL 后端用）。 */
    public static State fromJsonText(String text) {
        if (text == null || text.trim().isEmpty()) {
            return new State();
        }
        return fromJson(Json.parseObject(text));
    }

    /** 序列化成 JSON 文本（MySQL 后端用）。 */
    public String toJsonText() {
        lastActiveAt = LocalDateTime.now().toString();
        return Json.pretty(toJson());
    }

    public String todayString() {
        return LocalDate.now().toString();
    }
}
