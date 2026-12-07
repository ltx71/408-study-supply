package com.luotianxiang.kaoyan408;

import java.io.IOException;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;

/**
 * 业务门面：签到、答题、错题本、考点进度、段位档案。
 *
 * <p>所有写操作串行化，并在修改后立即原子落盘；读取接口也不会返回答案给未作答的题。
 * 单机单用户场景下，这是最简单也最不容易出错的并发模型。</p>
 *
 * 版权声明：本项目全部代码、文案、题目与视觉设计版权归 罗天祥 所有。
 */
public final class Store {

    private static final DateTimeFormatter STAMP = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");

    private final String userId;
    private final ProfileStore profiles;
    private final Bank bank;
    private final SceneCatalog scenes;
    private final State state;

    public Store(String userId, ProfileStore profiles, Bank bank, SceneCatalog scenes) throws IOException {
        this.userId = userId;
        this.profiles = profiles;
        this.bank = bank;
        this.scenes = scenes;
        String text = profiles.read(userId);
        this.state = (text == null || text.trim().isEmpty()) ? new State() : State.fromJsonText(text);
        normalize();
    }

    private void normalize() {
        if (state.sign == null) {
            state.sign = new State.SignState();
        }
        if (state.stats == null) {
            state.stats = new State.Stats();
        }
        if (state.wrongBook == null) {
            state.wrongBook = new LinkedHashMap<String, State.WrongEntry>();
        }
        if (state.questionStats == null) {
            state.questionStats = new LinkedHashMap<String, State.QuestionStat>();
        }
        if (state.recent == null) {
            state.recent = new ArrayList<State.Attempt>();
        }
        if (state.settings == null) {
            state.settings = new State.Settings();
        }
        // 丢弃题库里已经不存在的错题，避免 UI 出现幽灵记录。
        List<String> stale = new ArrayList<String>();
        for (String qid : state.wrongBook.keySet()) {
            if (bank.question(qid) == null) {
                stale.add(qid);
            }
        }
        for (String qid : stale) {
            state.wrongBook.remove(qid);
        }
        if (state.sign.history == null) {
            state.sign.history = new ArrayList<State.SignRecord>();
        }
        if (state.sign.unlocked == null) {
            state.sign.unlocked = new LinkedHashMap<String, String>();
        }
        if (state.sign.periodCount == null) {
            state.sign.periodCount = new LinkedHashMap<String, Integer>();
        }
    }

    /**
     * 首次进入空间时，把档案里的显示名同步成当前昵称。
     * 只在名字变化时落盘，避免每次请求都写文件。
     */
    public synchronized void ensureUser(String nickname) {
        if (nickname != null && !nickname.trim().isEmpty() && !nickname.equals(state.user)) {
            state.user = nickname.trim();
            save();
        }
    }

    private void save() {
        try {
            profiles.write(userId, state.user, state.toJsonText());
        } catch (IOException ex) {
            throw new IllegalStateException("学习档案保存失败：" + ex.getMessage(), ex);
        }
    }

    // ------------------------------------------------------------------
    // 签到
    // ------------------------------------------------------------------

    public synchronized Map<String, Object> signStatus() {
        LocalDate today = LocalDate.now();
        Map<String, Object> ctx = scenes.context();
        State.SignRecord todayRecord = state.sign.recordOf(today.toString());
        Map<String, Object> m = new LinkedHashMap<String, Object>();
        m.put("context", ctx);
        m.put("signedToday", todayRecord != null);
        m.put("todayRecord", todayRecord == null ? null : recordJson(todayRecord));
        m.put("streak", displayStreak(today));
        m.put("maxStreak", state.sign.maxStreak);
        m.put("totalDays", state.sign.totalDays);
        m.put("unlocked", state.sign.unlocked.size());
        m.put("sceneTotal", scenes.total());
        m.put("collectionRate", round1(state.sign.unlocked.size() * 100.0 / scenes.total()));
        m.put("fatedScene", scenes.sceneJson(((Number) ctx.get("fatedSceneId")).intValue()));
        m.put("todayScene", todayRecord == null ? null : scenes.sceneJson(todayRecord.sceneId, state.sign.unlocked));
        m.put("week", weekJson(today));
        m.put("nextMilestone", nextMilestone());
        m.put("user", state.user);
        m.put("copyright", "本产品全部版权归 罗天祥 所有");
        return m;
    }

