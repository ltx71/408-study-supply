# 第三方运行库

| 文件 | 用途 | 许可 |
| --- | --- | --- |
| `mysql-connector-j-9.4.0.jar` | MariaDB/MySQL JDBC 驱动 | GPLv2 + FOSS Exception（Oracle） |
| `zxing-core-3.5.3.jar` | 二维码/条码检测 | Apache License 2.0 |
| `zxing-javase-3.5.3.jar` | ZXing Java SE 适配 | Apache License 2.0 |

这些 jar 是 v1.2 讨论区/图片审核需要的运行库；`408补给站.jar` 的
`Class-Path` 会引用本目录，启动时请保持 `lib/` 与 jar 同级。

许可证全文与来源：

- <https://github.com/mysql/mysql-connector-j>
- <https://github.com/zxing/zxing>

如果要把项目用于闭源商业分发，请先自行确认 MySQL Connector/J 的
GPL/FOSS Exception 是否满足你的分发方式；ZXing 为 Apache 2.0。
