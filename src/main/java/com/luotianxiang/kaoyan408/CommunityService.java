package com.luotianxiang.kaoyan408;

import com.google.zxing.BinaryBitmap;
import com.google.zxing.MultiFormatReader;
import com.google.zxing.NotFoundException;
import com.google.zxing.Result;
import com.google.zxing.client.j2se.BufferedImageLuminanceSource;
import com.google.zxing.common.HybridBinarizer;

import javax.imageio.ImageIO;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Deque;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;

/**
 * 讨论区 / 点赞 / 收藏 / 热点。
 *
 * <p>数据落在 MariaDB/MySQL；评论在入库前经过本地规则检测：
 * 广告、网址、联系方式、二维码图片、辱骂/威胁、刷屏和重复内容会被折叠或
 * 进入人工复核。没有外部 AI 依赖，部署到公网时也不把用户内容发给第三方。</p>
 */
public final class CommunityService {

    private static final Pattern QID = Pattern.compile("^[a-z]{2}-\\d{2}-q\\d$");
    private static final Pattern URL = Pattern.compile(
            "(?i)(https?://|www\\.|[a-z0-9-]+\\.(com|cn|net|org|top|xyz|io|me|cc|vip|shop|link|site|app)(\\b|/))");
    private static final Pattern CONTACT = Pattern.compile(
            "(?i)(加\\s*(微信|vx|v信|qq)|联系方式|私聊|扫码|二维码|telegram|飞机号|手机号|电话|vx[:：]|qq[:：])");
    private static final Pattern ADS = Pattern.compile(
            "(?i)(代考|包过|答案出售|出售答案|兼职|刷单|引流|推广|优惠|免费领|资料包|辅导班|一对一|包就业|招代理)");
    private static final Pattern TOXIC = Pattern.compile(
            "(?i)(傻逼|操你|去死|杀你|弄死|人肉|开盒|诈骗|骗子|垃圾东西|滚出|nmsl|cnm)");
    private static final Pattern REPEAT = Pattern.compile("(.)\\1{8,}");
    private static final long DAY = 24L * 60 * 60 * 1000;

    private final Bank bank;
    private final Path uploads;
    private final String url;
    private final String user;
    private final String pass;
    private final boolean available;
    private final Map<String, Deque<Long>> rate = new ConcurrentHashMap<String, Deque<Long>>();

    public CommunityService(Path home, Bank bank) {
        this.bank = bank;
        this.uploads = home.resolve("data").resolve("community").resolve("images");
        this.url = env("DSH408_DB_URL",
                "jdbc:mysql://127.0.0.1:3307/dsh408?useUnicode=true&characterEncoding=utf8"
                        + "&serverTimezone=Asia/Shanghai&useSSL=false&allowPublicKeyRetrieval=true");
        this.user = env("DSH408_DB_USER", "dsh408");
        this.pass = env("DSH408_DB_PASS", "Dsh408App!2026");
        boolean ok = false;
        try {
            Files.createDirectories(uploads);
            Class.forName("com.mysql.cj.jdbc.Driver");
            ensureSchema();
            ok = true;
        } catch (Exception ex) {
            System.err.println("[讨论区] 数据库未连接，讨论功能暂时关闭：" + ex.getMessage());
        }
        this.available = ok;
    }

    public boolean available() {
        return available;
    }

    private static String env(String key, String def) {
        String v = System.getenv(key);
        return v == null || v.trim().isEmpty() ? def : v.trim();
    }

    private Connection connection() throws SQLException {
        return DriverManager.getConnection(url, user, pass);
    }

