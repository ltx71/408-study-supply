# 408 补给站 · Windows 云服务器一键部署
# 适用：Windows Server 2022 / 2019，管理员 PowerShell
# 不会重装系统、不会清空系统盘；只使用 C:\dsh408。
# 需要：阿里云安全组放行 TCP 4080（或 80），服务器可访问 GitHub / aka.ms / mariadb.org。

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

function Say($text) { Write-Host "`n== $text ==" -ForegroundColor Cyan }
function Fail($text) { Write-Host $text -ForegroundColor Red; exit 1 }
function Invoke-Nssm {
    param([Parameter(ValueFromRemainingArguments = $true)][string[]]$NssmArgs)
    $old = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    & $Nssm @NssmArgs 2>$null | Out-Null
    $code = $LASTEXITCODE
    $ErrorActionPreference = $old
    return $code
}

function Secret([int]$len = 24) {
    $chars = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#%'
    $r = New-Object System.Security.Cryptography.RNGCryptoServiceProvider
    $bytes = New-Object byte[] $len
    $r.GetBytes($bytes)
    -join ($bytes | ForEach-Object { $chars[$_ % $chars.Length] })
}

if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    Fail '请右键“以管理员身份运行” PowerShell，再执行本脚本。'
}

# 云服务器可能只有 C: 系统盘；D: 若是阿里云临时盘，关机后数据会丢。
# 因此固定使用 C:\dsh408，保证重启/关机后数据仍在。
$Root = 'C:\dsh408'
$Downloads = Join-Path $Root 'downloads'
$AppDir = Join-Path $Root 'app'
$DbDir = Join-Path $Root 'mariadb'
$DbData = Join-Path $Root 'mariadb-data'
$JdkDir = Join-Path $Root 'jdk'
$NssmDir = Join-Path $Root 'nssm'
$Logs = Join-Path $Root 'logs'
$DbPort = 3307
$SitePort = 4080
$DbName = 'dsh408'
$DbUser = 'dsh408'
$DbRootPassFile = Join-Path $Root 'db-root-password.txt'
$DbPassFile = Join-Path $Root 'db-app-password.txt'
$AdminTokenFile = Join-Path $Root 'admin-token.txt'
$ProjectZip = Join-Path $Downloads 'project.zip'
$JdkZip = Join-Path $Downloads 'jdk.zip'
$DbZip = Join-Path $Downloads 'mariadb.zip'
$NssmZip = Join-Path $Downloads 'nssm.zip'
$AriaZip = Join-Path $Downloads 'aria2.zip'
$AriaDir = Join-Path $Downloads 'aria2'
$Aria = $null

New-Item -ItemType Directory -Force -Path $Root, $Downloads, $AppDir, $Logs | Out-Null

function Download($url, $out) {
    if ((Test-Path $out) -and (Get-Item $out).Length -gt 1000) { return }
    if (Test-Path $out) { Remove-Item $out -Force }
    Say "下载 $(Split-Path $out -Leaf)"
    & curl.exe -L --ssl-no-revoke --retry 3 --retry-delay 3 -o $out $url
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path $out) -or (Get-Item $out).Length -lt 1000) {
        if (Test-Path $out) { Remove-Item $out -Force }
        throw "下载失败：$url"
    }
}

function DownloadAny($urls, $out, $label) {
    foreach ($u in $urls) {
        try {
            Download $u $out
            return
        } catch {
            Write-Host "  镜像失败，换下一个：$u" -ForegroundColor DarkYellow
        }
    }
    throw "$label 所有下载地址都失败；可以把文件放到 $out 后重跑脚本。"
}

Say '准备下载运行环境（约 300MB，请保持窗口打开）'
DownloadAny @(
    'https://aka.ms/download-jdk/microsoft-jdk-17-windows-x64.zip',
    'https://ghproxy.net/https://github.com/adoptium/temurin17-binaries/releases/download/jdk-17.0.13%2B11/OpenJDK17U-jdk_x64_windows_hotspot_17.0.13_11.zip'
) $JdkZip 'JDK'
# MariaDB 官方归档在部分国内网络只有十几 KB/s；先准备 aria2 多线程下载。
try {
    DownloadAny @(
        'https://ghproxy.net/https://github.com/aria2/aria2/releases/download/release-1.37.0/aria2-1.37.0-win-64bit-build1.zip',
        'https://ghfast.top/https://github.com/aria2/aria2/releases/download/release-1.37.0/aria2-1.37.0-win-64bit-build1.zip'
    ) $AriaZip 'aria2'
    if (-not (Test-Path (Join-Path $AriaDir 'aria2c.exe'))) {
        Expand-Archive $AriaZip -DestinationPath $AriaDir -Force
    }
    $Aria = Get-ChildItem $AriaDir -Recurse -Filter aria2c.exe | Select-Object -First 1 -ExpandProperty FullName
} catch {
    Write-Host '  aria2 准备失败，将退回 curl 断点续传。' -ForegroundColor DarkYellow
}

