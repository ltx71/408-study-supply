# 408 补给站 · 启动本机 MariaDB（开发/小规模使用）
$ErrorActionPreference = 'Stop'
$DbHome = 'D:\wangluo\mariadb'
$Data = 'D:\wangluo\mariadb-data'
$Port = 3307
$Exe = Join-Path $DbHome 'bin\mariadbd.exe'
$Ini = Join-Path $Data 'my.ini'

if (-not (Test-Path $Exe)) {
    Write-Host '未找到 MariaDB：D:\wangluo\mariadb' -ForegroundColor Yellow
    Write-Host '请先按 docs/deploy-cloud.md 或 README 安装数据库；本次只启动网页服务。' -ForegroundColor Yellow
    exit 0
}
if (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue) {
    Write-Host "MariaDB 已在 127.0.0.1:$Port 运行" -ForegroundColor Green
    exit 0
}
if (-not (Test-Path $Ini)) { throw "数据库配置不存在：$Ini" }

Write-Host "启动 MariaDB（127.0.0.1:$Port）..." -ForegroundColor Cyan
$p = Start-Process $Exe -ArgumentList @(
    "--defaults-file=$Ini",
    "--port=$Port",
    "--bind-address=127.0.0.1",
    "--console"
) -RedirectStandardOutput (Join-Path $Data 'server.log') -RedirectStandardError (Join-Path $Data 'server.err') -PassThru

for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Milliseconds 300
    if (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue) {
        Write-Host "MariaDB 已启动（PID $($p.Id)）" -ForegroundColor Green
        exit 0
    }
}
Write-Host 'MariaDB 启动超时，请查看 D:\wangluo\mariadb-data\server.err' -ForegroundColor Red
exit 1
