package com.luotianxiang.kaoyan408;

import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.net.BindException;
import java.net.InetSocketAddress;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * 408 补给站 · 启动入口。
 *
 * <p>零第三方依赖：JDK 自带的 HttpServer 负责 Web 服务，JSON 文件负责持久化。
 * 运行：java -jar 408补给站.jar [--port=4080] [--host=127.0.0.1]</p>
 *
 * 版权声明：本项目全部代码、文案、题目与视觉设计版权归 罗天祥 所有。
 */
public final class App {

    public static final String APP_NAME = "答案群岛 Answer Isles";
    public static final String VERSION = "2.3.3";
    public static final String COPYRIGHT = "本产品全部版权归 罗天祥 所有";

    public static void main(String[] args) {
        int port = 4080;
        String host = "127.0.0.1";
        String storage = env("DSH408_STORAGE", "file");
        String jdbcUrl = env("DSH408_JDBC_URL", null);
        String dbUser = env("DSH408_DB_USER", null);
        String dbPass = env("DSH408_DB_PASS", null);
        for (String arg : args) {
            if (arg.startsWith("--port=")) {
                port = Integer.parseInt(arg.substring("--port=".length()).trim());
            } else if (arg.startsWith("--host=")) {
                host = arg.substring("--host=".length()).trim();
            } else if (arg.startsWith("--storage=")) {
                storage = arg.substring("--storage=".length()).trim();
            } else if (arg.startsWith("--jdbc-url=")) {
                jdbcUrl = arg.substring("--jdbc-url=".length()).trim();
            } else if (arg.startsWith("--db-user=")) {
                dbUser = arg.substring("--db-user=".length()).trim();
            } else if (arg.startsWith("--db-pass=")) {
                dbPass = arg.substring("--db-pass=".length()).trim();
            } else if ("--help".equals(arg) || "-h".equals(arg)) {
                printHelp();
                return;
            }
        }

        Path home = resolveHome();
        Path dataDir = home.resolve("data");
        Path bankDir = dataDir.resolve("bank");
        Path usersDir = dataDir.resolve("users");
        boolean testMode = "true".equalsIgnoreCase(System.getProperty("dsh408.testMode"))
                || "1".equals(System.getenv("DSH408_TEST_MODE"));

        try {
            Files.createDirectories(dataDir);
            if (!Files.isRegularFile(bankDir.resolve("ds.json"))) {
                System.err.println("[启动失败] 找不到题库目录：" + bankDir);
                System.err.println("请确认项目完整，data/bank 下应有 ds.json / co.json / os.json / cn.json。");
                System.exit(2);
                return;
            }
            System.out.println("正在加载 408 题库...");
            Bank bank = Bank.load(bankDir);
            SceneCatalog scenes = new SceneCatalog();
            AccessService access = new AccessService(dataDir, testMode);
            ProfileStore profiles;
            if ("mysql".equalsIgnoreCase(storage)) {
                profiles = new MysqlProfileStore(jdbcUrl, dbUser, dbPass);
                System.out.println("存储后端：MySQL（" + profiles.describe() + "）");
            } else {
                profiles = new FileProfileStore(usersDir);
                System.out.println("存储后端：本地 JSON 文件（" + usersDir + "）");
            }
            StoreManager stores = new StoreManager(profiles, bank, scenes);

            HttpServer server = createServer(host, port);
            // 10-29 人同时打开时，页面会并发请求多个静态资源；线程池给足一些，
            // 静态资源本身走内存缓存，不会成为瓶颈。
            ExecutorService pool = Executors.newFixedThreadPool(
                    Math.max(8, Math.min(32, Runtime.getRuntime().availableProcessors() * 4)));
            server.setExecutor(pool);
            server.createContext("/", new Router(stores, access, bank, scenes, home));
            server.start();
            Runtime.getRuntime().addShutdownHook(new Thread(new Runnable() {
                @Override
                public void run() {
                    server.stop(1);
                    pool.shutdownNow();
                    System.out.println("\n" + APP_NAME + " 已停止。数据已安全保存。");
                }
            }));

            printBanner(host, port, home, bank, scenes, access);
        } catch (BindException ex) {
            System.err.println("[启动失败] 端口 " + port + " 已被占用。");
            System.err.println("可能已经启动过一份 408 补给站，请先关闭旧窗口，或使用 --port=4081 启动。");
            System.exit(3);
        } catch (IOException ex) {
            System.err.println("[启动失败] " + ex.getMessage());
            ex.printStackTrace();
            System.exit(4);
        } catch (RuntimeException ex) {
            System.err.println("[启动失败] " + ex.getMessage());
            ex.printStackTrace();
            System.exit(5);
        }
    }