    private int displayStreak(LocalDate today) {
        String last = state.sign.lastDate;
        if (last == null || last.isEmpty()) {
            return 0;
        }
        if (last.equals(today.toString()) || last.equals(today.minusDays(1).toString())) {
            return state.sign.streak;
        }
        return 0;
    }

    private List<Object> weekJson(LocalDate today) {
        List<Object> list = new ArrayList<Object>();
        String[] names = {"一", "二", "三", "四", "五", "六", "日"};
        for (int i = 6; i >= 0; i--) {
            LocalDate d = today.minusDays(i);
            Map<String, Object> m = new LinkedHashMap<String, Object>();
            m.put("date", d.toString());
            m.put("label", names[d.getDayOfWeek().getValue() - 1]);
            m.put("day", d.getDayOfMonth());
            m.put("isToday", i == 0);
            m.put("signed", state.sign.recordOf(d.toString()) != null);
            list.add(m);
        }
        return list;
    }

    private Map<String, Object> nextMilestone() {
        int total = state.sign.totalDays;
        int[] milestones = {7, 30, 100, 365};
        int next = 365;
        for (int milestone : milestones) {
            if (total < milestone) {
                next = milestone;
                break;
            }
        }
        Map<String, Object> m = new LinkedHashMap<String, Object>();
        m.put("target", next);
        m.put("current", total);
        m.put("remaining", Math.max(0, next - total));
        m.put("progress", Math.min(100, Math.round(total * 100.0 / Math.max(1, next))));
        return m;
    }

    public synchronized Map<String, Object> previewSign() {
        LocalDate today = LocalDate.now();
        State.SignRecord todayRecord = state.sign.recordOf(today.toString());
        if (todayRecord != null) {
            Map<String, Object> m = signStatus();
            m.put("alreadySigned", true);
            return m;
        }
        Map<String, Object> draw = scenes.draw();
        draw.put("alreadySigned", false);
        draw.put("streakBefore", displayStreak(today));
        draw.put("unlockedCount", state.sign.unlocked.size());
        draw.put("sceneTotal", scenes.total());
        return draw;
    }

    public synchronized Map<String, Object> sign(SceneCatalog.PendingDraw draw) {
        if (draw == null) {
            throw new IllegalArgumentException("签运已过期，请重新摇签");
        }
        LocalDate today = LocalDate.now();
        String date = today.toString();
        State.SignRecord existing = state.sign.recordOf(date);
        if (existing != null) {
            Map<String, Object> m = new LinkedHashMap<String, Object>();
            m.put("alreadySigned", true);
            m.put("record", recordJson(existing));
            m.put("scene", scenes.sceneJson(existing.sceneId, state.sign.unlocked));
            m.put("streak", displayStreak(today));
            m.put("totalDays", state.sign.totalDays);
            m.put("unlocked", state.sign.unlocked.size());
            m.put("sceneTotal", scenes.total());
            return m;
        }

        boolean newUnlock = !state.sign.unlocked.containsKey(String.valueOf(draw.sceneId));
        Map<String, Object> scene = scenes.sceneJson(draw.sceneId);
        String term = String.valueOf(scene.get("term"));
        String period = String.valueOf(scene.get("period"));

        if (today.minusDays(1).toString().equals(state.sign.lastDate)) {
            state.sign.streak++;
        } else {
            state.sign.streak = 1;
        }
        state.sign.maxStreak = Math.max(state.sign.maxStreak, state.sign.streak);
        state.sign.totalDays++;
        state.sign.lastDate = date;
        state.sign.lastSceneId = draw.sceneId;
        state.sign.lastSource = draw.source;
        state.sign.unlocked.put(String.valueOf(draw.sceneId), date);
        Integer old = state.sign.periodCount.get(period);
        state.sign.periodCount.put(period, old == null ? 1 : old + 1);

        State.SignRecord record = new State.SignRecord(date, draw.sceneId, draw.source,
                LocalDateTime.now().format(STAMP), term, period);
        state.sign.history.add(record);
        while (state.sign.history.size() > 240) {
            state.sign.history.remove(0);
        }
        save();

        Map<String, Object> m = new LinkedHashMap<String, Object>();
        m.put("alreadySigned", false);
        m.put("record", recordJson(record));
        m.put("scene", scenes.sceneJson(draw.sceneId, state.sign.unlocked));
        m.put("source", draw.source);
        m.put("reason", draw.reason);
        m.put("newUnlock", newUnlock);
        m.put("streak", state.sign.streak);
        m.put("maxStreak", state.sign.maxStreak);
        m.put("totalDays", state.sign.totalDays);
        m.put("unlocked", state.sign.unlocked.size());
        m.put("sceneTotal", scenes.total());
        m.put("collectionRate", round1(state.sign.unlocked.size() * 100.0 / scenes.total()));
        m.put("nextMilestone", nextMilestone());
        m.put("week", weekJson(today));
        m.put("message", newUnlock ? "新画面已收进图鉴！" : "这张签你已经见过，但好运不嫌多。");
        return m;
    }

