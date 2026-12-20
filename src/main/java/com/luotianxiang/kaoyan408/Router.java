package com.luotianxiang.kaoyan408;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.RandomAccessFile;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.CRC32;
import java.util.zip.GZIPOutputStream;

/**
 * 路由：/api/* 走 JSON 接口，其余走静态网页。
 *
 * <p>没有引入任何 Web 框架，使用 JDK 自带的 com.sun.net.httpserver。
 * 这样作品可以只依赖 JRE 8 运行，离线、拷走即用。</p>
 *
 * 版权声明：本项目全部代码、文案、题目与视觉设计版权归 罗天祥 所有。
 */
public final class Router implements HttpHandler {

    private static final int MAX_BODY = 4 * 1024 * 1024;
    private static final int COMPRESS_MIN = 1024;
    private static final String[] STYLE_ORDER = {
            "base.css", "components.css", "scene.css", "pages.css", "liquid.css", "motion.css", "community.css", "typography.css", "music.css", "spaces.css", "spaces-v15.css", "spaces-v16.css", "principles.css",
    };
    private static final String ALL_CSS = "css/all.css";

    /** 静态资源只读一次：jar 里的条目解压一次、gzip 一次，之后直接复用。 */
    private static final class StaticAsset {
        final byte[] raw;
        final byte[] gzip;
        final String etag;
        final String contentType;

        StaticAsset(byte[] raw, byte[] gzip, String etag, String contentType) {
            this.raw = raw;
            this.gzip = gzip;
            this.etag = etag;
            this.contentType = contentType;
        }
    }

    private final Map<String, StaticAsset> staticCache =
            new ConcurrentHashMap<String, StaticAsset>();
    private final Map<Boolean, StaticAsset> indexCache =
            new ConcurrentHashMap<Boolean, StaticAsset>();

    private final StoreManager stores;
    private final AccessService access;
    private final Bank bank;
    private final SceneCatalog scenes;
    private final Path home;
    private final CommunityService community;
    private final MusicService music;
    private final String version = App.VERSION;

    public Router(StoreManager stores, AccessService access, Bank bank, SceneCatalog scenes, Path home) {
        this.stores = stores;
        this.access = access;
        this.bank = bank;
        this.scenes = scenes;
        this.home = home;
        this.community = new CommunityService(home, bank);
        this.music = new MusicService(home.resolve("data"));
    }

    @Override
    public void handle(HttpExchange exchange) throws IOException {
        String path = exchange.getRequestURI().getPath();
        try {
            if (path != null && path.startsWith("/api/")) {
                handleApi(exchange, path);
            } else {
                handleStatic(exchange, path);
            }
        } catch (IllegalArgumentException ex) {
            sendError(exchange, 400, ex.getMessage());
        } catch (IllegalStateException ex) {
            System.err.println("[错误] " + path + " -> " + ex.getMessage());
            sendError(exchange, 500, "服务器保存数据时出了点问题，请查看控制台日志。");
        } catch (Exception ex) {
            System.err.println("[异常] " + path);
            ex.printStackTrace();
            sendError(exchange, 500, "服务器开小差了，请稍后再试。");
        } finally {
            exchange.close();
        }
    }

    // ------------------------------------------------------------------
    // API
    // ------------------------------------------------------------------