if (-not ((Test-Path $DbZip) -and (Get-Item $DbZip).Length -gt 80000000)) {
    if ($Aria) {
        Say '多线程下载 MariaDB'
        & $Aria -x 16 -s 16 -k 1M --file-allocation=none --check-certificate=false --continue=true -d $Downloads -o 'mariadb.zip' 'https://archive.mariadb.org/mariadb-11.4.8/winx64-packages/mariadb-11.4.8-winx64.zip'
    }
}
if (-not ((Test-Path $DbZip) -and (Get-Item $DbZip).Length -gt 80000000)) {
    Say 'aria2 未完成，改用 curl 断点续传（可反复重跑本脚本）'
    & curl.exe -L --ssl-no-revoke --retry 20 --retry-delay 5 -C - -o $DbZip 'https://archive.mariadb.org/mariadb-11.4.8/winx64-packages/mariadb-11.4.8-winx64.zip'
}
if (-not ((Test-Path $DbZip) -and (Get-Item $DbZip).Length -gt 80000000)) {
    throw 'MariaDB 仍未下载完整；保留 C:\dsh408\downloads\mariadb.zip，重新运行脚本会继续断点续传。'
}
DownloadAny @(
    'https://nssm.cc/release/nssm-2.24.zip'
) $NssmZip 'NSSM'
DownloadAny @(
    'https://codeload.github.com/ltx71/408-study-supply/zip/refs/heads/main',
    'https://ghproxy.net/https://github.com/ltx71/408-study-supply/archive/refs/heads/main.zip',
    'https://ghfast.top/https://github.com/ltx71/408-study-supply/archive/refs/heads/main.zip',
    'https://gh-proxy.com/https://github.com/ltx71/408-study-supply/archive/refs/heads/main.zip'
) $ProjectZip '项目压缩包'

Say '解压 JDK'
if (-not (Test-Path $JdkDir)) {
    Expand-Archive $JdkZip -DestinationPath $JdkDir -Force
}
$Java = Get-ChildItem $JdkDir -Recurse -Filter java.exe | Select-Object -First 1 -ExpandProperty FullName
if (-not $Java) { Fail 'JDK 解压后没有找到 java.exe' }

Say '解压 MariaDB'
if (-not (Test-Path (Join-Path $DbDir 'bin\mariadbd.exe'))) {
    $tmp = Join-Path $Downloads 'mariadb-extract'
    if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
    Expand-Archive $DbZip -DestinationPath $tmp -Force
    $inner = Get-ChildItem $tmp -Directory | Select-Object -First 1
    New-Item -ItemType Directory -Force -Path $DbDir | Out-Null
    robocopy $inner.FullName $DbDir /E /NFL /NDL /NJH /NJS /NP | Out-Null
    Remove-Item $tmp -Recurse -Force
}
$Maria = Join-Path $DbDir 'bin\mariadbd.exe'
$MariaClient = Join-Path $DbDir 'bin\mariadb.exe'
$MariaInit = Join-Path $DbDir 'bin\mariadb-install-db.exe'
if (-not (Test-Path $Maria)) { Fail 'MariaDB 解压失败' }

Say '解压 NSSM'
if (-not (Test-Path (Join-Path $NssmDir 'nssm.exe'))) {
    $tmp = Join-Path $Downloads 'nssm-extract'
    if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
    Expand-Archive $NssmZip -DestinationPath $tmp -Force
    $n = Get-ChildItem $tmp -Recurse -Filter nssm.exe | Where-Object { $_.FullName -match 'win64' } | Select-Object -First 1
    if (-not $n) { $n = Get-ChildItem $tmp -Recurse -Filter nssm.exe | Select-Object -First 1 }
    New-Item -ItemType Directory -Force -Path $NssmDir | Out-Null
    Copy-Item $n.FullName (Join-Path $NssmDir 'nssm.exe') -Force
    Remove-Item $tmp -Recurse -Force
}
$Nssm = Join-Path $NssmDir 'nssm.exe'

