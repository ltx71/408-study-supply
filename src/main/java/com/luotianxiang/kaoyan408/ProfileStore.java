package com.luotianxiang.kaoyan408;

import java.io.IOException;

/**
 * 学习档案的持久化后端。
 *
 * <p>两种实现：{@link FileProfileStore}（data/users/*.json）与
 * {@link MysqlProfileStore}（MySQL 表 user_profiles）。</p>
 *
 * 版权声明：本项目全部代码、文案、题目与视觉设计版权归 罗天祥 所有。
 */
public interface ProfileStore {

    /** 读取某个用户的档案 JSON；不存在时返回 null。 */
    String read(String userId) throws IOException;

    /** 覆盖写入某个用户的档案 JSON。 */
    void write(String userId, String nickname, String json) throws IOException;

    /** 用于启动日志展示。 */
    String describe();
}