    private static String env(String key, String def) {
        String v = System.getenv(key);
        return (v == null || v.trim().isEmpty()) ? def : v.trim();
    }

    private static HttpServer createServer(String host, int port) throws IOException {
        InetSocketAddress address = new InetSocketAddress(host, port);
        String pass = System.getenv("ISLES_TLS_PASS");
        if (pass == null) return HttpServer.create(address, 0);
        try (java.io.InputStream in = new java.io.FileInputStream(".tls/localhost.p12")) {
            java.security.KeyStore store = java.security.KeyStore.getInstance("PKCS12");
            store.load(in, pass.toCharArray());
            javax.net.ssl.KeyManagerFactory keys = javax.net.ssl.KeyManagerFactory.getInstance(
                javax.net.ssl.KeyManagerFactory.getDefaultAlgorithm());
            keys.init(store, pass.toCharArray());
            javax.net.ssl.SSLContext context = javax.net.ssl.SSLContext.getInstance("TLS");
            context.init(keys.getKeyManagers(), null, null);
            com.sun.net.httpserver.HttpsServer https = com.sun.net.httpserver.HttpsServer.create(address, 0);
            https.setHttpsConfigurator(new com.sun.net.httpserver.HttpsConfigurator(context));
            return https;
        } catch (java.security.GeneralSecurityException e) {
            throw new IOException("HTTPS certificate error", e);
        }
    }

    private static Path resolveHome() {
        String property = System.getProperty("app.home");
        if (property != null && !property.trim().isEmpty()) {
            return Paths.get(property).toAbsolutePath().normalize();
        }
        return Paths.get(System.getProperty("user.dir", ".")).toAbsolutePath().normalize();
    }

    private static void printBanner(String host, int port, Path home, Bank bank, SceneCatalog scenes,
                                    AccessService access) {
        String urlHost = "0.0.0.0".equals(host) ? "127.0.0.1" : host;
        System.out.println();
        System.out.println("==============================================================");
        System.out.println("   █▀▀ █▀█ █▀▀   答案群岛 Answer Isles  v" + VERSION);
        System.out.println("   █▄█ █▀▄ █▄█   每一道题，都是一座岛的入口");
        System.out.println("==============================================================");
        System.out.println("  题库：" + bank.totalTopics() + " 个高频考点 / " + bank.totalQuestions() + " 道题");
        System.out.println("  签到：" + scenes.total() + " 种节气 × 时辰画面");
        System.out.println("  地址：" + (System.getenv("ISLES_TLS_PASS") == null ? "http://" : "https://") + urlHost + ":" + port);
        System.out.println("  数据：" + home.resolve("data") + "（每个昵称一份独立档案）");
        System.out.println();
        System.out.println("  ======================== 访 问 码 ========================");
        System.out.println("  空间访问码：" + access.accessCode());
        System.out.println("  分享给同学：打开网页 → 输入自己的昵称 + 这个访问码。");
        System.out.println("  修改访问码：编辑 " + access.codeFile());
        System.out.println("  ==========================================================");
        System.out.println("  版权：" + COPYRIGHT);
        System.out.println("==============================================================");
        System.out.println("  已启动。关闭本窗口即可停止服务；学习档案会自动保存。");
        if (access.testMode()) {
            System.out.println("  [测试模式] CAPTCHA/访问码使用固定测试值，请勿用于正式部署。");
        }
        System.out.println();
    }

    private static void printHelp() {
        System.out.println(APP_NAME + " v" + VERSION);
        System.out.println("用法：java -jar 408补给站.jar [--port=4080] [--host=127.0.0.1]");
        System.out.println("  --port=4080       监听端口，默认 4080");
        System.out.println("  --host=127.0.0.1  监听地址，默认仅本机；局域网演示可设为 0.0.0.0");
        System.out.println("  访问码：启动后查看控制台，或打开 data/access-code.txt");
        System.out.println(COPYRIGHT);
    }

    private App() {
    }
}
