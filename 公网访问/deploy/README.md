# 408 补给站 · 公网部署说明（10-29 人）

> 本文件只解决「很多人同时打开」这件事。项目本身仍是零第三方依赖的 Java 8 作品。
> 版权归 罗天祥 所有。

## 先给结论

**10-29 人同时使用，推荐云服务器，不推荐免费临时隧道。**

| 方案 | 成本 | 速度 | 稳定性 | 适合人数 | 需要什么 |
| --- | --- | --- | --- | --- | --- |
| `公网访问\公网临时访问.bat`（localhost.run 免费 SSH 隧道） | 0 元 | 慢：实测每个请求被额外延迟 0.8 秒以上 | 低：地址每次变，电脑休眠/断网就断 | 2-3 人看个新鲜 | 一台联网电脑 |
| `公网访问\公网稳定访问.bat`（Cloudflare Tunnel） | 0 元 | 中等，国内取决于网络 | 中：临时域名，免费隧道不保证 | 5-10 人 | 已下载到 `tools\cloudflared\` |
| 云服务器（推荐） | 约 30-100 元/月（学生机更便宜） | 快：国内节点直连 | 高：固定 IP/域名，7×24 | 10-29 人很轻松 | 一台 2C2G 云服务器 |

为什么临时隧道不适合 10-29 人：免费隧道会限速、单连接承载能力有限，而且手机
浏览器第一次打开要请求 HTML/CSS/JS/API 十几个请求，每个都加 0.8 秒，体验会非常差；
人一多还会互相排队。云服务器没有这个限制，静态资源又有 gzip + 缓存，2C2G 足够。

---

## 方案一：云服务器（推荐，10-29 人）

### 买什么

- 阿里云/腾讯云/华为云的「轻量应用服务器」即可；
- **2 核 2G、Ubuntu 22.04 或 Debian 12**；
- 带宽 3-5Mbps 就够（页面首屏 gzip 后约 30KB/人，之后走缓存）；
- 有公网 IPv4，安全组放行 TCP **4080**（或 80，见 Nginx 部分）。

### 部署步骤（Ubuntu 22.04）

```bash
# 1. 安装 Java（项目是 Java 8 字节码，17 也能跑）
sudo apt update
sudo apt install -y openjdk-17-jre-headless
java -version

# 2. 建目录和专用用户
sudo useradd --system --home /opt/408 --shell /usr/sbin/nologin 408
sudo mkdir -p /opt/408
sudo chown -R $USER:$USER /opt/408   # 先给自己上传权限，上传完再交给 408 用户

# 3. 上传项目（在你自己的电脑上执行）
#    scp -r "408补给站.jar" 用户@服务器IP:/opt/408/
#    scp -r "data" 用户@服务器IP:/opt/408/
#    注意 data/bank 必须有；data/users 是学习档案，第一次可以为空

# 3.5 上传完把目录交给专用用户
sudo chown -R 408:408 /opt/408

# 4. 先手动跑一次，确认能启动
cd /opt/408
java -Dfile.encoding=UTF-8 -jar 408补给站.jar --host=0.0.0.0 --port=4080
```

浏览器打开 `http://服务器公网IP:4080`，用启动窗口里显示的访问码进入。

### 用 systemd 常驻（推荐）

项目里已经带了 `公网访问/deploy/408.service`：

```bash
sudo cp 公网访问/deploy/408.service /etc/systemd/system/408.service
# 按需修改文件里的路径和 User
sudo systemctl daemon-reload
sudo systemctl enable --now 408
sudo systemctl status 408
sudo journalctl -u 408 -f
```

### 防火墙

```bash
sudo ufw allow 4080/tcp
sudo ufw enable
```

云厂商控制台的「安全组/防火墙」也要放行 TCP 4080。

### 更新版本

```bash
sudo systemctl stop 408
# 覆盖 /opt/408/408补给站.jar
sudo systemctl start 408
```

`data/` 不要覆盖，里面是所有人的学习档案和访问码。

### 备份

```bash
tar -czf 408-data-$(date +%F).tar.gz /opt/408/data
```

---

## 方案二：Cloudflare Tunnel（0 元，5-10 人）

适合没有服务器、但想比免费 SSH 隧道稳一点的情况。

1. 下载 `cloudflared.exe`：
   <https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe>
2. 放到项目 `tools\cloudflared\cloudflared.exe`；
3. 双击 `公网访问\公网稳定访问.bat`；
4. 把窗口里的 `https://xxxx.trycloudflare.com` 发给同学。

限制：

- 免费 quick tunnel 的域名是临时的，重启就变；
- 国内访问 Cloudflare 的速度不稳定，10-29 人同时用不推荐；
- 电脑必须一直开机、联网，休眠/断网就失效。

---

## 方案三：免费 SSH 隧道（localhost.run，2-3 人）

双击 `公网访问\公网临时访问.bat` 即可，零下载、零成本。

但它**明确不适合 10-29 人**：

- 实测免费层会给每个请求加 0.8 秒以上延迟；
- 地址每次重启变化；
- 免费隧道有连接数和带宽限制；
- 电脑一休眠就断。

只建议「给 2-3 个同学看一眼」或答辩前临时演示。

---

## 可选：Nginx + 域名 + HTTPS

如果买了域名并完成备案（国内服务器），可以用 Nginx 反代到 `127.0.0.1:4080`，
再配 HTTPS。项目里带了 `公网访问/deploy/nginx-408.conf` 示例，改成你的域名即可。

没有域名也不影响答辩：直接 `http://公网IP:4080` 就能用。只是 HTTP 不加密，
访问码会以明文经过网络；**不要用真实密码当访问码**。

---

## 10-29 人需要注意

- 访问码是共享门槛，不是正式账号；只发给班级/小组。
- 每人用**自己的昵称**进入，进度各自保存在 `data/users/`，不会互相覆盖。
- 服务端是单机文件存储，29 人同时答题完全够用；再往上（几百人）才需要数据库。
- 公网长期开放建议加 Nginx Basic Auth、限制来源 IP，或只在答辩期间开放。
- 定期备份 `data/`。

---

© 2026 罗天祥 · 本产品全部版权归罗天祥所有。
