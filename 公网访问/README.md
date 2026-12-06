# 公网访问 · 专区

本目录把「408 补给站」的公网访问相关文件集中在一起，避免和本机启动脚本混在根目录。

## 先选方案

| 场景 | 用哪个 | 人数 |
| --- | --- | --- |
| 给 2-3 个同学临时看一眼 | `公网临时访问.bat`（localhost.run） | 2-3 |
| 没有服务器，但想比免费 SSH 稳一点 | `公网稳定访问.bat`（Cloudflare Tunnel） | 5-10 |
| 10-29 人同时使用 | `deploy/` 里的云服务器方案 | 10-29 |

## 文件

```text
公网访问/
├─ 公网临时访问.bat      localhost.run 免费 SSH 隧道
├─ 公网稳定访问.bat      Cloudflare Tunnel
├─ 公网访问说明.md       完整说明（含 ngrok / 云服务器 / 端口映射）
└─ deploy/
   ├─ README.md          10-29 人云服务器部署步骤
   ├─ 408.service        Linux systemd 常驻服务
   ├─ nginx-408.conf     Nginx 反向代理示例
   └─ start-server.bat   Windows 服务器公网启动
```

## Cloudflare Tunnel

`cloudflared.exe` 已下载到：

```text
..\tools\cloudflared\cloudflared.exe
```

版本、SHA-256、许可证见 `..\tools\cloudflared\`。

双击 `公网稳定访问.bat` 即可；脚本会自动查找上面的 exe 并启动本机服务。

## 注意

- 免费隧道会限速、地址会变，演示完关闭窗口；
- Cloudflare 免费 quick tunnel 偶尔返回 429（限流），等 1-2 分钟或换网络再试；
- 10-29 人请用 `deploy/README.md` 的云服务器方案；
- 公网只发给信任的人，访问码不要发到公开群；
- 本目录和 `tools/cloudflared/` 都不包含 `data/access-code.txt` 或用户档案。

---

Copyright © 2026 罗天祥 · MIT License
