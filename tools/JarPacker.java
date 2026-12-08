import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.file.FileVisitResult;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.SimpleFileVisitor;
import java.nio.file.attribute.BasicFileAttributes;
import java.util.jar.Attributes;
import java.util.jar.JarEntry;
import java.util.jar.JarOutputStream;
import java.util.jar.Manifest;

/**
 * 可执行 jar 打包器（开发辅助工具）。
 *
 * <p>JDK 的 jar 工具在本机不便使用，因此用 JDK 自带的 java.util.jar 手写一个打包器：
 * 把 build/classes 下的 .class 文件，以及 web/ 目录下的网页资源，一起写入
 * 408补给站.jar，并写好 Main-Class，使 `java -jar 408补给站.jar` 可直接运行。</p>
 *
 * <p>用法：</p>
 * <pre>
 *   java JarPacker.java &lt;classes目录&gt; &lt;web目录&gt; &lt;输出jar&gt; &lt;主类全名&gt;
 * </pre>
 *
 * @author 罗天祥（版权归罗天祥所有）
 */
public class JarPacker {

    public static void main(String[] args) throws Exception {
        if (args.length < 4) {
            System.err.println("Usage: java JarPacker <classesDir> <webDir> <outputJar> <mainClass>");
            System.exit(1);
        }
        Path classesDir = Paths.get(args[0]).toAbsolutePath();
        Path webDir = Paths.get(args[1]).toAbsolutePath();
        Path outJar = Paths.get(args[2]).toAbsolutePath();
        String mainClass = args[3];

        if (!Files.isDirectory(classesDir)) {
            System.err.println("Classes directory not found: " + classesDir);
            System.exit(1);
        }

        Manifest manifest = new Manifest();
        Attributes attributes = manifest.getMainAttributes();
        attributes.put(Attributes.Name.MANIFEST_VERSION, "1.0");
        attributes.put(Attributes.Name.MAIN_CLASS, mainClass);
        attributes.put(new Attributes.Name("Implementation-Title"), "408 Supply Station");
        attributes.put(new Attributes.Name("Implementation-Version"), "1.7.0");
        attributes.put(Attributes.Name.CLASS_PATH,
                "lib/mysql-connector-j-9.4.0.jar lib/zxing-core-3.5.3.jar lib/zxing-javase-3.5.3.jar");

        Path parent = outJar.getParent();
        if (parent != null) {
            Files.createDirectories(parent);
        }

        int count = 0;
        try (JarOutputStream jar = new JarOutputStream(new FileOutputStream(outJar.toFile()), manifest)) {
            count += addTree(jar, classesDir, "");
            if (Files.isDirectory(webDir)) {
                count += addTree(jar, webDir, "web");
            }
            // 数据目录占位说明（首次运行 java 程序会自动创建 data/ 与 JSON 文件）
        }
        System.out.println("Jar created: " + outJar);
        System.out.println("Entries: " + count + ", size: " + Files.size(outJar) + " bytes");
    }

    private static int addTree(final JarOutputStream jar, final Path root, final String prefix) throws IOException {
        final int[] counter = {0};
        Files.walkFileTree(root, new SimpleFileVisitor<Path>() {
            @Override
            public FileVisitResult visitFile(Path file, BasicFileAttributes attrs) throws IOException {
                String relative = root.relativize(file).toString().replace('\\', '/');
                String entryName = prefix.isEmpty() ? relative : prefix + "/" + relative;
                JarEntry entry = new JarEntry(entryName);
                entry.setTime(attrs.lastModifiedTime().toMillis());
                jar.putNextEntry(entry);
                Files.copy(file, jar);
                jar.closeEntry();
                counter[0]++;
                return FileVisitResult.CONTINUE;
            }
        });
        return counter[0];
    }
}
