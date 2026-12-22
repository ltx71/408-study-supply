package com.luotianxiang.kaoyan408;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 408 高频考点题库。
 *
 * <p>题库以 4 个 JSON 文件存放于 data/bank 下，启动时一次性载入内存并做完整性校验。
 * 每道题都带：解析、命题陷阱、正确思路、记忆锚点，供答题页与错题本复用。</p>
 *
 * 版权声明：本项目全部代码、文案、题目与视觉设计版权归 罗天祥 所有。
 */
public final class Bank {

    public static final class Question {
        public String id;
        public String topicId;
        public String subjectCode;
        public String subjectName;
        public String topicTitle;
        public boolean original;
        public int year;
        public String source;
        public String stem;
        public List<String> options;
        public int answer;
        public String explanation;
        public String pitfall;
        public String method;
        public String memory;
        public int difficulty;
        public int seconds;
        public List<String> tags;

        public Map<String, Object> toQuizJson() {
            Map<String, Object> m = new LinkedHashMap<String, Object>();
            m.put("id", id);
            m.put("subject", subjectCode);
            m.put("subjectName", subjectName);
            m.put("topic", topicId);
            m.put("topicTitle", topicTitle);
            m.put("original", original);
            m.put("year", year);
            m.put("source", source);
            m.put("stem", stem);
            m.put("options", options);
            m.put("difficulty", difficulty);
            m.put("seconds", seconds);
            m.put("tags", tags);
            return m;
        }

        public Map<String, Object> toFullJson() {
            Map<String, Object> m = toQuizJson();
            m.put("answer", answer);
            m.put("explanation", explanation);
            m.put("pitfall", pitfall);
            m.put("method", method);
            m.put("memory", memory);
            return m;
        }
    }

    public static final class Topic {
        public String id;
        public String subjectCode;
        public String subjectName;
        public String title;
        public int frequency;
        public List<Integer> years;
        public String summary;
        public List<String> mustKnow;
        public List<Question> questions;

        public Map<String, Object> toMetaJson() {
            Map<String, Object> m = new LinkedHashMap<String, Object>();
            m.put("id", id);
            m.put("subject", subjectCode);
            m.put("subjectName", subjectName);
            m.put("title", title);
            m.put("frequency", frequency);
            m.put("years", years);
            m.put("summary", summary);
            m.put("mustKnow", mustKnow);
            m.put("questionCount", questions.size());
            return m;
        }
    }

    public static final class Subject {
        public String code;
        public String name;
        public String color;
        public List<Topic> topics;
    }

    private final List<Subject> subjects;
    private final List<Topic> topics;
    private final List<Question> questions;
    private final Map<String, Subject> subjectMap;
    private final Map<String, Topic> topicMap;
    private final Map<String, Question> questionMap;

    private Bank(List<Subject> subjects) {
        this.subjects = Collections.unmodifiableList(subjects);
        List<Topic> allTopics = new ArrayList<Topic>();
        List<Question> allQuestions = new ArrayList<Question>();
        Map<String, Subject> sm = new LinkedHashMap<String, Subject>();
        Map<String, Topic> tm = new LinkedHashMap<String, Topic>();
        Map<String, Question> qm = new LinkedHashMap<String, Question>();
        for (Subject subject : subjects) {
            sm.put(subject.code, subject);
            for (Topic topic : subject.topics) {
                allTopics.add(topic);
                tm.put(topic.id, topic);
                for (Question q : topic.questions) {
                    allQuestions.add(q);
                    qm.put(q.id, q);
                }
            }
        }
        this.topics = Collections.unmodifiableList(allTopics);
        this.questions = Collections.unmodifiableList(allQuestions);
        this.subjectMap = Collections.unmodifiableMap(sm);
        this.topicMap = Collections.unmodifiableMap(tm);
        this.questionMap = Collections.unmodifiableMap(qm);
    }

    public static Bank load(Path bankDir) throws IOException {
        List<Subject> subjects = new ArrayList<Subject>();
        String[] files = {"ds.json", "co.json", "os.json", "cn.json"};
        for (String file : files) {
            Path path = bankDir.resolve(file);
            if (!Files.isRegularFile(path)) {
                throw new IOException("题库文件缺失：" + path);
            }
            String text = new String(Files.readAllBytes(path), StandardCharsets.UTF_8);
            subjects.add(parseSubject(Json.parseObject(text), file));
        }
        Bank bank = new Bank(subjects);
        bank.validate();
        return bank;
    }

