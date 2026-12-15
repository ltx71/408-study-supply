# 补给宇宙 · 云服务器增量更新（只替换 app.jar，不动数据库和系统）
# 用法（管理员 PowerShell）：
#   .\update-cloud.ps1
# 前置：C:\dsh408\app 已存在，DSH408 服务已注册。

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$Version = '1.9.1'
$ExpectedSha = 'e585134283800969c98a4210b3885ee02d6b2635e4ca50afb9914342f67c2778'
$App = 'C:\dsh408\app'
$Jar = Join-Path $App 'app.jar'
$New = Join-Path $App 'app.jar.new'
$Bak = Join-Path $App 'app.jar.bak'
$Urls = @(
    'https://ghproxy.net/https://github.com/ltx71/408-study-supply/releases/download/v1.9.1/408-study-supply-1.9.1.jar',
    'https://ghfast.top/https://github.com/ltx71/408-study-supply/releases/download/v1.9.1/408-study-supply-1.9.1.jar',
    'https://github.com/ltx71/408-study-supply/releases/download/v1.9.1/408-study-supply-1.9.1.jar',
    'https://ghproxy.net/https://raw.githubusercontent.com/ltx71/408-study-supply/v1.9.1/release/app.jar'
)

if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw '请以管理员身份运行 PowerShell。'
}
if (-not (Get-Service -Name DSH408 -ErrorAction SilentlyContinue)) {
    throw '没有找到 DSH408 服务，请先完成云服务器首次部署。'
}

Write-Host "下载 v$Version app.jar..." -ForegroundColor Cyan
$downloaded = $false
foreach ($Url in $Urls) {
    Write-Host "  尝试：$Url" -ForegroundColor DarkGray
    if (Test-Path $New) { Remove-Item $New -Force -ErrorAction SilentlyContinue }
    # 旧版 Windows curl 不支持 --ssl-no-revoke，这里只用最基础的 -L -o。
    $ok = $false
    try {
        & curl.exe -L -o $New $Url
        $ok = ($LASTEXITCODE -eq 0) -and (Test-Path $New) -and ((Get-Item $New).Length -gt 500000)
    } catch { $ok = $false }
    if (-not $ok) {
        Write-Host '  curl 下载失败，改用 PowerShell 下载...' -ForegroundColor DarkGray
        try {
            if (Test-Path $New) { Remove-Item $New -Force -ErrorAction SilentlyContinue }
            Invoke-WebRequest -Uri $Url -OutFile $New -UseBasicParsing -TimeoutSec 180
            $ok = (Test-Path $New) -and ((Get-Item $New).Length -gt 500000)
        } catch { $ok = $false }
    }
    if ($ok) {
        $sha = (Get-FileHash $New -Algorithm SHA256).Hash.ToLowerInvariant()
        Write-Host "  下载完成：$((Get-Item $New).Length) 字节，SHA256=$sha" -ForegroundColor DarkGray
        if ($sha -eq $ExpectedSha) {
            $downloaded = $true
            break
        }
        Write-Host '  文件哈希不是 v1.9.1，换下一个地址...' -ForegroundColor Yellow
    }
    if (Test-Path $New) { Remove-Item $New -Force -ErrorAction SilentlyContinue }
}
if (-not $downloaded) {
    throw "下载失败或文件不是 v$Version；请把上面日志发给站长。可手动把 408-study-supply-1.9.1.jar 复制为 C:\dsh408\app\app.jar 后重启 DSH408。"
}

Write-Host '备份旧版本并替换...' -ForegroundColor Cyan
if (Test-Path $Jar) { Copy-Item $Jar $Bak -Force }
Stop-Service DSH408 -Force
Start-Sleep -Seconds 2
Move-Item $New $Jar -Force
# 兼容早期部署的启动脚本：同时放一份中文文件名，避免旧 run-server.bat 找不到 jar。
Copy-Item $Jar (Join-Path $App '408补给站.jar') -Force
Start-Service DSH408
Start-Sleep -Seconds 7

Write-Host '检查服务...' -ForegroundColor Cyan
Get-Service DSH408, MariaDB408 | Format-Table -AutoSize
try {
    $h = Invoke-RestMethod 'http://127.0.0.1:4080/api/health' -TimeoutSec 10
    Write-Host ('健康检查：' + ($h | ConvertTo-Json -Compress)) -ForegroundColor Green
    $healthVersion = ''
    if ($h.version) { $healthVersion = [string]$h.version }
    elseif ($h.data -and $h.data.version) { $healthVersion = [string]$h.data.version }
    if ($healthVersion -ne $Version) {
        Write-Host "警告：健康检查版本是 $healthVersion，不是 $Version。请检查 DSH408 是否仍在运行旧进程。" -ForegroundColor Red
        Write-Host '可回滚：Stop-Service DSH408; Move-Item C:\dsh408\app\app.jar.bak C:\dsh408\app\app.jar -Force; Start-Service DSH408' -ForegroundColor Yellow
    }
} catch {
    Write-Host ('健康检查失败：' + $_.Exception.Message) -ForegroundColor Red
    Write-Host '可回滚：Stop-Service DSH408; Move-Item C:\dsh408\app\app.jar.bak C:\dsh408\app\app.jar -Force; Start-Service DSH408' -ForegroundColor Yellow
}
