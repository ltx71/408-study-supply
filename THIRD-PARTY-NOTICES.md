# 第三方组件说明

本项目主体代码为零第三方依赖的 Java 8 作品，但仓库中包含以下第三方组件：

## Eclipse Compiler for Java (ECJ)

- 文件：`tools/ecj.jar`
- 用途：本机没有 JDK 时，用 JRE + ECJ 编译 Java 源码（`重新打包.bat` 的备用编译器）
- 许可证：Eclipse Public License 2.0 (EPL-2.0)
- 项目主页：<https://www.eclipse.org/jdt/>
- 许可证全文：<https://www.eclipse.org/legal/epl-2.0/>

`tools/ecj.jar` 的版权归 Eclipse Foundation 及其贡献者所有，适用 EPL-2.0；
本仓库仅将其作为构建工具再分发，未修改其源代码。

## 其他

- `tools/JarPacker.java`、`src/`、`web/` 为本作品原创代码，版权归罗天祥所有；
- 项目不包含 JDK/JRE，运行环境由部署者自行安装；
- 页面使用的字体为系统字体，不随仓库分发字体文件；
- 所有图标、签到画面、插画均由项目代码现场绘制，不包含第三方图片素材。

---

© 2026 罗天祥 · 本产品全部版权归罗天祥所有。