    private Map<String, Object> recordJson(State.SignRecord record) {
        Map<String, Object> m = record.toJson();
        m.put("scene", scenes.sceneJson(record.sceneId));
        return m;
    }

    public synchronized List<Map<String, Object>> allScenes() {
        List<Map<String, Object>> list = new ArrayList<Map<String, Object>>();
        for (int i = 1; i <= scenes.total(); i++) {
            list.add(scenes.sceneJson(i, state.sign.unlocked));
        }
        return list;
    }

    // ------------------------------------------------------------------
    // 题库 / 出题
    // ------------------------------------------------------------------

    public synchronized Map<String, Object> meta() {
        List<Object> subjects = new ArrayList<Object>();
        int totalAnswered = 0;
        int totalCorrect = 0;
        for (Bank.Subject subject : bank.subjects()) {
            List<Object> topics = new ArrayList<Object>();
            int subjectAnswered = 0;
            int subjectCorrect = 0;
            for (Bank.Topic topic : subject.topics) {
                State.TopicStat ts = state.stats.topics.get(topic.id);
                if (ts == null) {
                    ts = new State.TopicStat();
                }
                subjectAnswered += ts.answered;
                subjectCorrect += ts.correct;
                int attempted = attemptedQuestions(topic.id);
                Map<String, Object> tm = topic.toMetaJson();
                tm.put("answered", ts.answered);
                tm.put("correct", ts.correct);
                tm.put("accuracy", ts.answered == 0 ? 0 : round1(ts.correct * 100.0 / ts.answered));
                tm.put("attemptedQuestions", attempted);
                tm.put("progress", Math.min(100, Math.round(attempted * 100.0 / Math.max(1, topic.questions.size()))));
                tm.put("wrongCount", wrongCountOfTopic(topic.id));
                topics.add(tm);
            }
            totalAnswered += subjectAnswered;
            totalCorrect += subjectCorrect;
            Map<String, Object> sm = new LinkedHashMap<String, Object>();
            sm.put("code", subject.code);
            sm.put("name", subject.name);
            sm.put("color", subject.color);
            sm.put("topicCount", subject.topics.size());
            sm.put("questionCount", countQuestions(subject.code));
            sm.put("answered", subjectAnswered);
            sm.put("correct", subjectCorrect);
            sm.put("accuracy", subjectAnswered == 0 ? 0 : round1(subjectCorrect * 100.0 / subjectAnswered));
            sm.put("progress", Math.min(100, Math.round(attemptedTopics(subject.code) * 100.0
                    / Math.max(1, subject.topics.size()))));
            sm.put("topics", topics);
            subjects.add(sm);
        }
        int wrongTotal = state.wrongBook.size();
        int wrongMastered = 0;
        for (State.WrongEntry w : state.wrongBook.values()) {
            if (w.mastered) {
                wrongMastered++;
            }
        }
        Map<String, Object> m = new LinkedHashMap<String, Object>();
        m.put("app", appJson());
        m.put("user", state.user);
        m.put("subjects", subjects);
        m.put("totalTopics", bank.totalTopics());
        m.put("totalQuestions", bank.totalQuestions());
        m.put("totalAnswered", totalAnswered);
        m.put("totalCorrect", totalCorrect);
        m.put("accuracy", totalAnswered == 0 ? 0 : round1(totalCorrect * 100.0 / totalAnswered));
        m.put("wrong", Json.map("total", wrongTotal, "mastered", wrongMastered,
                "unmastered", wrongTotal - wrongMastered));
        m.put("sign", Json.map("streak", displayStreak(LocalDate.now()),
                "totalDays", state.sign.totalDays, "unlocked", state.sign.unlocked.size(),
                "sceneTotal", scenes.total()));
        return m;
    }