    private void handleApi(HttpExchange exchange, String path) throws IOException {
        String method = exchange.getRequestMethod();
        Map<String, String> query = parseQuery(exchange.getRequestURI().getRawQuery());

        if ("OPTIONS".equalsIgnoreCase(method)) {
            exchange.getResponseHeaders().set("Allow", "GET,POST,OPTIONS");
            exchange.sendResponseHeaders(204, -1);
            return;
        }

        // 公开接口：健康检查、版本、进入空间。
        if ("/api/health".equals(path)) {
            requireMethod(method, "GET");
            sendOk(exchange, Json.map(
                    "ok", true,
                    "app", App.APP_NAME,
                    "version", App.VERSION,
                    "topics", bank.totalTopics(),
                    "questions", bank.totalQuestions(),
                    "scenes", scenes.total(),
                    // 不把服务器本地绝对路径暴露到公网。
                    "accessCodeFile", "data/access-code.txt",
                    "copyright", App.COPYRIGHT));
            return;
        }
        if ("/api/version".equals(path)) {
            requireMethod(method, "GET");
            sendOk(exchange, Json.map("version", version,
                    "java", System.getProperty("java.version"),
                    "copyright", App.COPYRIGHT));
            return;
        }
        if ("/api/auth/status".equals(path)) {
            requireMethod(method, "GET");
            AccessService.Session current = access.current(exchange);
            // 已登录时顺手把签到状态一起带回，前端启动不用再多跑一个 /sign/status 往返。
            sendOk(exchange, Json.map(
                    "authenticated", current != null,
                    "user", current == null ? null : access.userJson(current),
                    "status", current == null ? null : statusFor(current)));
            return;
        }
        if ("/api/auth/enter".equals(path)) {
            requireMethod(method, "POST");
            Map<String, Object> body = readJson(exchange);
            AccessService.Session session = access.enter(exchange,
                    Json.str(body, "nickname", ""), Json.str(body, "code", ""));
            sendOk(exchange, Json.map(
                    "authenticated", true,
                    "user", access.userJson(session),
                    "status", statusFor(session)));
            return;
        }
        if ("/api/auth/leave".equals(path)) {
            requireMethod(method, "POST");
            access.leave(exchange);
            sendOk(exchange, Json.map("authenticated", false));
            return;
        }
        if ("/api/auth/enter-form".equals(path)) {
            // 静态登录卡的原生表单回退：没有 JS / JS 还没下载完也能登录。
            requireMethod(method, "POST");
            Map<String, String> form = readForm(exchange);
            try {
                access.enter(exchange, form.get("nickname"), form.get("code"));
                exchange.getResponseHeaders().set("Location", "/#/signin");
                exchange.sendResponseHeaders(303, -1);
            } catch (IllegalArgumentException ex) {
                String message = URLEncoder.encode(ex.getMessage(), "UTF-8");
                exchange.getResponseHeaders().set("Location", "/?loginError=" + message);
                exchange.sendResponseHeaders(303, -1);
            }
            return;
        }

        // 以下接口需要先输入昵称 + 访问码进入自己的空间。
        AccessService.Session session = access.current(exchange);
        if (session == null) {
            sendError(exchange, 401, "请先输入昵称和访问码进入 408 空间。");
            return;
        }
        Store store;
        try {
            store = stores.forUser(session.userId, session.nickname);
        } catch (IOException ex) {
            throw new IllegalStateException("无法打开学习档案：" + ex.getMessage(), ex);
        }

        if ("/api/meta".equals(path)) {
            requireMethod(method, "GET");
            sendOk(exchange, store.meta());
            return;
        }
        if ("/api/sign/status".equals(path)) {
            requireMethod(method, "GET");
            sendOk(exchange, store.signStatus());
            return;
        }
        if ("/api/sign/preview".equals(path)) {
            requireMethod(method, "POST");
            sendOk(exchange, store.previewSign());
            return;
        }
        if ("/api/sign".equals(path)) {
            requireMethod(method, "POST");
            Map<String, Object> body = readJson(exchange);
            String token = Json.str(body, "token", "");
            SceneCatalog.PendingDraw draw = scenes.consume(token);
            if (draw == null) {
                throw new IllegalArgumentException("签运过期了，请重新摇一次签");
            }
            sendOk(exchange, store.sign(draw));
            return;
        }
        if ("/api/scenes".equals(path)) {
            requireMethod(method, "GET");
            List<Map<String, Object>> list = store.allScenes();
            Map<String, Object> data = new LinkedHashMap<String, Object>();
            data.put("scenes", list);
            data.put("total", scenes.total());
            data.put("unlocked", countUnlocked(list));
            sendOk(exchange, data);
            return;
        }
        if ("/api/community/hot".equals(path)) {
            requireMethod(method, "GET");
            sendOk(exchange, community.hot(parseInt(query.get("limit"), 3)));
            return;
        }
        if ("/api/community/comments".equals(path)) {
            requireMethod(method, "GET");
            sendOk(exchange, community.comments(query.get("qid"), session.userId));
            return;
        }
        if ("/api/community/question".equals(path)) {
            requireMethod(method, "GET");
            sendOk(exchange, community.questionStats(query.get("qid"), session.userId));
            return;
        }
        if ("/api/community/comment".equals(path)) {
            requireMethod(method, "POST");
            Map<String, Object> body = readJson(exchange);
            sendOk(exchange, community.addComment(
                    Json.str(body, "qid", ""),
                    session.userId,
                    session.nickname,
                    Json.str(body, "body", ""),
                    Json.str(body, "image", "")));
            return;
        }
        if ("/api/community/like".equals(path)) {
            requireMethod(method, "POST");
            Map<String, Object> body = readJson(exchange);
            sendOk(exchange, community.like(
                    Json.integer(body, "commentId", 0),
                    session.userId,
                    Json.bool(body, "liked", true)));
            return;
        }
        if ("/api/community/favorite".equals(path)) {
            requireMethod(method, "POST");
            Map<String, Object> body = readJson(exchange);
            sendOk(exchange, community.favorite(
                    Json.str(body, "qid", ""),
                    session.userId,
                    Json.bool(body, "favorited", true)));
            return;
        }
        if ("/api/community/report".equals(path)) {
            requireMethod(method, "POST");
            Map<String, Object> body = readJson(exchange);
            sendOk(exchange, community.report(
                    Json.integer(body, "commentId", 0),
                    session.userId,
                    Json.str(body, "reason", "")));
            return;
        }
        if ("/api/community/image".equals(path)) {
            requireMethod(method, "GET");
            CommunityService.Image image = community.image(
                    query.get("id"), session.userId, isAdmin(exchange));
            sendImage(exchange, image.bytes, image.contentType);
            return;
        }
        if ("/api/community/admin/queue".equals(path)) {
            requireMethod(method, "GET");
            sendOk(exchange, community.adminQueue(header(exchange, "X-Admin-Token")));
            return;
        }
        if ("/api/community/admin/moderate".equals(path)) {
            requireMethod(method, "POST");
            Map<String, Object> body = readJson(exchange);
            sendOk(exchange, community.moderate(
                    Json.integer(body, "id", 0),
                    Json.str(body, "status", ""),
                    header(exchange, "X-Admin-Token")));
            return;
        }
        if ("/api/lesson".equals(path)) {
            String island = query.get("id");
            if (island == null || !island.matches("plants-vs-zombies|minecraft|wzry|lol|genshin|wuthering|delta"))
                throw new IllegalArgumentException("未知游戏空间");
            Path dir = home.resolve("data/videos");
            Path file = dir.resolve(island + ".mp4");
            if ("POST".equals(method)) {
                if (!isAdmin(exchange)) { sendError(exchange, 403, "需要管理员权限"); return; }
                long size = Long.parseLong(header(exchange, "Content-Length"));
                if (size < 16 || size > 524288000L) throw new IllegalArgumentException("仅支持 500 MB 内的 MP4");
                Files.createDirectories(dir);
                Path temp = Files.createTempFile(dir, "lesson", ".part");
                try {
                    try (java.io.DataInputStream in = new java.io.DataInputStream(exchange.getRequestBody());
                         OutputStream out = Files.newOutputStream(temp)) {
                        byte[] buffer = new byte[65536];
                        in.readFully(buffer, 0, 12);
                        if (!"ftyp".equals(new String(buffer, 4, 4, StandardCharsets.US_ASCII)))
                            throw new IllegalArgumentException("无法识别 MP4 文件");
                        out.write(buffer, 0, 12);
                        for (long n = size - 12; n > 0;) {
                            int count = in.read(buffer, 0, (int)Math.min(n, buffer.length));
                            if (count < 0) throw new IOException("Incomplete video");
                            out.write(buffer, 0, count);
                            n -= count;
                        }
                    }
                    Files.move(temp, file, java.nio.file.StandardCopyOption.REPLACE_EXISTING);
                } finally { Files.deleteIfExists(temp); }
                sendOk(exchange, true);
                return;
            }
            requireMethod(method, "GET");
            if (query.containsKey("status")) { sendOk(exchange, Files.isRegularFile(file)); return; }
            if (!Files.isRegularFile(file)) { sendError(exchange, 404, "尚未上传"); return; }
            sendAudio(exchange, new MusicService.Track(island, island, "", island+".mp4",
                    "video/mp4", Files.size(file), file));
            return;
        }
        if ("/api/music/list".equals(path)) {
            requireMethod(method, "GET");
            sendOk(exchange, music.listing());
            return;
        }
        if ("/api/music/file".equals(path)) {
            requireMethod(method, "GET");
            MusicService.Track track = music.find(query.get("id"));
            if (track == null) {
                sendError(exchange, 404, "这首本地音乐不存在");
                return;
            }
            sendAudio(exchange, track);
            return;
        }
        if ("/api/music/upload".equals(path)) {
            requireMethod(method, "POST");
            byte[] bytes = readBody(exchange, 60 * 1024 * 1024);
            sendOk(exchange, music.importTrack(bytes, query.get("name")));
            return;
        }
        if ("/api/quiz".equals(path)) {
            requireMethod(method, "GET");
            String subject = query.get("subject");
            String topic = query.get("topic");
            int count = parseInt(query.get("count"), 8);
            String mode = query.get("mode");
            boolean onlyOriginal = "1".equals(query.get("original")) || "true".equals(query.get("original"));
            String qid = query.get("qid");
            sendOk(exchange, store.quiz(subject, topic, count, mode, onlyOriginal, qid));
            return;
        }
        if ("/api/answer".equals(path)) {
            requireMethod(method, "POST");
            Map<String, Object> body = readJson(exchange);
            String qid = Json.str(body, "qid", "");
            int choice = Json.integer(body, "choice", -1);
            int seconds = Json.integer(body, "seconds", 0);
            int combo = Json.integer(body, "combo", 0);
            if (qid.isEmpty()) {
                throw new IllegalArgumentException("缺少题目 id");
            }
            sendOk(exchange, store.answer(qid, choice, seconds, combo));
            return;
        }
        if ("/api/session/complete".equals(path)) {
            requireMethod(method, "POST");
            Map<String, Object> body = readJson(exchange);
            sendOk(exchange, store.completeSession(
                    Json.integer(body, "total", 0),
                    Json.integer(body, "correct", 0),
                    Json.integer(body, "seconds", 0)));
            return;
        }
        if ("/api/wrongbook".equals(path)) {
            requireMethod(method, "GET");
            sendOk(exchange, store.wrongBook(query.get("status"), query.get("subject")));
            return;
        }
        if ("/api/wrongbook/note".equals(path)) {
            requireMethod(method, "POST");
            Map<String, Object> body = readJson(exchange);
            sendOk(exchange, store.updateNote(Json.str(body, "id", ""), Json.str(body, "note", "")));
            return;
        }
        if ("/api/wrongbook/master".equals(path)) {
            requireMethod(method, "POST");
            Map<String, Object> body = readJson(exchange);
            sendOk(exchange, store.setMastered(Json.str(body, "id", ""), Json.bool(body, "mastered", true)));
            return;
        }
        if ("/api/profile".equals(path)) {
            requireMethod(method, "GET");
            sendOk(exchange, store.profile());
            return;
        }
        if ("/api/settings".equals(path)) {
            requireMethod(method, "POST");
            Map<String, Object> body = readJson(exchange);
            sendOk(exchange, store.updateSettings(
                    Json.bool(body, "sound", true),
                    Json.bool(body, "reduceMotion", false)));
            return;
        }
        throw new IllegalArgumentException("接口不存在：" + path);
    }