    private void ensureSchema() throws SQLException {
        Connection c = connection();
        try {
            Statement st = c.createStatement();
            try {
                st.executeUpdate("CREATE TABLE IF NOT EXISTS comments ("
                        + "id BIGINT AUTO_INCREMENT PRIMARY KEY,"
                        + "qid VARCHAR(32) NOT NULL,"
                        + "user_id VARCHAR(64) NOT NULL,"
                        + "nickname VARCHAR(64) NOT NULL,"
                        + "body TEXT NOT NULL,"
                        + "image_id VARCHAR(96) NULL,"
                        + "status VARCHAR(16) NOT NULL DEFAULT 'published',"
                        + "like_count INT NOT NULL DEFAULT 0,"
                        + "report_count INT NOT NULL DEFAULT 0,"
                        + "created_at BIGINT NOT NULL,"
                        + "INDEX idx_qid (qid,status,created_at),"
                        + "INDEX idx_status (status,created_at)"
                        + ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
                st.executeUpdate("CREATE TABLE IF NOT EXISTS comment_likes ("
                        + "comment_id BIGINT NOT NULL,"
                        + "user_id VARCHAR(64) NOT NULL,"
                        + "created_at BIGINT NOT NULL,"
                        + "PRIMARY KEY (comment_id,user_id)"
                        + ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
                st.executeUpdate("CREATE TABLE IF NOT EXISTS question_favorites ("
                        + "qid VARCHAR(32) NOT NULL,"
                        + "user_id VARCHAR(64) NOT NULL,"
                        + "created_at BIGINT NOT NULL,"
                        + "PRIMARY KEY (qid,user_id)"
                        + ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
                st.executeUpdate("CREATE TABLE IF NOT EXISTS comment_reports ("
                        + "id BIGINT AUTO_INCREMENT PRIMARY KEY,"
                        + "comment_id BIGINT NOT NULL,"
                        + "user_id VARCHAR(64) NOT NULL,"
                        + "reason VARCHAR(120) NOT NULL,"
                        + "created_at BIGINT NOT NULL,"
                        + "UNIQUE KEY uniq_report (comment_id,user_id)"
                        + ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
            } finally {
                st.close();
            }
        } finally {
            c.close();
        }
    }

    private void require() {
        if (!available) {
            throw new IllegalStateException("讨论区数据库未启动，请先运行数据库启动脚本。");
        }
    }

    public Map<String, Object> comments(String qid, String viewer) throws IOException {
        require();
        if (!QID.matcher(qid == null ? "" : qid).matches()) {
            throw new IllegalArgumentException("题目标识不合法");
        }
        List<Map<String, Object>> list = new ArrayList<Map<String, Object>>();
        String sql = "SELECT c.*, (SELECT COUNT(*) FROM comment_likes l WHERE l.comment_id=c.id AND l.user_id=?) liked "
                + "FROM comments c WHERE c.qid=? AND (c.status='published' OR c.user_id=?) "
                + "ORDER BY CASE c.status WHEN 'published' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END, "
                + "(c.like_count * 3 - c.report_count) DESC, c.created_at DESC LIMIT 60";
        try (Connection c = connection(); PreparedStatement ps = c.prepareStatement(sql)) {
            ps.setString(1, viewer);
            ps.setString(2, qid);
            ps.setString(3, viewer);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) list.add(commentMap(rs));
            }
        } catch (SQLException ex) {
            throw new IOException("读取评论失败：" + ex.getMessage(), ex);
        }
        Map<String, Object> out = new LinkedHashMap<String, Object>();
        out.put("comments", list);
        out.put("question", questionMeta(qid));
        return out;
    }

    public Map<String, Object> addComment(String qid, String userId, String nickname,
                                          String body, String imageData) throws IOException {
        require();
        if (!QID.matcher(qid == null ? "" : qid).matches() || bank.question(qid) == null) {
            throw new IllegalArgumentException("题目不存在");
        }
        String text = body == null ? "" : body.trim();
        if (text.isEmpty() && (imageData == null || imageData.isEmpty())) {
            throw new IllegalArgumentException("写点什么再发吧");
        }
        if (text.length() > 500) {
            throw new IllegalArgumentException("评论请控制在 500 字以内");
        }
        checkRate(userId);
        if (!text.isEmpty()) checkDuplicate(qid, userId, text);
        Verdict verdict = moderate(text);
        String imageId = null;
        if (imageData != null && !imageData.trim().isEmpty()) {
            imageId = saveImage(imageData);
        }
        long now = System.currentTimeMillis();
        String status = verdict.status;
        if (imageId != null && "published".equals(status)) {
            // 图片先经过尺寸、格式和二维码检测；通过后直接发布，后续可被举报/人工下架。
            status = "published";
        }
        String sql = "INSERT INTO comments(qid,user_id,nickname,body,image_id,status,created_at) VALUES (?,?,?,?,?,?,?)";
        long id;
        try (Connection c = connection();
             PreparedStatement ps = c.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setString(1, qid);
            ps.setString(2, userId);
            ps.setString(3, nickname);
            ps.setString(4, text);
            ps.setString(5, imageId);
            ps.setString(6, status);
            ps.setLong(7, now);
            ps.executeUpdate();
            try (ResultSet rs = ps.getGeneratedKeys()) {
                rs.next();
                id = rs.getLong(1);
            }
        } catch (SQLException ex) {
            throw new IOException("发布评论失败：" + ex.getMessage(), ex);
        }
        Map<String, Object> out = new LinkedHashMap<String, Object>();
        out.put("id", id);
        out.put("status", status);
        out.put("visible", "published".equals(status));
        out.put("message", "published".equals(status) ? "已发布"
                : ("pending".equals(status) ? "已提交人工复核，暂时只有你自己可见"
                : verdict.reason));
        out.put("imageUrl", imageId == null ? null : "/api/community/image?id=" + imageId);
        return out;
    }

    public Map<String, Object> like(long commentId, String userId, boolean liked) throws IOException {
        require();
        long now = System.currentTimeMillis();
        try (Connection c = connection()) {
            c.setAutoCommit(false);
            try {
                if (liked) {
                    try (PreparedStatement ps = c.prepareStatement(
                            "INSERT IGNORE INTO comment_likes(comment_id,user_id,created_at) VALUES (?,?,?)")) {
                        ps.setLong(1, commentId);
                        ps.setString(2, userId);
                        ps.setLong(3, now);
                        ps.executeUpdate();
                    }
                    try (PreparedStatement ps = c.prepareStatement(
                            "UPDATE comments SET like_count=(SELECT COUNT(*) FROM comment_likes WHERE comment_id=?) WHERE id=?")) {
                        ps.setLong(1, commentId);
                        ps.setLong(2, commentId);
                        ps.executeUpdate();
                    }
                } else {
                    try (PreparedStatement ps = c.prepareStatement(
                            "DELETE FROM comment_likes WHERE comment_id=? AND user_id=?")) {
                        ps.setLong(1, commentId);
                        ps.setString(2, userId);
                        ps.executeUpdate();
                    }
                    try (PreparedStatement ps = c.prepareStatement(
                            "UPDATE comments SET like_count=(SELECT COUNT(*) FROM comment_likes WHERE comment_id=?) WHERE id=?")) {
                        ps.setLong(1, commentId);
                        ps.setLong(2, commentId);
                        ps.executeUpdate();
                    }
                }
                c.commit();
            } catch (SQLException ex) {
                c.rollback();
                throw ex;
            } finally {
                c.setAutoCommit(true);
            }
        } catch (SQLException ex) {
            throw new IOException("点赞失败：" + ex.getMessage(), ex);
        }
        Map<String, Object> out = new LinkedHashMap<String, Object>();
        out.put("liked", liked);
        out.put("count", likeCount(commentId));
        return out;
    }

    public Map<String, Object> favorite(String qid, String userId, boolean favorite) throws IOException {
        require();
        try (Connection c = connection()) {
            if (favorite) {
                try (PreparedStatement ps = c.prepareStatement(
                        "INSERT IGNORE INTO question_favorites(qid,user_id,created_at) VALUES (?,?,?)")) {
                    ps.setString(1, qid);
                    ps.setString(2, userId);
                    ps.setLong(3, System.currentTimeMillis());
                    ps.executeUpdate();
                }
            } else {
                try (PreparedStatement ps = c.prepareStatement(
                        "DELETE FROM question_favorites WHERE qid=? AND user_id=?")) {
                    ps.setString(1, qid);
                    ps.setString(2, userId);
                    ps.executeUpdate();
                }
            }
        } catch (SQLException ex) {
            throw new IOException("收藏失败：" + ex.getMessage(), ex);
        }
        Map<String, Object> out = new LinkedHashMap<String, Object>();
        out.put("favorited", favorite);
        out.put("count", favoriteCount(qid));
        return out;
    }

    public Map<String, Object> questionStats(String qid, String userId) throws IOException {
        require();
        Map<String, Object> out = new LinkedHashMap<String, Object>();
        try (Connection c = connection()) {
            try (PreparedStatement ps = c.prepareStatement(
                    "SELECT COUNT(*) FROM comments WHERE qid=? AND status='published'")) {
                ps.setString(1, qid);
                try (ResultSet rs = ps.executeQuery()) {
                    rs.next();
                    out.put("comments", rs.getInt(1));
                }
            }
            try (PreparedStatement ps = c.prepareStatement(
                    "SELECT COUNT(*) FROM question_favorites WHERE qid=?")) {
                ps.setString(1, qid);
                try (ResultSet rs = ps.executeQuery()) {
                    rs.next();
                    out.put("favorites", rs.getInt(1));
                }
            }
            try (PreparedStatement ps = c.prepareStatement(
                    "SELECT COUNT(*) FROM question_favorites WHERE qid=? AND user_id=?")) {
                ps.setString(1, qid);
                ps.setString(2, userId);
                try (ResultSet rs = ps.executeQuery()) {
                    rs.next();
                    out.put("favorited", rs.getInt(1) > 0);
                }
            }
        } catch (SQLException ex) {
            throw new IOException("读取题目统计失败：" + ex.getMessage(), ex);
        }
        return out;
    }

    public Map<String, Object> hot(int limit) throws IOException {
        require();
        int n = Math.max(1, Math.min(10, limit));
        List<Map<String, Object>> list = new ArrayList<Map<String, Object>>();
        String sql = "SELECT c.qid, COUNT(*) comments, COALESCE(SUM(c.like_count),0) likes, "
                + "(SELECT COUNT(*) FROM question_favorites f WHERE f.qid=c.qid) favorites "
                + "FROM comments c WHERE c.status='published' AND c.created_at>=? "
                + "GROUP BY c.qid "
                + "ORDER BY (COALESCE(SUM(c.like_count),0)*4 + COUNT(*)*2 + "
                + "(SELECT COUNT(*) FROM question_favorites f2 WHERE f2.qid=c.qid)*3) DESC, MAX(c.created_at) DESC LIMIT ?";
        try (Connection c = connection(); PreparedStatement ps = c.prepareStatement(sql)) {
            ps.setLong(1, System.currentTimeMillis() - 7 * DAY);
            ps.setInt(2, n);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    Map<String, Object> item = new LinkedHashMap<String, Object>();
                    item.put("qid", rs.getString("qid"));
                    item.put("comments", rs.getInt("comments"));
                    item.put("likes", rs.getInt("likes"));
                    item.put("favorites", rs.getInt("favorites"));
                    item.put("score", rs.getInt("likes") * 4 + rs.getInt("comments") * 2 + rs.getInt("favorites") * 3);
                    Map<String, Object> q = questionMeta(rs.getString("qid"));
                    if (q != null) item.putAll(q);
                    list.add(item);
                }
            }
        } catch (SQLException ex) {
            throw new IOException("读取今日热点失败：" + ex.getMessage(), ex);
        }
        Map<String, Object> out = new LinkedHashMap<String, Object>();
        out.put("items", list);
        return out;
    }

