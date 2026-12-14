# 第三方组件说明

本项目主体代码以 Java 8 编写；签到/题库/档案仍只依赖 JRE，讨论区与艺术字体额外包含以下第三方组件：

## Eclipse Compiler for Java (ECJ)

- 文件：`tools/ecj.jar`
- 用途：本机没有 JDK 时，用 JRE + ECJ 编译 Java 源码（`重新打包.bat` 的备用编译器）
- 许可证：Eclipse Public License 2.0 (EPL-2.0)
- 项目主页：<https://www.eclipse.org/jdt/>
- 许可证全文：<https://www.eclipse.org/legal/epl-2.0/>

`tools/ecj.jar` 的版权归 Eclipse Foundation 及其贡献者所有，适用 EPL-2.0；
本仓库仅将其作为构建工具再分发，未修改其源代码。

## MySQL Connector/J

- 文件：`lib/mysql-connector-j-9.4.0.jar`
- 用途：讨论区连接 MariaDB/MySQL
- 许可证：GPLv2 + FOSS Exception（Oracle）
- 项目主页：<https://github.com/mysql/mysql-connector-j>

## ZXing

- 文件：`lib/zxing-core-3.5.3.jar`、`lib/zxing-javase-3.5.3.jar`
- 用途：评论图片二维码/条码检测
- 许可证：Apache License 2.0
- 项目主页：<https://github.com/zxing/zxing>

## LXGW WenKai Lite 字体子集

- 文件：`web/fonts/lxgwwenkai-subset.woff2`（由 OFL 授权的 LXGW WenKai Lite 子集化，仅作网页字体）
- 用途：页面中的楷体标题、诗句与强调文字
- 许可证：SIL Open Font License 1.1
- 来源：<https://github.com/lxgw/LxgwWenKai-Lite>
- 许可证全文：`web/fonts/OFL.txt`

## 其他

- `tools/JarPacker.java`、`src/`、`web/` 为本作品原创代码，版权归罗天祥所有；
- 项目不包含 JDK/JRE，运行环境由部署者自行安装；
- 除上述字体子集外，页面主要使用系统字体；
- 所有图标、签到画面、插画均由项目代码现场绘制，不包含第三方图片素材；
- 游戏空间不使用官方图片、Logo 或原文，名称仅用于说明题材；视频卡仅跳转 B 站搜索；
- 不包含任何第三方音乐录音；氛围音乐由 Web Audio 现场生成。

---

© 2026 罗天祥 · 本产品全部版权归罗天祥所有。
