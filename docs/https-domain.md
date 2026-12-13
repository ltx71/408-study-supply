# 域名 + HTTPS（Windows 云服务器）

当前服务器：`47.96.38.196`，网站监听 `4080`，现在只有 HTTP。

## 一、必须满足

1. 已购买域名，并完成实名认证；
2. 域名 A 记录指向 `47.96.38.196`；
3. 阿里云安全组入方向放行 `TCP 80`、`TCP 443`；
4. 杭州/中国大陆节点：域名完成 **ICP 备案**（否则可能被拦截）；
5. 网站服务 `DSH408` 正在运行。

## 二、DNS

阿里云 DNS：

```text
记录类型：A
主机记录：@        -> 47.96.38.196
主机记录：www      -> 47.96.38.196
TTL：10 分钟
```

验证：

```powershell
nslookup 你的域名
```

## 三、安装 HTTPS

把 `deploy/enable-https.ps1` 上传到服务器，管理员 PowerShell 执行：

```powershell
New-Item -ItemType Directory -Force C:\caddy | Out-Null
curl.exe -L --ssl-no-revoke -o C:\caddy\enable-https.ps1 https://cdn.jsdelivr.net/gh/ltx71/408-study-supply@main/deploy/enable-https.ps1
powershell -ExecutionPolicy Bypass -File C:\caddy\enable-https.ps1 -Domain 你的域名
```

脚本会：

- 下载 Caddy；
- 写 `C:\caddy\Caddyfile`；
- 用 NSSM 注册 `Caddy` 服务；
- 放行 Windows 防火墙 80/443；
- 自动申请 Let's Encrypt 证书；
- 反向代理 `https://你的域名` -> `127.0.0.1:4080`。

成功后：

```text
https://你的域名
```

## 四、验证

```powershell
curl.exe -I https://你的域名
curl.exe https://你的域名/api/health
```

证书日志：

```text
C:\caddy\caddy.log
C:\caddy\caddy.err.log
```

## 五、常见失败

- `no such host`：DNS 没生效；
- `connection refused`：安全组/防火墙 80/443 没开；
- `acme: ...`：域名未备案、80 被占用或 DNS 指错；
- 浏览器证书错误：等 Caddy 申请完，或检查域名是否被 CDN 代理。

## 六、ICP 备案

杭州 ECS 需要阿里云备案服务号。试用/按量实例可能不满足备案条件，先到阿里云 **ICP 代备案系统**确认。ICP 需要本人身份证、人脸核验，无法由代码或他人代办。

没有备案时，建议继续用 IP + HTTP 测试，不要把域名正式公开。