    private Map<String, Object> statusFor(AccessService.Session session) {
        try {
            Store store = stores.forUser(session.userId, session.nickname);
            return store.signStatus();
        } catch (Exception ex) {
            System.err.println("[警告] 读取签到状态失败：" + ex.getMessage());
            return null;
        }
    }

    private int countUnlocked(List<Map<String, Object>> list) {
        int count = 0;
        for (Map<String, Object> scene : list) {
            if (Boolean.TRUE.equals(scene.get("unlocked"))) {
                count++;
            }
        }
        return count;
    }

    private void requireMethod(String actual, String expected) {
        if (!expected.equalsIgnoreCase(actual)) {
            throw new IllegalArgumentException("请求方法应为 " + expected);
        }
    }

    private static String header(HttpExchange exchange, String name) {
        String value = exchange.getRequestHeaders().getFirst(name);
        return value == null ? "" : value.trim();
    }

    private static boolean isAdmin(HttpExchange exchange) {
        String expected = System.getenv("DSH408_ADMIN_TOKEN");
        return expected != null && !expected.isEmpty() && expected.equals(header(exchange, "X-Admin-Token"));
    }

    private void sendImage(HttpExchange exchange, byte[] bytes, String contentType) throws IOException {
        exchange.getResponseHeaders().set("Content-Type", contentType);
        exchange.getResponseHeaders().set("Cache-Control", "private, max-age=3600");
        exchange.getResponseHeaders().set("X-Content-Type-Options", "nosniff");
        exchange.sendResponseHeaders(200, bytes.length);
        OutputStream out = exchange.getResponseBody();
        try {
            out.write(bytes);
        } finally {
            out.close();
        }
    }

