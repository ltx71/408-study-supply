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
