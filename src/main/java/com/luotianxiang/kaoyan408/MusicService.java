package com.luotianxiang.kaoyan408;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * 本机个人音乐库：只读取 data/music/index.json，不抓取、不下载第三方音乐。
 * 音频文件不进入 jar，也不会被提交到 GitHub；播放接口要求先通过访问码登录。
 *
 * 版权声明：本类代码版权归 罗天祥 所有；音频版权归各自权利人。
 */
public final class MusicService {

    public static final class Track {
        public final String id;
        public final String title;
        public final String artist;
        public final String file;
        public final String mime;
        public final long bytes;
        public final Path path;

        Track(String id, String title, String artist, String file, String mime, long bytes, Path path) {
            this.id = id;
            this.title = title;
            this.artist = artist;
            this.file = file;
            this.mime = mime;
            this.bytes = bytes;
            this.path = path;
        }
    }

    private final Path dir;

    public MusicService(Path dataDir) {
        this.dir = dataDir.resolve("music").toAbsolutePath().normalize();
    }

    public boolean available() {
        return Files.isRegularFile(dir.resolve("index.json"));
    }

    private List<Track> load() {
        List<Track> list = new ArrayList<Track>();
        Path index = dir.resolve("index.json");
        if (!Files.isRegularFile(index)) return list;
        try {
            String text = new String(Files.readAllBytes(index), StandardCharsets.UTF_8);
            Map<String, Object> root = Json.parseObject(text);
            Object raw = root.get("tracks");
            if (!(raw instanceof List)) return list;
            for (Object item : (List<?>) raw) {
                if (!(item instanceof Map)) continue;
                Map<?, ?> map = (Map<?, ?>) item;
                String id = string(map.get("id"));
                String file = string(map.get("file"));
                if (!id.matches("m[0-9]{3,6}") || file.isEmpty()) continue;
                Path path = dir.resolve("files").resolve(file).normalize();
                if (!path.startsWith(dir) || !Files.isRegularFile(path)) continue;
                long size;
                try {
                    size = Files.size(path);
                } catch (IOException e) {
                    continue;
                }
                if (size < 300000) continue;
                String mime = string(map.get("mime"));
                if (mime.isEmpty()) mime = mimeFor(file);
                list.add(new Track(id, string(map.get("title")), string(map.get("artist")),
                        file, mime, size, path));
            }
        } catch (Exception e) {
            System.err.println("[音乐库] index.json 读取失败：" + e.getMessage());
        }
        return list;
    }

    public Map<String, Object> listing() {
        List<Track> tracks = load();
        List<Map<String, Object>> out = new ArrayList<Map<String, Object>>();
        for (Track track : tracks) {
            Map<String, Object> item = new LinkedHashMap<String, Object>();
            item.put("id", track.id);
            item.put("title", track.title.isEmpty() ? track.file : track.title);
            item.put("artist", track.artist.isEmpty() ? "本地音乐" : track.artist);
            item.put("bytes", track.bytes);
            item.put("mime", track.mime);
            item.put("url", "/api/music/file?id=" + track.id);
            out.add(item);
        }
        Map<String, Object> data = new LinkedHashMap<String, Object>();
        data.put("tracks", out);
        data.put("total", out.size());
        data.put("note", "本地个人音乐，仅本机播放；音频版权归各自权利人。");
        return data;
    }

    public Track find(String id) {
        if (id == null || !id.matches("m[0-9]{3,6}")) return null;
        for (Track track : load()) {
            if (track.id.equals(id)) return track;
        }
        return null;
    }

