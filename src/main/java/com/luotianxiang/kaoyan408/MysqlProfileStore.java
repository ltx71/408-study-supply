package com.luotianxiang.kaoyan408;

import java.io.IOException;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;

/**
 * MySQL 后端：每个用户一行，state_json 保存整份学习档案。
 *
 * <p>表结构（启动时自动创建）：
 * <pre>
 * CREATE TABLE user_profiles (
 *   user_id    VARCHAR(64)  NOT NULL PRIMARY KEY,
 *   nickname   VARCHAR(128) NOT NULL DEFAULT '',
 *   state_json LONGTEXT     NOT NULL,
 *   updated_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
 * ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
 * </pre>
 * 依赖 mysql-connector-j（见 lib/ 目录），因此不再是“零依赖”。</p>
 *
 * 版权声明：本项目全部代码、文案、题目与视觉设计版权归 罗天祥 所有。
 */
public final class MysqlProfileStore implements ProfileStore {

    private static final String DEFAULT_URL =
            "jdbc:mysql://127.0.0.1:3306/luo?useUnicode=true&characterEncoding=utf8"
            + "&serverTimezone=Asia/Shanghai&useSSL=false&allowPublicKeyRetrieval=true"
            + "&rewriteBatchedStatements=true";

    private final String url;
    private final String user;
    private final String pass;
    private Connection conn;

    public MysqlProfileStore(String url, String user, String pass) throws IOException {
        this.url = (url == null || url.trim().isEmpty()) ? DEFAULT_URL : url.trim();
        this.user = (user == null || user.trim().isEmpty()) ? "luo" : user.trim();
        this.pass = pass == null ? "" : pass;
        try {
            Class.forName("com.mysql.cj.jdbc.Driver");
        } catch (ClassNotFoundException ex) {
            throw new IOException("缺少 MySQL 驱动 mysql-connector-j；请把 jar 放到 lib/ 并用 -cp 启动。", ex);
        }
        try {
            Connection c = connection();
            Statement st = c.createStatement();
            try {
                st.executeUpdate("CREATE TABLE IF NOT EXISTS user_profiles ("
                        + "user_id VARCHAR(64) NOT NULL PRIMARY KEY,"
                        + "nickname VARCHAR(128) NOT NULL DEFAULT '',"
                        + "state_json LONGTEXT NOT NULL,"
                        + "updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"
                        + ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
            } finally {
                st.close();
            }
        } catch (SQLException ex) {
            throw new IOException("连接 MySQL 失败：" + ex.getMessage(), ex);
        }
    }

    private synchronized Connection connection() throws SQLException {
        if (conn == null || conn.isClosed()) {
            conn = DriverManager.getConnection(url, user, pass);
        }
        return conn;
    }

    public synchronized String read(String userId) throws IOException {
        try {
            Connection c = connection();
            PreparedStatement ps = c.prepareStatement("SELECT state_json FROM user_profiles WHERE user_id=?");
            try {
                ps.setString(1, userId);
                ResultSet rs = ps.executeQuery();
                try {
                    return rs.next() ? rs.getString(1) : null;
                } finally {
                    rs.close();
                }
            } finally {
                ps.close();
            }
        } catch (SQLException ex) {
            throw new IOException("读取学习档案失败：" + ex.getMessage(), ex);
        }
    }

    public synchronized void write(String userId, String nickname, String json) throws IOException {
        try {
            Connection c = connection();
            PreparedStatement ps = c.prepareStatement(
                    "INSERT INTO user_profiles (user_id, nickname, state_json) VALUES (?,?,?) "
                    + "ON DUPLICATE KEY UPDATE nickname=VALUES(nickname), state_json=VALUES(state_json)");
            try {
                ps.setString(1, userId);
                ps.setString(2, nickname == null ? "" : nickname);
                ps.setString(3, json);
                ps.executeUpdate();
            } finally {
                ps.close();
            }
        } catch (SQLException ex) {
            throw new IOException("保存学习档案失败：" + ex.getMessage(), ex);
        }
    }

    public String describe() {
        return "MySQL " + url;
    }
}