    private static Subject parseSubject(Map<String, Object> root, String file) {
        Subject subject = new Subject();
        subject.code = requireString(root, "subject", file);
        subject.name = requireString(root, "name", file);
        subject.color = Json.str(root, "color", "#FF6B6B");
        List<Topic> topics = new ArrayList<Topic>();
        for (Object item : Json.asList(root.get("topics"))) {
            Map<String, Object> t = Json.asObject(item);
            Topic topic = new Topic();
            topic.id = requireString(t, "id", file);
            topic.subjectCode = subject.code;
            topic.subjectName = subject.name;
            topic.title = requireString(t, "title", file);
            topic.frequency = Json.integer(t, "frequency", 3);
            topic.years = new ArrayList<Integer>();
            Object yearsValue = t.get("years");
            if (yearsValue != null) {
                for (Object y : Json.asList(yearsValue)) {
                    if (y instanceof Number) {
                        topic.years.add(((Number) y).intValue());
                    }
                }
            }
            topic.summary = Json.str(t, "summary", "");
            topic.mustKnow = stringList(t.get("mustKnow"));
            topic.questions = new ArrayList<Question>();
            for (Object qItem : Json.asList(t.get("questions"))) {
                Map<String, Object> q = Json.asObject(qItem);
                Question question = new Question();
                question.id = requireString(q, "id", file);
                question.topicId = topic.id;
                question.subjectCode = subject.code;
                question.subjectName = subject.name;
                question.topicTitle = topic.title;
                question.original = Json.bool(q, "original", false);
                question.year = Json.integer(q, "year", 2024);
                question.source = Json.str(q, "source", "");
                question.stem = requireString(q, "stem", file);
                question.options = stringList(q.get("options"));
                question.answer = Json.integer(q, "answer", -1);
                question.explanation = Json.str(q, "explanation", "");
                question.pitfall = Json.str(q, "pitfall", "");
                question.method = Json.str(q, "method", "");
                question.memory = Json.str(q, "memory", "");
                question.difficulty = Json.integer(q, "difficulty", 3);
                question.seconds = Json.integer(q, "seconds", 90);
                question.tags = stringList(q.get("tags"));
                // Compatibility with the original, external ds.json. Never rewrite the user's bank.
                if ("ds-01-q2".equals(question.id) && "设 n 为正整数，下列递归函数 f 的时间复杂度是（　）。 int f(int n) { if (n <= 1) return 1; return f(n / 2) + n; }".equals(question.stem)
                        && question.answer == 0 && question.explanation.contains("每层的加法代价 n")) {
                    question.options = java.util.Arrays.asList("Θ(n)", "Θ(log₂n)", "Θ(n log₂n)", "Θ(n²)");
                    question.stem = "设 n 是正整数，在定长整数运算为常数代价、忽略数值溢出的模型中，以下递归函数的渐近紧确时间界是（　）。 int f(int n) { if (n <= 1) return 1; return f(n / 2) + n; }";
                    question.answer = 1;
                    question.explanation = "每次调用只递归一次，问题规模向下取整减半。表达式中的 + n 是一次加法，所以 T(n)=T(⌊n/2⌋)+Θ(1)。从 n 到 1 需要 ⌊log₂n⌋ 次折半，总时间为 Θ(log₂n)。";
                    question.pitfall = "加数的大小和加法执行次数不同。只有每层另做与当前规模成正比的工作时，才会出现线性层代价。";
                    question.method = "用 n=8 跟踪调用。依次进入 8、4、2、1，返回时依次加 2、4、8，共做三次加法。";
                    question.memory = "先数每次调用的分支数和本层操作数，再按层求和。";
                }
                topic.questions.add(question);
            }
            topics.add(topic);
        }
        subject.topics = topics;
        return subject;
    }

    private static String requireString(Map<String, Object> map, String key, String file) {
        String value = Json.str(map, key, "").trim();
        if (value.isEmpty()) {
            throw new IllegalArgumentException("题库 " + file + " 缺少字段 " + key);
        }
        return value;
    }

    private static List<String> stringList(Object value) {
        List<String> list = new ArrayList<String>();
        if (value == null) {
            return list;
        }
        for (Object item : Json.asList(value)) {
            if (item != null) {
                list.add(String.valueOf(item));
            }
        }
        return Collections.unmodifiableList(list);
    }

    private void validate() {
        if (subjects.size() != 4) {
            throw new IllegalArgumentException("题库必须包含 4 个科目，实际 " + subjects.size());
        }
        if (questions.isEmpty()) {
            throw new IllegalArgumentException("题库为空");
        }
        for (Question q : questions) {
            if (q.options.size() != 4) {
                throw new IllegalArgumentException("题目 " + q.id + " 必须有 4 个选项");
            }
            if (q.answer < 0 || q.answer > 3) {
                throw new IllegalArgumentException("题目 " + q.id + " 的 answer 必须在 0-3");
            }
            if (q.explanation.isEmpty() || q.pitfall.isEmpty() || q.method.isEmpty()) {
                throw new IllegalArgumentException("题目 " + q.id + " 缺少解析/陷阱/方法字段");
            }
            if (q.seconds < 10 || q.seconds > 600) {
                throw new IllegalArgumentException("题目 " + q.id + " 的建议秒数异常");
            }
        }
        for (Topic t : topics) {
            if (t.questions.size() < 4) {
                throw new IllegalArgumentException("考点 " + t.id + " 题目不足 4 道");
            }
        }
    }

    public List<Subject> subjects() {
        return subjects;
    }

    public List<Topic> topics() {
        return topics;
    }

    public List<Question> questions() {
        return questions;
    }

    public Subject subject(String code) {
        return subjectMap.get(code);
    }

    public Topic topic(String id) {
        return topicMap.get(id);
    }

    public Question question(String id) {
        return questionMap.get(id);
    }

    public int totalQuestions() {
        return questions.size();
    }

    public int totalTopics() {
        return topics.size();
    }

    public List<Question> questionsOf(String subjectCode, String topicId) {
        List<Question> result = new ArrayList<Question>();
        for (Question q : questions) {
            if (subjectCode != null && !subjectCode.isEmpty() && !subjectCode.equals(q.subjectCode)) {
                continue;
            }
            if (topicId != null && !topicId.isEmpty() && !topicId.equals(q.topicId)) {
                continue;
            }
            result.add(q);
        }
        return result;
    }
}