    /**
     * 上传一首本机合法拥有的音频：只接受音频扩展名，写入 data/music/files 并更新索引。
     * 调用方需先通过访问码登录；不抓取网络音频。
     */
    public synchronized Map<String, Object> importTrack(byte[] data, String originalName) {
        if (data == null || data.length < 300000) {
            throw new IllegalArgumentException("音频文件太小或为空（至少 300KB）");
        }
        if (data.length > 60 * 1024 * 1024) {
            throw new IllegalArgumentException("单首音频请控制在 60MB 以内");
        }
        String base = originalName == null ? "" : originalName.replace('\\', '/');
        int slash = base.lastIndexOf('/');
        if (slash >= 0) base = base.substring(slash + 1);
        base = base.trim();
        int dot = base.lastIndexOf('.');
        String ext = dot >= 0 ? base.substring(dot).toLowerCase(Locale.ROOT) : "";
        if (!".mp3".equals(ext) && !".m4a".equals(ext) && !".aac".equals(ext)
                && !".ogg".equals(ext) && !".wav".equals(ext) && !".flac".equals(ext)) {
            throw new IllegalArgumentException("只支持 mp3 / m4a / aac / ogg / wav / flac 音频");
        }
        String rawName = dot >= 0 ? base.substring(0, dot) : base;
        if (rawName.trim().isEmpty()) rawName = "本地音乐";
        int max = 0;
        List<Track> current = load();
        for (Track track : current) {
            try {
                max = Math.max(max, Integer.parseInt(track.id.substring(1)));
            } catch (RuntimeException ignored) {
                // 忽略异常 ID，继续寻找最大编号
            }
        }
        String id = String.format(Locale.ROOT, "m%03d", max + 1);
        String file = id + ext;
        try {
            Path filesDir = dir.resolve("files");
            Files.createDirectories(filesDir);
            Path target = filesDir.resolve(file);
            Files.write(target, data);
            Map<String, Object> root = new LinkedHashMap<String, Object>();
            Path index = dir.resolve("index.json");
            if (Files.isRegularFile(index)) {
                try {
                    root = Json.parseObject(new String(Files.readAllBytes(index), StandardCharsets.UTF_8));
                } catch (RuntimeException ignored) {
                    root = new LinkedHashMap<String, Object>();
                }
            }
            Object existing = root.get("tracks");
            List<Object> tracks = new ArrayList<Object>();
            if (existing instanceof List) {
                for (Object item : (List<?>) existing) tracks.add(item);
            }
            String[] meta = splitName(rawName);
            Map<String, Object> item = new LinkedHashMap<String, Object>();
            item.put("id", id);
            item.put("title", meta[1]);
            item.put("artist", meta[0]);
            item.put("file", file);
            item.put("mime", mimeFor(file));
            item.put("bytes", data.length);
            tracks.add(item);
            root.put("generatedAt", new java.text.SimpleDateFormat("yyyy-MM-dd HH:mm:ss").format(new java.util.Date()));
            root.put("note", "本地个人音乐，版权归各权利人；仅本机/私有站点播放，不提交 GitHub。");
            root.put("tracks", tracks);
            Files.write(index, Json.pretty(root).getBytes(StandardCharsets.UTF_8));
            Map<String, Object> out = new LinkedHashMap<String, Object>();
            out.put("id", id);
            out.put("title", meta[1]);
            out.put("artist", meta[0]);
            out.put("bytes", data.length);
            out.put("url", "/api/music/file?id=" + id);
            return out;
        } catch (IOException e) {
            throw new IllegalStateException("保存音乐失败：" + e.getMessage());
        }
    }

    private static String[] splitName(String rawName) {
        String[] parts = rawName.split("\\s+-\\s+", 2);
        if (parts.length > 1) return new String[]{parts[0].trim(), parts[1].trim()};
        return new String[]{"本地音乐", rawName.trim()};
    }

    private static String string(Object value) {
        return value == null ? "" : String.valueOf(value).trim();
    }

    private static String mimeFor(String file) {
        String lower = file.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".mp3")) return "audio/mpeg";
        if (lower.endsWith(".m4a")) return "audio/mp4";
        if (lower.endsWith(".aac")) return "audio/aac";
        if (lower.endsWith(".ogg")) return "audio/ogg";
        if (lower.endsWith(".wav")) return "audio/wav";
        if (lower.endsWith(".flac")) return "audio/flac";
        return "application/octet-stream";
    }
}