    private int attemptedQuestions(String topicId) {
        int count = 0;
        for (String qid : state.questionStats.keySet()) {
            Bank.Question q = bank.question(qid);
            if (q != null && q.topicId.equals(topicId)) {
                count++;
            }
        }
        return count;
    }

    private int attemptedTopics(String subjectCode) {
        int count = 0;
        for (Bank.Topic topic : bank.subject(subjectCode).topics) {
            State.TopicStat ts = state.stats.topics.get(topic.id);
            if (ts != null && ts.answered > 0) {
                count++;
            }
        }
        return count;
    }

    private int countQuestions(String subjectCode) {
        int count = 0;
        for (Bank.Question q : bank.questions()) {
            if (q.subjectCode.equals(subjectCode)) {
                count++;
            }
        }
        return count;
    }

    private int wrongCountOfTopic(String topicId) {
        int count = 0;
        for (State.WrongEntry w : state.wrongBook.values()) {
            Bank.Question q = bank.question(w.qid);
            if (q != null && q.topicId.equals(topicId)) {
                count++;
            }
        }
        return count;
    }

    public synchronized Map<String, Object> quiz(String subject, String topic, int count,
                                                  String mode, boolean onlyOriginal, String qid) {
        if (qid != null && !qid.isEmpty()) {
            Bank.Question single = bank.question(qid);
            if (single == null) {
                throw new IllegalArgumentException("找不到题目：" + qid);
            }
            Map<String, Object> m = new LinkedHashMap<String, Object>();
            m.put("questions", Collections.singletonList(single.toQuizJson()));
            m.put("count", 1);
            m.put("mode", mode == null || mode.isEmpty() ? "review" : mode);
            m.put("subject", single.subjectCode);
            m.put("topic", single.topicId);
            m.put("onlyOriginal", single.original);
            m.put("durationHint", single.seconds);
            return m;
        }
        List<Bank.Topic> topics = new ArrayList<Bank.Topic>();
        if (topic != null && !topic.isEmpty()) {
            Bank.Topic one = bank.topic(topic);
            if (one == null) {
                throw new IllegalArgumentException("找不到考点：" + topic);
            }
            topics.add(one);
        } else if (subject != null && !subject.isEmpty()) {
            Bank.Subject s = bank.subject(subject);
            if (s == null) {
                throw new IllegalArgumentException("找不到科目：" + subject);
            }
            topics.addAll(s.topics);
        } else {
            topics.addAll(bank.topics());
        }
        if (topics.isEmpty()) {
            throw new IllegalArgumentException("没有可练习的考点");
        }
        if ("weak".equals(mode)) {
            Collections.sort(topics, new Comparator<Bank.Topic>() {
                @Override
                public int compare(Bank.Topic a, Bank.Topic b) {
                    return Double.compare(weakScore(a), weakScore(b));
                }
            });
        } else {
            Collections.shuffle(topics);
        }
        int want = Math.max(1, Math.min(20, count));
        List<Bank.Question> picked = new ArrayList<Bank.Question>();
        Set<String> used = new HashSet<String>();
        // 先每个考点抽一道，保证“广度”；不够再补同考点的其他题。
        for (Bank.Topic t : topics) {
            if (picked.size() >= want) {
                break;
            }
            List<Bank.Question> candidates = new ArrayList<Bank.Question>();
            for (Bank.Question q : t.questions) {
                if (!onlyOriginal && q.original) {
                    // 允许原题；但变式抽中概率更高，避免每次都是同一道母题。
                }
                if (onlyOriginal && !q.original) {
                    continue;
                }
                candidates.add(q);
            }
            if (candidates.isEmpty()) {
                continue;
            }
            Collections.shuffle(candidates);
            for (Bank.Question q : candidates) {
                if (!used.contains(q.id)) {
                    picked.add(q);
                    used.add(q.id);
                    break;
                }
            }
        }
        if (picked.size() < want) {
            List<Bank.Question> rest = new ArrayList<Bank.Question>();
            for (Bank.Topic t : topics) {
                for (Bank.Question q : t.questions) {
                    if (onlyOriginal && !q.original) {
                        continue;
                    }
                    if (!used.contains(q.id)) {
                        rest.add(q);
                    }
                }
            }
            Collections.shuffle(rest);
            for (Bank.Question q : rest) {
                if (picked.size() >= want) {
                    break;
                }
                picked.add(q);
                used.add(q.id);
            }
        }
        List<Object> questions = new ArrayList<Object>();
        for (Bank.Question q : picked) {
            questions.add(q.toQuizJson());
        }
        Map<String, Object> m = new LinkedHashMap<String, Object>();
        m.put("questions", questions);
        m.put("count", questions.size());
        m.put("mode", mode == null || mode.isEmpty() ? "random" : mode);
        m.put("subject", subject == null ? "" : subject);
        m.put("topic", topic == null ? "" : topic);
        m.put("onlyOriginal", onlyOriginal);
        m.put("durationHint", questions.size() * 90);
        return m;
    }

