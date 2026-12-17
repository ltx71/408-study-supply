package com.luotianxiang.kaoyan408;

import com.sun.net.httpserver.HttpExchange;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;

/**
 * 轻量多人模式：昵称 + 空间访问码进入，每个昵称对应一份独立学习档案。
 *
 * <p>这是方案 A，不是正式账号系统：没有密码、没有邮箱、没有社交绑定。
 * 同一昵称 + 同一个访问码会回到同一份档案；访问码由服务端首次启动时生成，
 * 可编辑 data/access-code.txt 修改。正式账号、CAPTCHA、QQ/微信/微博绑定属于方案 B。</p>
 *
 * 版权声明：本项目全部代码、文案、题目与视觉设计版权归 罗天祥 所有。
 */
public final class AccessService {

    public static final String COOKIE_NAME = "DSH408USER";
    private static final long SESSION_TTL_MILLIS = 7L * 24 * 60 * 60 * 1000;
    private static final Pattern NICKNAME = Pattern.compile("^[\\p{IsHan}A-Za-z0-9_-]{2,16}$");
    // 公网分享时防止有人拿 6 位访问码暴力枚举。
    // 10-29 人可能共用一个校园 NAT 出口，阈值放宽到 50 次，锁 1 分钟，避免误伤全班。
    private static final int MAX_FAILS = 50;
    private static final long FAIL_WINDOW_MILLIS = 10L * 60 * 1000;
    private static final long LOCK_MILLIS = 60L * 1000;

    public static final class Session {
        public final String token;
        public final String userId;
        public final String nickname;
        public final long expiresAt;

        Session(String token, String userId, String nickname, long expiresAt) {
            this.token = token;
            this.userId = userId;
            this.nickname = nickname;
            this.expiresAt = expiresAt;
        }
    }

    private static final class Attempt {
        int fails;
        long windowStart;
        long lockedUntil;
    }

    private final String accessCode;
    private final Path codeFile;
    private final boolean testMode;
    private final Map<String, Session> sessions = new ConcurrentHashMap<String, Session>();
    private final Map<String, Attempt> attempts = new ConcurrentHashMap<String, Attempt>();
    private final SecureRandom random = new SecureRandom();

    public AccessService(Path dataDir, boolean testMode) throws IOException {
        this.testMode = testMode;
        this.codeFile = dataDir.resolve("access-code.txt");
        String env = System.getenv("DSH408_ACCESS_CODE");
        if (testMode) {
            this.accessCode = "TEST408";
        } else if (env != null && !env.trim().isEmpty()) {
            this.accessCode = env.trim().toUpperCase(Locale.ROOT);
        } else if (Files.isRegularFile(codeFile)) {
            String text = new String(Files.readAllBytes(codeFile), StandardCharsets.UTF_8).trim();
            this.accessCode = text.isEmpty() ? createCode() : text.toUpperCase(Locale.ROOT);
        } else {
            this.accessCode = createCode();
        }
        Files.createDirectories(dataDir);
        Files.write(codeFile, (accessCode + System.lineSeparator()).getBytes(StandardCharsets.UTF_8));
    }

    public String accessCode() {
        return accessCode;
    }

    public Path codeFile() {
        return codeFile;
    }

    public boolean testMode() {
        return testMode;
    }

    public Session enter(HttpExchange exchange, String nickname, String code) {
        String clean = normalizeNickname(nickname);
        long now = System.currentTimeMillis();
        String ip = clientIp(exchange);
        Attempt attempt = attempts.get(ip);
        if (attempt == null) {
            attempt = new Attempt();
            Attempt previous = attempts.putIfAbsent(ip, attempt);
            if (previous != null) {
                attempt = previous;
            }
        }
        synchronized (attempt) {
            if (attempt.lockedUntil > now) {
                long seconds = Math.max(1, (attempt.lockedUntil - now) / 1000);
                throw new IllegalArgumentException("访问码错误次数过多，请 " + seconds + " 秒后再试。");
            }
            if (now - attempt.windowStart > FAIL_WINDOW_MILLIS) {
                attempt.windowStart = now;
                attempt.fails = 0;
            }
            if (!codeMatches(code, accessCode)) {
                attempt.fails++;
                if (attempt.fails >= MAX_FAILS) {
                    attempt.fails = 0;
                    attempt.windowStart = now;
                    attempt.lockedUntil = now + LOCK_MILLIS;
                    throw new IllegalArgumentException("访问码错误次数过多，请 1 分钟后再试。");
                }
                throw new IllegalArgumentException("访问码不正确，请查看服务启动窗口或 data/access-code.txt");
            }
            attempt.fails = 0;
        }
        String userId = userIdOf(clean);
        String token = randomToken();
        Session session = new Session(token, userId, clean, now + SESSION_TTL_MILLIS);
        sessions.put(token, session);
        if (sessions.size() > 2000) {
            cleanupSessions(now);
        }
        if (attempts.size() > 2000) {
            cleanupAttempts(now);
        }
        setCookie(exchange, token, SESSION_TTL_MILLIS / 1000);
        return session;
    }