Say '初始化数据库'
if (-not (Test-Path $DbRootPassFile)) { Set-Content $DbRootPassFile (Secret 28) -NoNewline }
if (-not (Test-Path $DbPassFile)) { Set-Content $DbPassFile (Secret 28) -NoNewline }
$DbRootPass = (Get-Content $DbRootPassFile -Raw).Trim()
$DbPass = (Get-Content $DbPassFile -Raw).Trim()

if (-not (Test-Path (Join-Path $DbData 'mysql'))) {
    New-Item -ItemType Directory -Force -Path $DbData | Out-Null
    & $MariaInit "--datadir=$DbData" "--password=$DbRootPass" "--port=$DbPort"
    if ($LASTEXITCODE -ne 0) { Fail 'MariaDB 初始化失败' }
}

Say '注册 MariaDB 服务'
if (Get-Service -Name MariaDB408 -ErrorAction SilentlyContinue) {
    & cmd.exe /c "sc stop MariaDB408 >nul 2>&1" | Out-Null
    Start-Sleep -Seconds 2
    & cmd.exe /c "sc delete MariaDB408 >nul 2>&1" | Out-Null
    Start-Sleep -Seconds 2
}
Invoke-Nssm install MariaDB408 $Maria | Out-Null
Invoke-Nssm set MariaDB408 AppParameters "--defaults-file=$DbData\my.ini --port=$DbPort --bind-address=127.0.0.1" | Out-Null
Invoke-Nssm set MariaDB408 AppDirectory (Join-Path $DbDir 'bin') | Out-Null
Invoke-Nssm set MariaDB408 AppStdout (Join-Path $Logs 'mariadb.log') | Out-Null
Invoke-Nssm set MariaDB408 AppStderr (Join-Path $Logs 'mariadb.err') | Out-Null
Invoke-Nssm set MariaDB408 Start SERVICE_AUTO_START | Out-Null
Invoke-Nssm start MariaDB408 | Out-Null
if (-not (Get-Service -Name MariaDB408 -ErrorAction SilentlyContinue)) {
    Fail 'MariaDB 服务注册失败，请检查 C:\dsh408\logs\mariadb.err。'
}
$dbReady = $false
for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Milliseconds 500
    & $MariaClient "--user=root" "--password=$DbRootPass" "--port=$DbPort" "--host=127.0.0.1" -e "SELECT 1;" 2>$null | Out-Null
    if ($LASTEXITCODE -eq 0) { $dbReady = $true; break }
}
if (-not $dbReady) { Fail 'MariaDB 服务启动超时，请检查 C:\dsh408\logs\mariadb.err。' }

Say '创建数据库和应用账号'
$sql = "CREATE DATABASE IF NOT EXISTS $DbName CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci; " +
       "CREATE USER IF NOT EXISTS '$DbUser'@'127.0.0.1' IDENTIFIED BY '$DbPass'; " +
       "CREATE USER IF NOT EXISTS '$DbUser'@'localhost' IDENTIFIED BY '$DbPass'; " +
       "GRANT ALL PRIVILEGES ON $DbName.* TO '$DbUser'@'127.0.0.1'; " +
       "GRANT ALL PRIVILEGES ON $DbName.* TO '$DbUser'@'localhost'; FLUSH PRIVILEGES;"
& $MariaClient "--user=root" "--password=$DbRootPass" "--port=$DbPort" "--host=127.0.0.1" -e $sql
if ($LASTEXITCODE -ne 0) { Fail '创建数据库失败，请查看 C:\dsh408\logs\mariadb.err' }

Say '解压项目'
$projExtract = Join-Path $Downloads 'project'
if (Test-Path $projExtract) { Remove-Item $projExtract -Recurse -Force }
Expand-Archive $ProjectZip -DestinationPath $projExtract -Force
$proj = Get-ChildItem $projExtract -Directory | Select-Object -First 1
if (-not $proj) { Fail '项目解压失败' }
if (Test-Path $AppDir) { Remove-Item $AppDir -Recurse -Force }
New-Item -ItemType Directory -Force -Path $AppDir | Out-Null
$srcJar = Get-ChildItem $proj.FullName -Filter '*.jar' | Where-Object { $_.Name -like '408*' } | Select-Object -First 1
if (-not $srcJar) { Fail '项目里没有找到 408 补给站.jar' }
Copy-Item $srcJar.FullName (Join-Path $AppDir '408补给站.jar') -Force
Copy-Item (Join-Path $proj.FullName 'lib') (Join-Path $AppDir 'lib') -Recurse -Force
New-Item -ItemType Directory -Force -Path (Join-Path $AppDir 'data\bank') | Out-Null
Copy-Item (Join-Path $proj.FullName 'data\bank\*.json') (Join-Path $AppDir 'data\bank') -Force
New-Item -ItemType Directory -Force -Path (Join-Path $AppDir 'data\community\images') | Out-Null