    private double weakScore(Bank.Topic topic) {
        State.TopicStat ts = state.stats.topics.get(topic.id);
        if (ts == null || ts.answered == 0) {
            return -1; // 没碰过的考点优先
        }
        double acc = ts.correct * 100.0 / ts.answered;
        return acc + Math.min(30, wrongCountOfTopic(topic.id) * 3.0);
    }

    // ------------------------------------------------------------------
    // 答题
    // ------------------------------------------------------------------

    public synchronized Map<String, Object> answer(String qid, int choice, int seconds, int combo) {
        Bank.Question q = bank.question(qid);
        if (q == null) {
            throw new IllegalArgumentException("题目不存在：" + qid);
        }
        if (choice < 0 || choice > 3) {
            throw new IllegalArgumentException("选项必须是 0-3");
        }
        int elapsed = Math.max(1, Math.min(3600, seconds));
        boolean correct = choice == q.answer;
        String now = LocalDateTime.now().format(STAMP);

        state.stats.answered++;
        if (correct) {
            state.stats.correct++;
        }
        state.stats.totalSeconds += elapsed;
        state.stats.bestCombo = Math.max(state.stats.bestCombo, Math.max(0, Math.min(999, combo)));
        state.stats.lastAnsweredAt = now;

        State.SubjectStat ss = state.stats.subjects.get(q.subjectCode);
        if (ss == null) {
            ss = new State.SubjectStat();
            state.stats.subjects.put(q.subjectCode, ss);
        }
        ss.answered++;
        ss.seconds += elapsed;
        if (correct) {
            ss.correct++;
        }

        State.TopicStat ts = state.stats.topics.get(q.topicId);
        if (ts == null) {
            ts = new State.TopicStat();
            state.stats.topics.put(q.topicId, ts);
        }
        ts.answered++;
        ts.seconds += elapsed;
        ts.lastAt = now;
        if (correct) {
            ts.correct++;
        }

        State.QuestionStat qs = state.questionStats.get(qid);
        if (qs == null) {
            qs = new State.QuestionStat();
            state.questionStats.put(qid, qs);
        }
        qs.attempts++;
        qs.lastSeconds = elapsed;
        qs.lastChoice = choice;
        qs.lastAt = now;
        if (correct) {
            qs.correct++;
        }

        boolean suggestMaster = false;
        if (!correct) {
            State.WrongEntry entry = state.wrongBook.get(qid);
            if (entry == null) {
                entry = new State.WrongEntry();
                entry.qid = qid;
                entry.wrongAt = now;
                state.wrongBook.put(qid, entry);
            } else {
                entry.wrongCount++;
            }
            entry.selected = choice;
            entry.seconds = elapsed;
            entry.lastWrongAt = now;
            entry.mastered = false;
            entry.masteredAt = "";
        } else {
            State.WrongEntry entry = state.wrongBook.get(qid);
            if (entry != null) {
                entry.reviewCount++;
                entry.lastReviewAt = now;
                if (entry.reviewCount >= 2) {
                    suggestMaster = !entry.mastered;
                }
            }
        }

        State.Attempt attempt = new State.Attempt();
        attempt.qid = qid;
        attempt.choice = choice;
        attempt.correct = correct;
        attempt.seconds = elapsed;
        attempt.combo = Math.max(0, Math.min(999, combo));
        attempt.at = now;
        state.recent.add(attempt);
        while (state.recent.size() > 120) {
            state.recent.remove(0);
        }
        save();

        Map<String, Object> m = new LinkedHashMap<String, Object>();
        m.put("correct", correct);
        m.put("selected", choice);
        m.put("answer", q.answer);
        m.put("question", q.toFullJson());
        m.put("seconds", elapsed);
        m.put("suggestMaster", suggestMaster);
        m.put("topicProgress", Json.map(
                "answered", ts.answered,
                "correct", ts.correct,
                "accuracy", round1(ts.correct * 100.0 / ts.answered),
                "wrongCount", wrongCountOfTopic(q.topicId)));
        m.put("stats", Json.map(
                "answered", state.stats.answered,
                "correct", state.stats.correct,
                "accuracy", round1(state.stats.accuracy()),
                "bestCombo", state.stats.bestCombo));
        m.put("wrongTotal", state.wrongBook.size());
        m.put("message", correct
                ? correctMessage(combo)
                : "本题已归入错题档案，可在错题页查看错因分析、解题路径与巩固建议。");
        return m;
    }

