# 本机 WSL2 运行 408 补给站

> 当前环境：Windows + WSL2 `Ubuntu-24.04`，服务器和 MariaDB 都在 Linux 里跑。
> 不需要云端系统盘，也不会清空 Windows。`C:\Users\luo15\Desktop\_ltx.pem`
> 是远程 Linux 私钥；WSL 本地运行不需要它，本项目没有使用、也没有上传它。

## 一、启动

双击桌面 **`408 WSL 服务器`**，或在项目根目录双击 **`启动WSL服务器.bat`**。

它会：

1. 进入 `Ubuntu-24.04`；
2. 如果 MariaDB 没运行，先拉起 MariaDB；
3. 启动 `http://localhost:4080`；
4. 打开浏览器。

当前访问码会显示在 `启动WSL服务器.bat` 的窗口里，也可以查看：

```bash
wsl -d Ubuntu-24.04 -u root -- cat /opt/dsh408/data/access-code.txt
```

## 二、文件位置

| 内容 | 路径 |
| --- | --- |
| 程序目录（Linux） | `/opt/dsh408` |
| 数据/访问码/上传图片 | `/opt/dsh408/data` |
| 启动日志 | `/var/log/dsh408.log` |
| 数据库环境变量 | `/opt/dsh408/data/wsl.env`（权限 600，**不要提交 Git**） |
| MariaDB | WSL 内 `127.0.0.1:3306`，库 `dsh408` |

Windows 路径映射：资源管理器打开 `\\wsl.localhost\Ubuntu-24.04\opt\dsh408`。

## 三、手机访问（同一 Wi-Fi）

1. 右键桌面 **`408 手机WSL访问`** → **以管理员身份运行**。
2. 它会读取 WSL IP，设置 Windows 端口转发 `4080`，并添加防火墙规则。
3. 窗口会打印 `http://<电脑局域网IP>:4080`，手机浏览器打开即可。

WSL 重启后 IP 可能变化，重新运行一次即可。电脑关机/睡眠后网站不可访问，这是本机方案的固有限制。

## 四、停止 / 重启

停止网页服务：

```powershell
wsl -d Ubuntu-24.04 -u root -- pkill -f '[4]08补给站.jar'
```

停止/查看 MariaDB：

```powershell
wsl -d Ubuntu-24.04 -u root -- mysqladmin ping
wsl -d Ubuntu-24.04 -u root -- mysqladmin shutdown
```

重新启动：双击 `408 WSL 服务器`。

## 五、改数据库密码 / 审核令牌

编辑 `/opt/dsh408/data/wsl.env`：

```bash
wsl -d Ubuntu-24.04 -u root -- nano /opt/dsh408/data/wsl.env
```

修改 `DSH408_DB_PASS` 后，同时修改 MariaDB 用户密码，再重启网页服务。
人工审核台是 `#/admin`，需要在环境里加：

```ini
DSH408_ADMIN_TOKEN=换成长随机字符串
```

并重启服务。不要把 `wsl.env` 提交到 GitHub。

## 六、备份

```bash
# 学习档案 + 上传图片
wsl -d Ubuntu-24.04 -u root -- tar czf /mnt/d/408-backup/data-$(date +%F).tgz /opt/dsh408/data

# 数据库
wsl -d Ubuntu-24.04 -u root -- bash -lc "set -a; . /opt/dsh408/data/wsl.env; set +a; mysqldump -u\$DSH408_DB_USER -p\$DSH408_DB_PASS dsh408 | gzip > /mnt/d/408-backup/db-\$(date +%F).sql.gz"
```

建议定期把 `D:\408-backup` 再复制到移动硬盘。

## 七、稳定公网的限制

WSL2 方案适合本机/同一 Wi-Fi 访问；**电脑关机或 WSL 停止，网站就不可用**。
要 24 小时稳定公网，仍需要：

- 云服务器（Linux 或 Windows）；
- 域名 + HTTPS；
- 或一台常开的 Linux 主机 + 反向代理。

你没有让我清空云服务器系统盘，所以目前云服务器保持原样；本机 WSL 是独立环境。
