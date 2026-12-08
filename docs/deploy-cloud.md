# 408 补给站 · 公网部署与开放注意事项

> 本文是 v1.2 的部署手册。**购买云服务器、域名和备案需要你的账号与支付信息，
> 我无法替你下单**；下面的步骤可以在你买好后直接照做，也可以把 SSH / 域名
> 信息给我，我远程帮你部署。

## 一、先选方案

| 方案 | 稳定性 | 适合 | 注意 |
| --- | --- | --- | --- |
| 家里电脑 + Cloudflare Tunnel | 电脑关机就断 | 10–29 人小范围试用 | 不能承诺 24h；快速隧道会限流 |
| 云服务器 + 域名 + Nginx | 稳定 | 正式开放 | 需要买服务器、域名；中国大陆需 ICP 备案 |
| 云服务器 + 对象存储/CDN | 更稳 | 图片多、访问量大 | 额外成本与配置 |

正式开放建议：**2 核 4G、5M 带宽、Ubuntu 24.04** 的轻量云服务器；先买 1 个月
试用，不要一次买多年。中国大陆节点需要 ICP 备案；不想备案可选香港/新加坡，
但延迟和合规责任不同。

## 二、服务器初始化

```bash
# Ubuntu 24.04
sudo apt update && sudo apt upgrade -y
sudo apt install -y openjdk-17-jre-headless nginx mariadb-server certbot python3-certbot-nginx
sudo systemctl enable --now mariadb nginx
```

创建数据库（云上必须换掉默认密码）：

```sql
CREATE DATABASE dsh408 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'dsh408'@'127.0.0.1' IDENTIFIED BY '这里换成强密码';
GRANT ALL PRIVILEGES ON dsh408.* TO 'dsh408'@'127.0.0.1';
FLUSH PRIVILEGES;
```

## 三、上传程序

本地打包后的文件：

```text
408补给站.jar
lib/                 # mysql-connector-j、zxing
data/bank/           # 160 道题
data/access-code.txt # 首次启动会生成；也可预先放
```

上传：

```bash
sudo mkdir -p /opt/dsh408
sudo useradd -r -s /usr/sbin/nologin dsh408 || true
# 本机执行
scp -r 408补给站.jar lib data/bank user@服务器:/tmp/dsh408/
# 服务器执行
sudo mv /tmp/dsh408/* /opt/dsh408/
sudo mkdir -p /opt/dsh408/data/community/images
sudo chown -R dsh408:dsh408 /opt/dsh408
```

## 四、配置环境变量

新建 `/etc/dsh408.env`（权限 600，只有 root/dsh408 可读）：

```ini
DSH408_DB_URL=jdbc:mysql://127.0.0.1:3306/dsh408?useUnicode=true&characterEncoding=utf8&serverTimezone=Asia/Shanghai&useSSL=false&allowPublicKeyRetrieval=true
DSH408_DB_USER=dsh408
DSH408_DB_PASS=这里换成长随机密码
DSH408_ADMIN_TOKEN=这里换成长随机审核令牌
```

**不要**把 `DSH408_ADMIN_TOKEN` 写进仓库或发给普通用户；它用于人工审核接口。

## 五、systemd 服务

`/etc/systemd/system/dsh408.service`：

```ini
[Unit]
Description=408 Study Supply
After=network.target mariadb.service

[Service]
Type=simple
User=dsh408
WorkingDirectory=/opt/dsh408
EnvironmentFile=/etc/dsh408.env
ExecStart=/usr/bin/java -Dfile.encoding=UTF-8 -jar /opt/dsh408/408补给站.jar --host=127.0.0.1 --port=4080
Restart=always
RestartSec=3
LimitNOFILE=65535

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now dsh408
sudo systemctl status dsh408
```

只监听 `127.0.0.1`，由 Nginx 对外；**不要**把 4080 或 3306 直接暴露到公网。

## 六、Nginx + HTTPS

`/etc/nginx/sites-available/dsh408`：

```nginx
server {
    listen 80;
    server_name your-domain.com;
    client_max_body_size 5m;

    location / {
        proxy_pass http://127.0.0.1:4080;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/dsh408 /etc/nginx/sites-enabled/dsh408
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d your-domain.com
```

防火墙只开 22/80/443：

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
```

## 七、开放前的注意事项

### 1. 评论与审核

- 代码内置本地规则：网址、二维码、联系方式、广告、辱骂/威胁、刷屏和重复内容
  会被折叠或转人工复核；图片会解码、缩放、去 EXIF 并做二维码检测。
- 规则不是 AI，不能保证 100% 准确；正式开放必须有**人工审核入口**：
  `#/admin` 或 `GET /api/community/admin/queue`（请求头 `X-Admin-Token`）。
- 达到 3 条举报会自动转为 `pending`；管理员可 `published / shadow / removed`。
- 建议开放初期**邀请制**：访问码只发给同学，昵称+访问码仍是轻量门槛，不是实名账号体系。

### 2. 法律与合规

- 中国大陆节点需要 ICP 备案；评论/图片属于用户生成内容，需要隐私政策、
  用户协议、举报入口和内容处置机制。
- 不要公开收集身份证、手机号等敏感信息；当前只保存昵称、学习记录、评论和图片。
- 图片会去掉 EXIF；仍建议在隐私政策中说明存储位置、保留时间和删除方式。
- 若面向未成年人或公开招生，先咨询学校/平台合规要求。

### 3. 数据与备份

```bash
# 每天备份数据库和上传图片
mysqldump -u dsh408 -p dsh408 | gzip > /backup/dsh408-$(date +%F).sql.gz
tar czf /backup/uploads-$(date +%F).tgz -C /opt/dsh408 data/community
```

- 备份放到另一台机器/对象存储，不要只放同一块云盘。
- `data/access-code.txt` 和 `data/users/` 是访问凭据/学习档案，不要提交 Git。
- 定期演练恢复；至少保留 7 天。

### 4. 防滥用

- 已限制：评论 5 条/分钟、重复内容、500 字上限、图片 2.5MB、举报阈值。
- 公网建议再加：Nginx `limit_req`、Cloudflare WAF、注册/邀请码；
  评论图片可改存对象存储，避免磁盘打满。
- 监控：`journalctl -u dsh408 -f`、磁盘、数据库连接数、备份是否成功。

### 5. 性能

- Nginx 开启 gzip/HTTP2/静态缓存；Java 服务只做 API。
- MySQL 对 `comments(qid,status,created_at)` 已有索引；数据量大后再加缓存/分页。
- 图片不要直接放 `web/`，当前通过带权限的 `/api/community/image` 输出。

## 八、Cloudflare Tunnel（临时方案）

如果只是先让同学试用，可以继续用 `公网访问/公网稳定访问.bat`：

- 电脑必须开机，隧道断开就不可用；
- 免费 quick tunnel 会限流、URL 会变，不适合正式开放；
- 正式上线请用云服务器 + 域名 + HTTPS。

## 九、我能替你做的部分

你买好服务器/域名后，把 SSH 登录方式、域名和想要的数据库名发我，我可以：
部署 Jar、MariaDB、Nginx、HTTPS、systemd、备份脚本，并做一轮公网 E2E。
购买/备案/支付需要你自己完成。
