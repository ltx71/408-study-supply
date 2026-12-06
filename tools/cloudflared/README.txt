Cloudflare Tunnel（cloudflared）· Windows 64 位
======================================================================

文件：cloudflared.exe
版本：2026.12.0
构建时间：2026-12-03T06:32 UTC
来源：https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe
官方文档：https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/
许可证：Apache License 2.0（见同目录 LICENSE.txt）
SHA-256：D0E5EA55D46D0D28E5B55029F5A960B08751594634EB75E43652AEEB0082BCBA
签名：Cloudflare, Inc.（已通过 Windows Authenticode 验证）

一、这是什么
----------------------------------------------------------------------
cloudflared 是 Cloudflare Tunnel 的客户端，可以把本机 4080 端口的
「408 补给站」映射成一个 https://xxxx.trycloudflare.com 临时公网地址，
不需要公网 IP、不需要路由器端口映射。

二、项目里怎么用
----------------------------------------------------------------------
推荐：双击项目根目录下的
    公网访问\公网稳定访问.bat
脚本会自动查找本目录的 cloudflared.exe。

也可以手动运行：

    cd /d D:\java\java作业408答题
    tools\cloudflared\cloudflared.exe tunnel --url http://127.0.0.1:4080

先启动 408 补给站（java -jar 408补给站.jar），再运行上面的命令；
把窗口里出现的 https://xxxx.trycloudflare.com 发给别人即可。

三、注意
----------------------------------------------------------------------
- 免费 quick tunnel 的域名是临时的，重启会变；
- 电脑必须保持开机、联网，关闭窗口隧道即断开；
- 国内访问 Cloudflare 的速度取决于网络环境；
- 免费 quick tunnel 偶尔会被 Cloudflare 限流（日志里是 429 / Tunnelstore
  request failed），等 1-2 分钟或换网络再试；长期使用请用命名隧道或云服务器；
- 10-29 人同时使用建议云服务器，见 公网访问\deploy\README.md；
- 本 exe 约 55MB，已在 .gitignore 中排除，不提交到 GitHub。
- 重新下载后请核对 SHA-256，或右键属性 → 数字签名 确认签名者为
  Cloudflare, Inc.。

Copyright © 2026 罗天祥 · MIT License（本项目文件）
cloudflared 版权归 Cloudflare, Inc.，遵循 Apache-2.0。