if (-not (Test-Path $AdminTokenFile)) { Set-Content $AdminTokenFile (Secret 32) -NoNewline }
$AdminToken = (Get-Content $AdminTokenFile -Raw).Trim()
$envFile = Join-Path $AppDir 'run-server.bat'
$dbUrl = "jdbc:mysql://127.0.0.1:$DbPort/$DbName?useUnicode=true&characterEncoding=utf8&serverTimezone=Asia/Shanghai&useSSL=false&allowPublicKeyRetrieval=true"
$bat = @"
@echo off
cd /d "$AppDir"
set "DSH408_DB_URL=$dbUrl"
set "DSH408_DB_USER=$DbUser"
set "DSH408_DB_PASS=$DbPass"
set "DSH408_ADMIN_TOKEN=$AdminToken"
"$Java" -Xms128m -Xmx512m -Dfile.encoding=UTF-8 -jar "$AppDir\408补给站.jar" --host=0.0.0.0 --port=$SitePort
"@
Set-Content $envFile $bat -Encoding ASCII

Say '注册网站服务'
if (Get-Service -Name DSH408 -ErrorAction SilentlyContinue) {
    & cmd.exe /c "sc stop DSH408 >nul 2>&1" | Out-Null
    Start-Sleep -Seconds 2
    & cmd.exe /c "sc delete DSH408 >nul 2>&1" | Out-Null
    Start-Sleep -Seconds 2
}
Invoke-Nssm install DSH408 $env:ComSpec "/c `"$envFile`"" | Out-Null
Invoke-Nssm set DSH408 AppDirectory $AppDir | Out-Null
Invoke-Nssm set DSH408 AppStdout (Join-Path $Logs 'site.log') | Out-Null
Invoke-Nssm set DSH408 AppStderr (Join-Path $Logs 'site.err') | Out-Null
Invoke-Nssm set DSH408 Start SERVICE_AUTO_START | Out-Null
Invoke-Nssm set DSH408 DependOnService MariaDB408 | Out-Null
Invoke-Nssm start DSH408 | Out-Null
if (-not (Get-Service -Name DSH408 -ErrorAction SilentlyContinue)) {
    Fail '网站服务注册失败，请检查 C:\dsh408\logs\site.err。'
}
Start-Sleep -Seconds 5

Say '放行 Windows 防火墙端口'
if (-not (Get-NetFirewallRule -DisplayName '408 Site 4080' -ErrorAction SilentlyContinue)) {
    New-NetFirewallRule -DisplayName '408 Site 4080' -Direction Inbound -Protocol TCP -LocalPort $SitePort -Action Allow | Out-Null
}

$accessCode = ''
$healthy = $false
for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Milliseconds 700
    $f = Join-Path $AppDir 'data\access-code.txt'
    if (Test-Path $f) { $accessCode = (Get-Content $f -Raw).Trim() }
    try {
        $h = Invoke-RestMethod -Uri "http://127.0.0.1:$SitePort/api/health" -TimeoutSec 3
        if ($h.ok) { $healthy = $true; break }
    } catch { }
}
if (-not $healthy) {
    Write-Host '网站服务没有通过健康检查，请查看 C:\dsh408\logs\site.err 和 site.log。' -ForegroundColor Red
}

try {
    $publicIp = (Invoke-RestMethod -Uri 'https://api.ipify.org' -TimeoutSec 10).Trim()
} catch {
    $publicIp = '<这台服务器的公网IP>'
}
Write-Host ''
Write-Host '============================================================' -ForegroundColor Green
Write-Host '  408 补给站部署完成' -ForegroundColor Green
Write-Host '============================================================' -ForegroundColor Green
Write-Host "网址：http://$publicIp`:$SitePort" -ForegroundColor Yellow
Write-Host "访问码：$accessCode" -ForegroundColor Yellow
Write-Host "管理员令牌：$AdminToken（#/admin 使用）" -ForegroundColor Yellow
Write-Host "项目目录：$AppDir"
Write-Host "数据库密码：$DbPassFile"
Write-Host ''
Write-Host '还需要做一步：在阿里云控制台 → 安全组 → 入方向放行 TCP 4080。' -ForegroundColor Red
Write-Host '没有域名/HTTPS 时是 HTTP，正式公开前建议绑定域名并备案。' -ForegroundColor DarkYellow