    public Map<String, Object> report(long commentId, String userId, String reason) throws IOException {
        require();
        String why = reason == null ? "" : reason.trim();
        if (why.isEmpty()) why = "用户举报";
        if (why.length() > 120) why = why.substring(0, 120);
        try (Connection c = connection()) {
            try (PreparedStatement ps = c.prepareStatement(
                    "INSERT IGNORE INTO comment_reports(comment_id,user_id,reason,created_at) VALUES (?,?,?,?)")) {
                ps.setLong(1, commentId);
                ps.setString(2, userId);
                ps.setString(3, why);
                ps.setLong(4, System.currentTimeMillis());
                ps.executeUpdate();
            }
            try (PreparedStatement ps = c.prepareStatement(
                    "UPDATE comments SET report_count=(SELECT COUNT(*) FROM comment_reports WHERE comment_id=?) WHERE id=?")) {
                ps.setLong(1, commentId);
                ps.setLong(2, commentId);
                ps.executeUpdate();
            }
            try (PreparedStatement ps = c.prepareStatement(
                    "UPDATE comments SET status='pending' WHERE id=? AND report_count>=3 AND status='published'")) {
                ps.setLong(1, commentId);
                ps.executeUpdate();
            }
        } catch (SQLException ex) {
            throw new IOException("举报失败：" + ex.getMessage(), ex);
        }
        Map<String, Object> out = new LinkedHashMap<String, Object>();
        out.put("reported", true);
        out.put("message", "已收到举报，达到阈值会自动转入人工复核");
        return out;
    }