    private static String correctMessage(int combo) {
        if (combo >= 10) {
            return "连续答对 10 题。";
        }
        if (combo >= 5) {
            return "连续答对 5 题。";
        }
        if (combo >= 3) {
            return "连续答对 3 题。";
        }
        return "作答正确。";
    }

    public synchronized Map<String, Object> completeSession(int total, int correct, int seconds) {
        if (total > 0) {
            state.stats.sessions++;
            if (correct >= total) {
                state.stats.perfectSessions++;
            }
        }
        save();
        Map<String, Object> m = new LinkedHashMap<String, Object>();
        m.put("sessions", state.stats.sessions);
        m.put("perfectSessions", state.stats.perfectSessions);
        m.put("totalAnswered", state.stats.answered);
        return m;
    }

    // ------------------------------------------------------------------
    // 错题本
    // ------------------------------------------------------------------

    public synchronized Map<String, Object> wrongBook(String status, String subject) {
        List<Map<String, Object>> list = new ArrayList<Map<String, Object>>();
        int total = 0;
        int mastered = 0;
        Map<String, Integer> bySubject = new LinkedHashMap<String, Integer>();
        for (State.WrongEntry entry : state.wrongBook.values()) {
            Bank.Question q = bank.question(entry.qid);
            if (q == null) {
                continue;
            }
            if (subject != null && !subject.isEmpty() && !subject.equals(q.subjectCode)) {
                continue;
            }
            if ("unmastered".equals(status) && entry.mastered) {
                continue;
            }
            if ("mastered".equals(status) && !entry.mastered) {
                continue;
            }
            total++;
            if (entry.mastered) {
                mastered++;
            }
            Integer old = bySubject.get(q.subjectName);
            bySubject.put(q.subjectName, old == null ? 1 : old + 1);
            list.add(wrongJson(entry, q));
        }
        Collections.sort(list, new Comparator<Map<String, Object>>() {
            @Override
            public int compare(Map<String, Object> a, Map<String, Object> b) {
                boolean am = Boolean.TRUE.equals(a.get("mastered"));
                boolean bm = Boolean.TRUE.equals(b.get("mastered"));
                if (am != bm) {
                    return am ? 1 : -1;
                }
                return String.valueOf(b.get("lastWrongAt")).compareTo(String.valueOf(a.get("lastWrongAt")));
            }
        });
        Map<String, Object> m = new LinkedHashMap<String, Object>();
        m.put("entries", list);
        m.put("total", total);
        m.put("mastered", mastered);
        m.put("unmastered", total - mastered);
        m.put("bySubject", bySubject);
        m.put("status", status == null ? "all" : status);
        return m;
    }

