# 答案群岛 v1.8.3 · 公网 HTTPS

已有 HTTPS 的 Windows 服务器可下载[构建 2.3.3 的更新包](https://github.com/ltx71/408-study-supply/releases/download/v2.3.3/lab233.zip)，将压缩包与发布页上的 SHA-256 核对后，解压到新目录。在该目录的管理员 PowerShell 中运行 `.\deploy\update-cloud.ps1 -CheckOnly`，确认通过后再运行 `.\deploy\update-cloud.ps1`。更新脚本会备份旧应用，替换应用文件，然后检查健康接口。请保留原有的数据、证书和数据库。以下流程仅用于首次迁移。

适用于原有 Windows x64 部署，要求已有 C:\dsh408\app、DSH408 服务、run-server.bat 和 NSSM。不要为了更新重装系统、运行首次建站脚本或重新创建数据库。

## 准备

1. 在云服务器安全组允许 TCP 80 和 443。原有 TCP 4080 只用于兼容跳转。不要对公网开放 4082。
2. 使用稳定公网 IPv4 或已指向该服务器的域名。域名需满足当地接入要求。80 和 443 必须由此站点独占。
3. 从 [v1.7 云端升级包](https://github.com/ltx71/408-study-supply/releases/download/v2.1.0/isles.zip) 下载完整压缩包，核对发布页 SHA256 后解压。包内只有迁移工具、Caddy 官方发行压缩包和本站应用，不含数据库、证书或站点访问码。
4. 以管理员身份在解压目录执行。将示例地址换成自己的公网地址。

```powershell
.\deploy\enable-https.ps1 -Site 47.96.38.196 -CheckOnly
.\deploy\enable-https.ps1 -Site 47.96.38.196
```

## 切换与验证

Caddy 先向旧服务转发请求。公网 IPv4 使用 [Let's Encrypt 短期证书](https://letsencrypt.org/2026/03/11/shorter-certs-certbot)，由 [Caddy 的 ACME 签发器](https://caddyserver.com/docs/caddyfile/directives/tls) 管理续期。保持 DSH408Https 服务运行，保留证书存储和验证端口。

首次验证通过后才备份旧应用和启动文件，短暂重启 DSH408，并将 Java 限制到 127.0.0.1:4082。HTTP 80 和 4080 的 GET 及 HEAD 请求返回 308，其他明文请求不进入应用。请从外部网络打开 HTTPS 首页和 /api/health，确认版本为 2.2.0。旧 HTTP 浏览器存储与 HTTPS 分开。学习档案仍在原服务器。

失败时先检查 C:\dsh408\IslesHttps\caddy.err.log 和原站服务状态。切换阶段若健康检查失败，脚本尝试恢复 C:\dsh408\IslesHttps\before 中的 app.jar 与 run-server.bat。备份包含本机服务配置，禁止公开或上传。若需人工回退，先停止 DSH408Https 和 DSH408，恢复这两个文件，再启动 DSH408。回退后的旧站不提供加密访问。

历史版本曾在上传说明中包含访问码。管理员应在服务器上更换仍在使用的旧码，并通过私密渠道通知学员。
