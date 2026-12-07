package com.luotianxiang.kaoyan408;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;

/**
 * 本地 JSON 文件后端：data/users/&lt;hash&gt;.json，写入“临时文件 + 原子替换”。
 *
 * 版权声明：本项目全部代码、文案、题目与视觉设计版权归 罗天祥 所有。
 */
public final class FileProfileStore implements ProfileStore {

    private final Path usersDir;

    public FileProfileStore(Path usersDir) throws IOException {
        this.usersDir = usersDir;
        Files.createDirectories(usersDir);
    }

    public String read(String userId) throws IOException {
        Path file = usersDir.resolve(userId + ".json");
        if (!Files.isRegularFile(file)) {
            return null;
        }
        return new String(Files.readAllBytes(file), StandardCharsets.UTF_8);
    }

    public void write(String userId, String nickname, String json) throws IOException {
        Path file = usersDir.resolve(userId + ".json");
        Path tmp = usersDir.resolve(userId + ".json.tmp");
        Files.write(tmp, json.getBytes(StandardCharsets.UTF_8));
        try {
            Files.move(tmp, file, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
        } catch (IOException ex) {
            Files.move(tmp, file, StandardCopyOption.REPLACE_EXISTING);
        }
    }

    public String describe() {
        return "本地文件 " + usersDir;
    }
}