    private static boolean codeMatches(String provided, String expected) {
        if (provided == null) {
            return false;
        }
        byte[] a = provided.trim().toUpperCase(Locale.ROOT).getBytes(StandardCharsets.UTF_8);
        byte[] b = expected.toUpperCase(Locale.ROOT).getBytes(StandardCharsets.UTF_8);
        return MessageDigest.isEqual(a, b);
    }

    private static String clientIp(HttpExchange exchange) {
        String forwarded = exchange.getRequestHeaders().getFirst("X-Forwarded-For");
        if (forwarded != null && !forwarded.trim().isEmpty()) {
            int comma = forwarded.indexOf(',');
            String first = (comma < 0 ? forwarded : forwarded.substring(0, comma)).trim();
            if (!first.isEmpty()) {
                return first;
            }
        }
        String realIp = exchange.getRequestHeaders().getFirst("X-Real-IP");
        if (realIp != null && !realIp.trim().isEmpty()) {
            return realIp.trim();
        }
        return exchange.getRemoteAddress().getAddress().getHostAddress();
    }

    private void cleanupSessions(long now) {
        for (Map.Entry<String, Session> entry : sessions.entrySet()) {
            if (entry.getValue().expiresAt < now) {
                sessions.remove(entry.getKey(), entry.getValue());
            }
        }
    }

    private void cleanupAttempts(long now) {
        for (Map.Entry<String, Attempt> entry : attempts.entrySet()) {
            Attempt value = entry.getValue();
            synchronized (value) {
                if (value.lockedUntil < now && now - value.windowStart > FAIL_WINDOW_MILLIS) {
                    attempts.remove(entry.getKey(), value);
                }
            }
        }
    }

    public Session current(HttpExchange exchange) {
        String token = readCookie(exchange);
        if (token == null || token.isEmpty()) {
            return null;
        }
        Session session = sessions.get(token);
        if (session == null) {
            return null;
        }
        if (session.expiresAt < System.currentTimeMillis()) {
            sessions.remove(token);
            return null;
        }
        return session;
    }

    public void leave(HttpExchange exchange) {
        String token = readCookie(exchange);
        if (token != null) {
            sessions.remove(token);
        }
        clearCookie(exchange);
    }

    public Map<String, Object> userJson(Session session) {
        return Json.map("nickname", session.nickname, "userId", session.userId);
    }

    public static String normalizeNickname(String nickname) {
        if (nickname == null) {
            throw new IllegalArgumentException("请输入昵称");
        }
        String clean = nickname.trim();
        if (!NICKNAME.matcher(clean).matches()) {
            throw new IllegalArgumentException("昵称需为 2-16 位中文、字母、数字、下划线或短横线");
        }
        return clean;
    }

    private String createCode() {
        String chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 6; i++) {
            sb.append(chars.charAt(random.nextInt(chars.length())));
        }
        return sb.toString();
    }

    private String randomToken() {
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        StringBuilder sb = new StringBuilder();
        for (byte b : bytes) {
            sb.append(String.format("%02x", b & 0xff));
        }
        return sb.toString();
    }

    private static String userIdOf(String nickname) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] hash = md.digest(("408:" + nickname.toLowerCase(Locale.ROOT))
                    .getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < 16; i++) {
                sb.append(String.format("%02x", hash[i] & 0xff));
            }
            return sb.toString();
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 不可用", ex);
        }
    }

    private static String readCookie(HttpExchange exchange) {
        List<String> headers = exchange.getRequestHeaders().get("Cookie");
        if (headers == null) {
            return null;
        }
        for (String header : headers) {
            if (header == null) {
                continue;
            }
            for (String part : header.split(";")) {
                String[] pair = part.trim().split("=", 2);
                if (pair.length == 2 && COOKIE_NAME.equals(pair[0])) {
                    return pair[1];
                }
            }
        }
        return null;
    }

    private void setCookie(HttpExchange exchange, String token, long maxAgeSeconds) {
        StringBuilder cookie = new StringBuilder();
        cookie.append(COOKIE_NAME).append('=').append(token)
                .append("; Path=/; HttpOnly; SameSite=Lax; Max-Age=").append(maxAgeSeconds);
        String proto = exchange.getRequestHeaders().getFirst("X-Forwarded-Proto");
        if (exchange instanceof com.sun.net.httpserver.HttpsExchange || "https".equalsIgnoreCase(proto)) {
            cookie.append("; Secure");
        }
        exchange.getResponseHeaders().add("Set-Cookie", cookie.toString());
    }

    private void clearCookie(HttpExchange exchange) {
        StringBuilder cookie = new StringBuilder();
        cookie.append(COOKIE_NAME).append("=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0");
        String proto = exchange.getRequestHeaders().getFirst("X-Forwarded-Proto");
        if (exchange instanceof com.sun.net.httpserver.HttpsExchange || "https".equalsIgnoreCase(proto)) {
            cookie.append("; Secure");
        }
        exchange.getResponseHeaders().add("Set-Cookie", cookie.toString());
    }
}