    private void sendAudio(HttpExchange exchange, MusicService.Track track) throws IOException {
        long total = track.bytes;
        long start = 0L;
        long end = total - 1L;
        boolean partial = false;
        String range = header(exchange, "Range");
        if (range != null && range.startsWith("bytes=")) {
            String spec = range.substring(6).split(",")[0].trim();
            int dash = spec.indexOf('-');
            if (dash >= 0) {
                try {
                    String a = spec.substring(0, dash).trim();
                    String b = spec.substring(dash + 1).trim();
                    if (a.isEmpty()) {
                        long suffix = Long.parseLong(b);
                        start = Math.max(0L, total - suffix);
                    } else {
                        start = Long.parseLong(a);
                        if (!b.isEmpty()) end = Math.min(total - 1L, Long.parseLong(b));
                    }
                    if (start < 0 || start >= total || end < start) {
                        exchange.getResponseHeaders().set("Content-Range", "bytes */" + total);
                        exchange.sendResponseHeaders(416, -1);
                        return;
                    }
                    partial = true;
                } catch (NumberFormatException ignored) {
                    start = 0L;
                    end = total - 1L;
                    partial = false;
                }
            }
        }
        long length = end - start + 1L;
        exchange.getResponseHeaders().set("Content-Type", track.mime);
        exchange.getResponseHeaders().set("Accept-Ranges", "bytes");
        exchange.getResponseHeaders().set("Cache-Control", "private, max-age=3600");
        exchange.getResponseHeaders().set("X-Content-Type-Options", "nosniff");
        exchange.getResponseHeaders().set("Content-Disposition", "inline; filename=\"" + track.id + "\"");
        if (partial) {
            exchange.getResponseHeaders().set("Content-Range", "bytes " + start + "-" + end + "/" + total);
            exchange.sendResponseHeaders(206, length);
        } else {
            exchange.sendResponseHeaders(200, length);
        }
        RandomAccessFile file = new RandomAccessFile(track.path.toFile(), "r");
        try (OutputStream out = exchange.getResponseBody()) {
            file.seek(start);
            byte[] buffer = new byte[16384];
            long left = length;
            while (left > 0) {
                int want = (int) Math.min(buffer.length, left);
                int read = file.read(buffer, 0, want);
                if (read < 0) break;
                out.write(buffer, 0, read);
                left -= read;
            }
        } finally {
            file.close();
        }
    }

