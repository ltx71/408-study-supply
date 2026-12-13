# 补给宇宙 · Windows 云服务器 HTTPS（Caddy 自动证书）
# 用法（管理员 PowerShell）：
#   .\enable-https.ps1 -Domain your-domain.com
# 前置：
#   1. 域名 A 记录已指向服务器公网 IP；
#   2. 阿里云安全组放行 TCP 80、443；
#   3. 杭州/大陆节点已 ICP 备案（否则域名访问会被拦截）。
# 不重装系统，不改数据库；Caddy 只做 80/443 -> 127.0.0.1:4080 反向代理。

param(
    [Parameter(Mandatory = $true)]
    [string]$Domain,
    [string]$PublicIp = '47.96.38.196'
)

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$Root = 'C:\caddy'
$Zip = Join-Path $Root 'caddy.zip'
$Exe = Join-Path $Root 'caddy.exe'
$Config = Join-Path $Root 'Caddyfile'
$Nssm = 'C:\dsh408\nssm\nssm.exe'
$Domain = $Domain.Trim().TrimEnd('.')
if ($Domain -notmatch '^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$') { throw '域名格式不正确。' }

if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw '请以管理员身份运行 PowerShell。'
}

New-Item -ItemType Directory -Force -Path $Root | Out-Null

Write-Host '检查 DNS...' -ForegroundColor Cyan
try {
    $dns = Resolve-DnsName $Domain -Type A -ErrorAction Stop | Where-Object { $_.IPAddress } | Select-Object -First 1
    if ($dns -and $dns.IPAddress -ne $PublicIp) {
        Write-Host "警告：$Domain 当前解析到 $($dns.IPAddress)，不是 $PublicIp；证书申请可能失败。" -ForegroundColor Yellow
    } elseif ($dns) {
        Write-Host "DNS OK -> $($dns.IPAddress)" -ForegroundColor Green
    }
} catch {
    Write-Host 'DNS 查询失败或尚未生效；如果刚添加 A 记录，请等 10 分钟再试。' -ForegroundColor Yellow
}

if (-not (Test-Path $Exe)) {
    Write-Host '下载 Caddy...' -ForegroundColor Cyan
    $urls = @(
        'https://ghproxy.net/https://github.com/caddyserver/caddy/releases/download/v2.8.4/caddy_2.8.4_windows_amd64.zip',
        'https://ghfast.top/https://github.com/caddyserver/caddy/releases/download/v2.8.4/caddy_2.8.4_windows_amd64.zip'
    )
    $ok = $false
    foreach ($url in $urls) {
        try {
            & curl.exe -L --ssl-no-revoke -o $Zip $url
            if ((Test-Path $Zip) -and (Get-Item $Zip).Length -gt 1000000) { $ok = $true; break }
        } catch { }
    }
    if (-not $ok) { throw 'Caddy 下载失败。' }
    Expand-Archive $Zip -DestinationPath $Root -Force
    Remove-Item $Zip -Force
}
if (-not (Test-Path $Exe)) { throw 'Caddy 解压后没有找到 caddy.exe' }

$configText = @"
$Domain {
    encode zstd gzip
    reverse_proxy 127.0.0.1:4080
}
"@
Set-Content $Config $configText -Encoding UTF8

if (-not (Get-NetFirewallRule -DisplayName 'Caddy HTTPS 80' -ErrorAction SilentlyContinue)) {
    New-NetFirewallRule -DisplayName 'Caddy HTTPS 80' -Direction Inbound -Protocol TCP -LocalPort 80 -Action Allow | Out-Null
}
if (-not (Get-NetFirewallRule -DisplayName 'Caddy HTTPS 443' -ErrorAction SilentlyContinue)) {
    New-NetFirewallRule -DisplayName 'Caddy HTTPS 443' -Direction Inbound -Protocol TCP -LocalPort 443 -Action Allow | Out-Null
}

if (Test-Path $Nssm) {
    & cmd.exe /c "sc stop Caddy >nul 2>&1" | Out-Null
    Start-Sleep -Seconds 2
    & cmd.exe /c "sc delete Caddy >nul 2>&1" | Out-Null
    Start-Sleep -Seconds 2
    & $Nssm install Caddy $Exe | Out-Null
    & $Nssm set Caddy AppParameters "run --config $Config" | Out-Null
    & $Nssm set Caddy AppDirectory $Root | Out-Null
    & $Nssm set Caddy AppStdout (Join-Path $Root 'caddy.log') | Out-Null
    & $Nssm set Caddy AppStderr (Join-Path $Root 'caddy.err.log') | Out-Null
    & $Nssm set Caddy Start SERVICE_AUTO_START | Out-Null
    & $Nssm start Caddy | Out-Null
    Start-Sleep -Seconds 8
} else {
    throw '没有找到 NSSM，请先完成 C:\dsh408 的部署。'
}

Write-Host ''
Write-Host 'HTTPS 服务已启动。' -ForegroundColor Green
Write-Host "地址：https://$Domain" -ForegroundColor Yellow
Write-Host '首次申请证书可能需要 10-30 秒；如果失败，查看 C:\caddy\caddy.err.log。' -ForegroundColor DarkYellow
Write-Host ''
try {
    $health = Invoke-RestMethod -Uri "https://$Domain/api/health" -TimeoutSec 20
    Write-Host ('健康检查：' + ($health | ConvertTo-Json -Compress)) -ForegroundColor Green
} catch {
    Write-Host ('HTTPS 检查暂未通过：' + $_.Exception.Message) -ForegroundColor Yellow
}
Write-Host ''
Write-Host '别忘了：阿里云安全组放行 TCP 80 和 443；大陆节点还需要 ICP 备案。' -ForegroundColor Red