    private Map<String, Object> wrongJson(State.WrongEntry entry, Bank.Question q) {
        Bank.Topic topic = bank.topic(q.topicId);
        String selectedText = entry.selected >= 0 && entry.selected < q.options.size()
                ? q.options.get(entry.selected) : "（未记录）";
        String correctText = q.options.get(q.answer);
        Map<String, Object> m = new LinkedHashMap<String, Object>();
        m.put("id", q.id);
        m.put("qid", q.id);
        m.put("mastered", entry.mastered);
        m.put("selected", entry.selected);
        m.put("selectedText", selectedText);
        m.put("answer", q.answer);
        m.put("correctText", correctText);
        m.put("wrongCount", entry.wrongCount);
        m.put("reviewCount", entry.reviewCount);
        m.put("wrongAt", entry.wrongAt);
        m.put("lastWrongAt", entry.lastWrongAt);
        m.put("masteredAt", entry.masteredAt);
        m.put("seconds", entry.seconds);
        m.put("note", entry.note);
        m.put("question", q.toFullJson());
        m.put("topic", topic == null ? null : topic.toMetaJson());
        Map<String, Object> diagnosis = new LinkedHashMap<String, Object>();
        diagnosis.put("why", "本题选择 " + letter(entry.selected) + "「" + selectedText
                + "」，正确答案为 " + letter(q.answer) + "「" + correctText + "」。错因分析：" + q.pitfall);
        diagnosis.put("think", q.method);
        diagnosis.put("point", q.topicTitle + " · " + q.subjectName + " · 标签："
                + join(q.tags, " / "));
        diagnosis.put("memory", q.memory);
        diagnosis.put("action", "复习建议：① 回看考点「" + q.topicTitle
                + "」；② 合上解析，独立复述正确解题过程；③ 隔天重做，能独立完成后再标记为已掌握。");
        if (topic != null) {
            diagnosis.put("mustKnow", topic.mustKnow);
            diagnosis.put("topicSummary", topic.summary);
        }
        m.put("diagnosis", diagnosis);
        m.put("explanation", q.explanation);
        m.put("source", q.source);
        m.put("tags", q.tags);
        return m;
    }

    public synchronized Map<String, Object> updateNote(String qid, String note) {
        State.WrongEntry entry = state.wrongBook.get(qid);
        if (entry == null) {
            throw new IllegalArgumentException("错题本里没有这道题");
        }
        String clean = note == null ? "" : note.trim();
        if (clean.length() > 500) {
            clean = clean.substring(0, 500);
        }
        entry.note = clean;
        save();
        Bank.Question q = bank.question(qid);
        return q == null ? Json.map("ok", true) : wrongJson(entry, q);
    }

    public synchronized Map<String, Object> setMastered(String qid, boolean mastered) {
        State.WrongEntry entry = state.wrongBook.get(qid);
        if (entry == null) {
            throw new IllegalArgumentException("错题本里没有这道题");
        }
        entry.mastered = mastered;
        if (mastered) {
            entry.masteredAt = LocalDateTime.now().format(STAMP);
            entry.reviewCount++;
            entry.lastReviewAt = entry.masteredAt;
        } else {
            entry.masteredAt = "";
        }
        save();
        Map<String, Object> m = wrongBook("all", null);
        m.put("message", mastered ? "已标记为已掌握，建议隔天再复查一次。" : "已重新标记为待复盘。");
        return m;
    }

    // ------------------------------------------------------------------
    // 个人档案
    // ------------------------------------------------------------------

    public synchronized Map<String, Object> profile() {
        return RankService.compute(state, bank, scenes);
    }

    public synchronized Map<String, Object> updateSettings(boolean sound, boolean reduceMotion) {
        state.settings.sound = sound;
        state.settings.reduceMotion = reduceMotion;
        save();
        return state.settings.toJson();
    }

    public synchronized Map<String, Object> health() {
        return Json.map(
                "ok", true,
                "app", "408 补给站",
                "version", "1.0.0",
                "user", state.user,
                "answered", state.stats.answered,
                "topics", bank.totalTopics(),
                "questions", bank.totalQuestions(),
                "scenes", scenes.total(),
                "copyright", "本产品全部版权归 罗天祥 所有");
    }

    private Map<String, Object> appJson() {
        return Json.map(
                "name", "408 补给站",
                "subtitle", "把枯燥的 408，做成每天想打开的补给站",
                "version", "1.0.0",
                "author", "罗天祥",
                "copyright", "本产品全部版权归 罗天祥 所有",
                "scenes", scenes.total(),
                "subjects", 4,
                "topics", bank.totalTopics(),
                "questions", bank.totalQuestions());
    }

    private static String join(List<String> values, String sep) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < values.size(); i++) {
            if (i > 0) {
                sb.append(sep);
            }
            sb.append(values.get(i));
        }
        return sb.toString();
    }

    private static String letter(int index) {
        if (index < 0 || index > 3) {
            return "?";
        }
        return String.valueOf((char) ('A' + index));
    }

    private static double round1(double value) {
        return Math.round(value * 10.0) / 10.0;
    }
}