    private void sendOk(HttpExchange exchange, Object data) throws IOException {
        Map<String, Object> body = new LinkedHashMap<String, Object>();
        body.put("ok", true);
        body.put("data", data);
        sendJson(exchange, 200, body);
    }

    private void sendError(HttpExchange exchange, int status, String message) {
        try {
            Map<String, Object> body = new LinkedHashMap<String, Object>();
            body.put("ok", false);
            body.put("error", message == null ? "请求失败" : message);
            body.put("status", status);
            sendJson(exchange, status, body);
        } catch (IOException ignored) {
            // 连接可能已断开，忽略。
        }
    }

    private void sendJson(HttpExchange exchange, int status, Object body) throws IOException {
        byte[] bytes = Json.stringify(body).getBytes(StandardCharsets.UTF_8);
        boolean gzip = bytes.length >= COMPRESS_MIN && acceptsGzip(exchange);
        if (gzip) {
            bytes = gzip(bytes);
        }
        exchange.getResponseHeaders().set("Content-Type", "application/json; charset=UTF-8");
        exchange.getResponseHeaders().set("Cache-Control", "no-store");
        exchange.getResponseHeaders().set("X-Content-Type-Options", "nosniff");
        exchange.getResponseHeaders().set("Vary", "Accept-Encoding");
        if (gzip) {
            exchange.getResponseHeaders().set("Content-Encoding", "gzip");
        }
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream out = exchange.getResponseBody()) {
            out.write(bytes);
        }
    }

    private boolean acceptsGzip(HttpExchange exchange) {
        String header = exchange.getRequestHeaders().getFirst("Accept-Encoding");
        return header != null && header.toLowerCase(Locale.ROOT).contains("gzip");
    }

    private static byte[] gzip(byte[] bytes) throws IOException {
        ByteArrayOutputStream buffer = new ByteArrayOutputStream(Math.max(256, bytes.length / 3));
        try (GZIPOutputStream zipper = new GZIPOutputStream(buffer)) {
            zipper.write(bytes);
        }
        return buffer.toByteArray();
    }

    private static long crc32(byte[] bytes) {
        CRC32 crc = new CRC32();
        crc.update(bytes);
        return crc.getValue();
    }

    private Map<String, Object> readJson(HttpExchange exchange) throws IOException {
        byte[] bytes = readBody(exchange);
        if (bytes.length == 0) {
            return new LinkedHashMap<String, Object>();
        }
        String text = new String(bytes, StandardCharsets.UTF_8);
        try {
            return Json.parseObject(text);
        } catch (RuntimeException ex) {
            throw new IllegalArgumentException("请求 JSON 格式不正确：" + ex.getMessage());
        }
    }

    private byte[] readBody(HttpExchange exchange) throws IOException {
        return readBody(exchange, MAX_BODY);
    }

    private byte[] readBody(HttpExchange exchange, int limit) throws IOException {
        InputStream in = exchange.getRequestBody();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[16384];
        int total = 0;
        int read;
        while ((read = in.read(buffer)) != -1) {
            total += read;
            if (total > limit) {
                throw new IllegalArgumentException("请求体过大");
            }
            out.write(buffer, 0, read);
        }
        return out.toByteArray();
    }

    private Map<String, String> readForm(HttpExchange exchange) throws IOException {
        byte[] bytes = readBody(exchange);
        Map<String, String> map = new LinkedHashMap<String, String>();
        if (bytes.length == 0) {
            return map;
        }
        String text = new String(bytes, StandardCharsets.UTF_8);
        for (String pair : text.split("&")) {
            int idx = pair.indexOf('=');
            String key = idx < 0 ? pair : pair.substring(0, idx);
            String value = idx < 0 ? "" : pair.substring(idx + 1);
            try {
                map.put(URLDecoder.decode(key, "UTF-8"), URLDecoder.decode(value, "UTF-8"));
            } catch (Exception ignored) {
                // 忽略非法字段。
            }
        }
        return map;
    }

    private Map<String, String> parseQuery(String raw) {
        Map<String, String> map = new LinkedHashMap<String, String>();
        if (raw == null || raw.isEmpty()) {
            return map;
        }
        for (String pair : raw.split("&")) {
            int idx = pair.indexOf('=');
            String key = idx < 0 ? pair : pair.substring(0, idx);
            String value = idx < 0 ? "" : pair.substring(idx + 1);
            try {
                map.put(URLDecoder.decode(key, "UTF-8"), URLDecoder.decode(value, "UTF-8"));
            } catch (Exception ignored) {
                // 忽略非法参数。
            }
        }
        return map;
    }

    private int parseInt(String value, int fallback) {
        if (value == null || value.isEmpty()) {
            return fallback;
        }
        try {
            return Integer.parseInt(value);
        } catch (NumberFormatException ex) {
            return fallback;
        }
    }

    // ------------------------------------------------------------------
    // 静态资源
    // ------------------------------------------------------------------

    private void handleStatic(HttpExchange exchange, String rawPath) throws IOException {
        String method = exchange.getRequestMethod();
        if (!"GET".equalsIgnoreCase(method) && !"HEAD".equalsIgnoreCase(method)) {
            sendError(exchange, 405, "只支持 GET");
            return;
        }
        String path;
        try {
            path = URLDecoder.decode(rawPath == null ? "/" : rawPath, "UTF-8");
        } catch (Exception ex) {
            sendError(exchange, 400, "路径不合法");
            return;
        }
        path = path.replace('\\', '/');
        if (path.contains("..")) {
            sendError(exchange, 404, "页面不存在");
            return;
        }
        if (path.isEmpty() || "/".equals(path)) {
            path = "/index.html";
        }
        String rel = path.startsWith("/") ? path.substring(1) : path;

        StaticAsset asset = assetFor(rel);
        if (asset == null && !rel.contains(".")) {
            // 单页应用回退：未知无后缀路径交给前端 hash 路由。
            rel = "index.html";
            asset = assetFor(rel);
        }
        if (asset == null) {
            sendError(exchange, 404, "页面不存在");
            return;
        }
        if ("index.html".equals(rel)) {
            // 未登录/已登录两个版本的首页只差一个 meta，分别缓存并 gzip。
            asset = indexAsset(access.current(exchange) != null);
        }
        if (asset == null) {
            sendError(exchange, 404, "页面不存在");
            return;
        }

        exchange.getResponseHeaders().set("ETag", asset.etag);
        exchange.getResponseHeaders().set("Vary", "Accept-Encoding");
        exchange.getResponseHeaders().set("Content-Type", asset.contentType);
        exchange.getResponseHeaders().set("X-Content-Type-Options", "nosniff");
        exchange.getResponseHeaders().set("Referrer-Policy", "no-referrer");
        exchange.getResponseHeaders().set("X-Frame-Options", "DENY");
        // index.html 必须每次回源，其它资源给 10 分钟强缓存 + ETag 校验：
        // 既能让刷新快，又能在改动后最多 10 分钟自动更新。
        boolean html = asset.contentType.startsWith("text/html");
        exchange.getResponseHeaders().set("Cache-Control",
                html ? "no-cache, must-revalidate" : "public, max-age=600, must-revalidate");
        if (html) {
            exchange.getResponseHeaders().set("Content-Security-Policy",
                    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; "
                            + "script-src 'self'; connect-src 'self'; font-src 'self'; media-src 'self' blob:; "
                            + "frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
        }

        String ifNoneMatch = exchange.getRequestHeaders().getFirst("If-None-Match");
        if (ifNoneMatch != null && ifNoneMatch.contains(asset.etag)) {
            exchange.sendResponseHeaders(304, -1);
            return;
        }

        boolean gzip = asset.gzip != null && acceptsGzip(exchange);
        byte[] body = gzip ? asset.gzip : asset.raw;
        if (gzip) {
            exchange.getResponseHeaders().set("Content-Encoding", "gzip");
        }
        if ("HEAD".equalsIgnoreCase(method)) {
            exchange.sendResponseHeaders(200, -1);
            return;
        }
        exchange.sendResponseHeaders(200, body.length);
        try (OutputStream out = exchange.getResponseBody()) {
            out.write(body);
        }
    }

    private StaticAsset assetFor(String rel) throws IOException {
        StaticAsset cached = staticCache.get(rel);
        if (cached != null) {
            return cached;
        }
        // 把 4 个 CSS 合并成一个请求；源码仍然按 base/components/scene/pages 分文件维护。
        byte[] raw = ALL_CSS.equals(rel) ? loadAllCss() : loadWeb(rel);
        if (raw == null) {
            return null;
        }
        String type = contentType(rel);
        byte[] compressed = null;
        if (raw.length >= COMPRESS_MIN && isCompressible(type)) {
            compressed = gzip(raw);
        }
        String etag = "\"" + Long.toHexString(crc32(raw)) + "-"
                + Integer.toHexString(raw.length) + "\"";
        StaticAsset asset = new StaticAsset(raw, compressed, etag, type);
        StaticAsset previous = staticCache.putIfAbsent(rel, asset);
        return previous == null ? asset : previous;
    }

    private StaticAsset indexAsset(boolean authed) throws IOException {
        StaticAsset cached = indexCache.get(authed);
        if (cached != null) {
            return cached;
        }
        StaticAsset base = assetFor("index.html");
        if (base == null) {
            return null;
        }
        byte[] raw = base.raw;
        if (authed) {
            String text = new String(base.raw, StandardCharsets.UTF_8);
            text = text.replace(
                    "<meta name=\"dsh-authed\" content=\"0\">",
                    "<meta name=\"dsh-authed\" content=\"1\">");
            // 已登录时隐藏静态登录卡，先显示启动页，避免登录卡闪一下。
            text = text.replace("<body>", "<body class=\"is-authed\">");
            raw = text.getBytes(StandardCharsets.UTF_8);
        }
        if (!community.available()) {
            raw = new String(raw, StandardCharsets.UTF_8)
                    .replace("<head>", "<head><meta name=\"community\" content=\"offline\">")
                    .getBytes(StandardCharsets.UTF_8);
        }
        // 把合并后的 CSS 内联进 HTML：公网高延迟下少一个渲染阻塞请求，
        // 大约能省掉一次完整 RTT。CSS 本身由 loadAllCss 从分文件拼出。
        byte[] css = loadAllCss();
        if (css != null && css.length > 0) {
            String text = new String(raw, StandardCharsets.UTF_8);
            Matcher matcher = Pattern.compile(
                    "<link rel=\"stylesheet\" href=\"/css/all\\.css[^\"]*\">").matcher(text);
            if (matcher.find()) {
                text = matcher.replaceFirst(Matcher.quoteReplacement(
                        "<style>" + new String(css, StandardCharsets.UTF_8) + "</style>"));
                raw = text.getBytes(StandardCharsets.UTF_8);
            }
        }
        byte[] compressed = raw.length >= COMPRESS_MIN && isCompressible(base.contentType)
                ? gzip(raw) : null;
        String etag = "\"" + Long.toHexString(crc32(raw)) + "-"
                + Integer.toHexString(raw.length) + "\"";
        StaticAsset asset = new StaticAsset(raw, compressed, etag, base.contentType);
        StaticAsset previous = indexCache.putIfAbsent(authed, asset);
        return previous == null ? asset : previous;
    }

    private byte[] loadAllCss() throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream(120 * 1024);
        for (String name : STYLE_ORDER) {
            byte[] css = loadWeb("css/" + name);
            if (css == null) {
                return null;
            }
            out.write(css);
            out.write('\n');
        }
        return out.toByteArray();
    }

    private static boolean isCompressible(String contentType) {
        return contentType.startsWith("text/")
                || contentType.contains("javascript")
                || contentType.contains("json")
                || contentType.contains("svg");
    }

    private byte[] loadWeb(String rel) throws IOException {
        String resource = "/web/" + rel;
        try (InputStream in = Router.class.getResourceAsStream(resource)) {
            if (in != null) {
                return readAll(in);
            }
        }
        Path file = home.resolve("web").resolve(rel).normalize();
        if (!file.startsWith(home.resolve("web"))) {
            return null;
        }
        if (Files.isRegularFile(file)) {
            return Files.readAllBytes(file);
        }
        return null;
    }

    private static byte[] readAll(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        int read;
        while ((read = in.read(buffer)) != -1) {
            out.write(buffer, 0, read);
        }
        return out.toByteArray();
    }

    private static String contentType(String path) {
        String lower = path.toLowerCase();
        if (lower.endsWith(".html")) {
            return "text/html; charset=UTF-8";
        }
        if (lower.endsWith(".css")) {
            return "text/css; charset=UTF-8";
        }
        if (lower.endsWith(".js") || lower.endsWith(".mjs")) {
            return "application/javascript; charset=UTF-8";
        }
        if (lower.endsWith(".json")) {
            return "application/json; charset=UTF-8";
        }
        if (lower.endsWith(".svg")) {
            return "image/svg+xml";
        }
        if (lower.endsWith(".png")) {
            return "image/png";
        }
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) {
            return "image/jpeg";
        }
        if (lower.endsWith(".webp")) {
            return "image/webp";
        }
        if (lower.endsWith(".ico")) {
            return "image/x-icon";
        }
        if (lower.endsWith(".woff2")) {
            return "font/woff2";
        }
        if (lower.endsWith(".txt") || lower.endsWith(".md")) {
            return "text/plain; charset=UTF-8";
        }
        return "application/octet-stream";
    }
}