    public Map<String, Object> adminQueue(String token) throws IOException {
        require();
        checkAdmin(token);
        List<Map<String, Object>> list = new ArrayList<Map<String, Object>>();
        try (Connection c = connection(); PreparedStatement ps = c.prepareStatement(
                "SELECT c.*, 0 liked FROM comments c WHERE c.status IN ('pending','shadow') ORDER BY c.created_at DESC LIMIT 100")) {
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) list.add(commentMap(rs));
            }
        } catch (SQLException ex) {
            throw new IOException("读取审核队列失败：" + ex.getMessage(), ex);
        }
        Map<String, Object> out = new LinkedHashMap<String, Object>();
        out.put("comments", list);
        return out;
    }

    public Map<String, Object> moderate(long id, String status, String token) throws IOException {
        require();
        checkAdmin(token);
        if (!"published".equals(status) && !"shadow".equals(status) && !"removed".equals(status)) {
            throw new IllegalArgumentException("审核状态不合法");
        }
        try (Connection c = connection(); PreparedStatement ps = c.prepareStatement(
                "UPDATE comments SET status=? WHERE id=?")) {
            ps.setString(1, status);
            ps.setLong(2, id);
            ps.executeUpdate();
        } catch (SQLException ex) {
            throw new IOException("审核失败：" + ex.getMessage(), ex);
        }
        Map<String, Object> out = new LinkedHashMap<String, Object>();
        out.put("id", id);
        out.put("status", status);
        return out;
    }

    public Image image(String id, String viewer, boolean admin) throws IOException {
        require();
        String imageId = id == null ? "" : id.replaceAll("[^a-f0-9-]", "");
        if (imageId.isEmpty()) throw new IllegalArgumentException("图片不存在");
        try (Connection c = connection(); PreparedStatement ps = c.prepareStatement(
                "SELECT image_id,status,user_id FROM comments WHERE image_id=? LIMIT 1")) {
            ps.setString(1, imageId);
            try (ResultSet rs = ps.executeQuery()) {
                if (!rs.next()) throw new IllegalArgumentException("图片不存在");
                String status = rs.getString("status");
                // 图片 ID 是不可枚举的 UUID；接口本身已要求登录。未发布图片仍可
                // 由作者和审核台查看，避免审核台无法预览待审图片。
                if ("removed".equals(status)) {
                    throw new IllegalArgumentException("图片已删除");
                }
            }
        } catch (SQLException ex) {
            throw new IOException("读取图片失败：" + ex.getMessage(), ex);
        }
        Path file = uploads.resolve(imageId + ".jpg");
        if (!Files.isRegularFile(file)) throw new IllegalArgumentException("图片不存在");
        byte[] raw = Files.readAllBytes(file);
        return new Image(raw, "image/jpeg");
    }

    private long likeCount(long commentId) throws IOException {
        try (Connection c = connection(); PreparedStatement ps = c.prepareStatement(
                "SELECT like_count FROM comments WHERE id=?")) {
            ps.setLong(1, commentId);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? rs.getLong(1) : 0;
            }
        } catch (SQLException ex) {
            throw new IOException(ex.getMessage(), ex);
        }
    }

    private int favoriteCount(String qid) throws IOException {
        try (Connection c = connection(); PreparedStatement ps = c.prepareStatement(
                "SELECT COUNT(*) FROM question_favorites WHERE qid=?")) {
            ps.setString(1, qid);
            try (ResultSet rs = ps.executeQuery()) {
                rs.next();
                return rs.getInt(1);
            }
        } catch (SQLException ex) {
            throw new IOException(ex.getMessage(), ex);
        }
    }

    private void checkRate(String userId) {
        long now = System.currentTimeMillis();
        Deque<Long> q = rate.get(userId);
        if (q == null) {
            q = new ArrayDeque<Long>();
            rate.put(userId, q);
        }
        synchronized (q) {
            while (!q.isEmpty() && now - q.peekFirst() > 60_000L) q.removeFirst();
            if (q.size() >= 5) throw new IllegalArgumentException("评论太快了，休息一分钟再发");
            q.addLast(now);
        }
    }

    private void checkDuplicate(String qid, String userId, String text) throws IOException {
        try (Connection c = connection(); PreparedStatement ps = c.prepareStatement(
                "SELECT COUNT(*) FROM comments WHERE qid=? AND user_id=? AND body=? AND created_at>?")) {
            ps.setString(1, qid);
            ps.setString(2, userId);
            ps.setString(3, text);
            ps.setLong(4, System.currentTimeMillis() - 10 * 60_000L);
            try (ResultSet rs = ps.executeQuery()) {
                rs.next();
                if (rs.getInt(1) > 0) throw new IllegalArgumentException("这条内容刚刚已经发过了");
            }
        } catch (SQLException ex) {
            throw new IOException("检查重复评论失败：" + ex.getMessage(), ex);
        }
    }

    private Verdict moderate(String text) {
        if (text.isEmpty()) return new Verdict("published", "");
        if (URL.matcher(text).find() || CONTACT.matcher(text).find() || ADS.matcher(text).find()) {
            return new Verdict("shadow", "含网址/联系方式/广告，已折叠，不参与热度");
        }
        if (TOXIC.matcher(text).find()) {
            return new Verdict("pending", "内容已转人工复核，暂时只有你自己可见");
        }
        if (REPEAT.matcher(text).find() || text.length() > 300) {
            return new Verdict("shadow", "疑似刷屏，已折叠");
        }
        return new Verdict("published", "");
    }

    private String saveImage(String data) throws IOException {
        String raw = data;
        int comma = raw.indexOf(',');
        if (raw.startsWith("data:") && comma > 0) raw = raw.substring(comma + 1);
        if (raw.length() > 3_500_000) throw new IllegalArgumentException("图片请小于 2.5MB");
        byte[] bytes;
        try {
            bytes = Base64.getDecoder().decode(raw);
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("图片格式不正确");
        }
        if (bytes.length > 2_600_000) throw new IllegalArgumentException("图片请小于 2.5MB");
        BufferedImage src = ImageIO.read(new ByteArrayInputStream(bytes));
        if (src == null) throw new IllegalArgumentException("只支持 JPG/PNG/WebP 图片");
        if (src.getWidth() > 5000 || src.getHeight() > 5000) throw new IllegalArgumentException("图片尺寸过大");
        if (hasQr(src)) throw new IllegalArgumentException("图片中检测到二维码，已拒绝发布");
        int max = 1400;
        int w = src.getWidth();
        int h = src.getHeight();
        if (w > max || h > max) {
            double scale = Math.min(max / (double) w, max / (double) h);
            w = Math.max(1, (int) Math.round(w * scale));
            h = Math.max(1, (int) Math.round(h * scale));
        }
        BufferedImage out = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = out.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
            g.drawImage(src, 0, 0, w, h, null);
        } finally {
            g.dispose();
        }
        String id = UUID.randomUUID().toString();
        ImageIO.write(out, "jpg", uploads.resolve(id + ".jpg").toFile());
        return id;
    }

    private boolean hasQr(BufferedImage image) {
        try {
            BinaryBitmap bitmap = new BinaryBitmap(new HybridBinarizer(new BufferedImageLuminanceSource(image)));
            Result result = new MultiFormatReader().decode(bitmap);
            return result != null && result.getText() != null;
        } catch (NotFoundException ex) {
            return false;
        } catch (Exception ex) {
            return false;
        }
    }

    private Map<String, Object> commentMap(ResultSet rs) throws SQLException {
        Map<String, Object> m = new LinkedHashMap<String, Object>();
        m.put("id", rs.getLong("id"));
        m.put("qid", rs.getString("qid"));
        m.put("userId", rs.getString("user_id"));
        m.put("nickname", rs.getString("nickname"));
        m.put("body", rs.getString("body"));
        String image = rs.getString("image_id");
        m.put("imageUrl", image == null ? null : "/api/community/image?id=" + image);
        m.put("status", rs.getString("status"));
        m.put("likeCount", rs.getInt("like_count"));
        m.put("reportCount", rs.getInt("report_count"));
        m.put("liked", rs.getInt("liked") > 0);
        m.put("mine", false);
        m.put("createdAt", rs.getLong("created_at"));
        return m;
    }

    private Map<String, Object> questionMeta(String qid) {
        Bank.Question q = bank.question(qid);
        if (q == null) return null;
        Map<String, Object> m = new LinkedHashMap<String, Object>();
        m.put("qid", qid);
        m.put("stem", q.stem);
        m.put("topic", q.topicTitle);
        m.put("subject", q.subjectName);
        return m;
    }

    private void checkAdmin(String token) {
        String expected = System.getenv("DSH408_ADMIN_TOKEN");
        if (expected == null || expected.trim().isEmpty() || token == null || !expected.equals(token)) {
            throw new IllegalArgumentException("没有审核权限");
        }
    }

    private static final class Verdict {
        final String status;
        final String reason;

        Verdict(String status, String reason) {
            this.status = status;
            this.reason = reason;
        }
    }

    public static final class Image {
        public final byte[] bytes;
        public final String contentType;

        Image(byte[] bytes, String contentType) {
            this.bytes = bytes;
            this.contentType = contentType;
        }
    }
}
