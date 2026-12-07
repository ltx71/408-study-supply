package com.luotianxiang.kaoyan408;

import java.io.IOException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 按用户隔离学习档案：后端可以是 data/users/&lt;hash&gt;.json，也可以是 MySQL 的 user_profiles 表。
 *
 * <p>每个用户的 Store 各自串行化，不同用户之间互不阻塞。</p>
 *
 * 版权声明：本项目全部代码、文案、题目与视觉设计版权归 罗天祥 所有。
 */
public final class StoreManager {

    private final ProfileStore profiles;
    private final Bank bank;
    private final SceneCatalog scenes;
    private final Map<String, Store> stores = new ConcurrentHashMap<String, Store>();

    public StoreManager(ProfileStore profiles, Bank bank, SceneCatalog scenes) {
        this.profiles = profiles;
        this.bank = bank;
        this.scenes = scenes;
    }

    public Store forUser(String userId, String nickname) throws IOException {
        Store store = stores.get(userId);
        if (store != null) {
            return store;
        }
        synchronized (this) {
            store = stores.get(userId);
            if (store == null) {
                if (!userId.matches("[a-f0-9]{16,64}")) {
                    throw new IllegalArgumentException("用户标识不合法");
                }
                store = new Store(userId, profiles, bank, scenes);
                store.ensureUser(nickname);
                stores.put(userId, store);
            }
            return store;
        }
    }

    public int activeProfiles() {
        return stores.size();
    }
}
