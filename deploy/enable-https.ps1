# 答案群岛 v1.8.3 · 原 Windows 云服务器迁移，支持公网 IPv4 和域名。
[CmdletBinding()]
param(
    [Parameter(Mandatory)][Alias('Domain')][string]$Site,
    [switch]$CheckOnly
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'site-config.ps1')
$Site = $Site.Trim().TrimEnd('.').ToLowerInvariant()
$stage = New-IslesCaddyfile -Site $Site -Prepare
$final = New-IslesCaddyfile -Site $Site
$root = 'C:\dsh408'
$app = Join-Path $root 'app'
$jar = Join-Path $app 'app.jar'
$run = Join-Path $app 'run-server.bat'
$nssm = Join-Path $root 'nssm\nssm.exe'
$homeDir = Join-Path $root 'IslesHttps'
$backup = Join-Path $homeDir 'before'
$service = 'DSH408Https'
$config = Join-Path $homeDir 'Caddyfile'
$bin = Join-Path $homeDir 'caddy.exe'
$archive = Join-Path $PSScriptRoot 'caddy_2.11.9_windows_amd64.zip'
$sha = 'AD93112D335EE687100C4C9F11BCED16CA590377976B7FE7883882B9E797E472'
$release = Join-Path $PSScriptRoot '..\release\app.jar'
& (Join-Path $PSScriptRoot 'update-cloud.ps1') -CheckOnly -Jar $release
if (!(Test-Path $archive) -or (Get-FileHash $archive).Hash -ne $sha) {
    throw '请使用包含官方 Caddy 压缩包的完整云端升级包。'
}
$check = Join-Path ([IO.Path]::GetTempPath()) ('isles-' + [guid]::NewGuid().ToString('N'))
Expand-Archive -LiteralPath $archive -DestinationPath $check
foreach ($text in @($stage, $final)) {
    $candidate = Join-Path $check 'Caddyfile'
    Set-Content $candidate $text -Encoding ascii
    & (Join-Path $check 'caddy.exe') adapt --config $candidate --adapter caddyfile --validate | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Caddy 配置未通过校验。' }
}
if ($CheckOnly) { Write-Host "配置校验通过 $Site"; return }
if (!([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw '需要在目标云服务器上以管理员身份执行。'
}
foreach ($file in @($jar,$run,$nssm)) {
    if (!(Test-Path -LiteralPath $file -PathType Leaf)) { throw "没有找到原站文件 $file" }
}
if ((Get-Service DSH408).Status -ne 'Running') { throw 'DSH408 服务未运行。' }
if (Get-Service $service -ErrorAction SilentlyContinue) {
    if ((Test-Path $config) -and (Get-Content $config -Raw).Contains("https://$Site {")) {
        & (Join-Path $PSScriptRoot 'update-cloud.ps1') -Jar $release
        return
    }
    throw '已存在其他站点的 DSH408Https 服务，请检查配置。'
}
if (Test-Path $backup) { throw "上一次备份仍在 $backup，请检查后再部署。" }
if (Get-NetTCPConnection -LocalPort 80,443,4082 -State Listen -ErrorAction SilentlyContinue) {
    throw '80、443 或 4082 已被其他服务使用。原站未改动。'
}
$old = Invoke-RestMethod 'http://127.0.0.1:4080/api/health' -TimeoutSec 8
if (!$old.ok -or !$old.data.version) { throw '原站健康检查失败。' }
$latin = [Text.Encoding]::GetEncoding(28591)
$source = [IO.File]::ReadAllText($run,$latin)
if (!$source.Contains('--host=0.0.0.0 --port=4080') -or !$source.Contains('\app.jar"')) {
    throw '启动文件与标准部署不符。原站未改动。'
}
$changed = $source.Replace('--host=0.0.0.0 --port=4080','--host=127.0.0.1 --port=4082')
function Invoke-IslesService {
    & $nssm @args | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'NSSM 服务操作失败。' }
}
function Wait-IslesHttps([string]$version,[int]$seconds) {
    $limit = [DateTime]::UtcNow.AddSeconds($seconds)
    do {
        Start-Sleep 3
        try {
            # 连接本机的 Caddy，按公网地址验证证书和站点内容，避免公网 IP 回环依赖。
            $client = [Net.Sockets.TcpClient]::new('127.0.0.1',443)
            try {
                $client.ReceiveTimeout = 6000
                $client.SendTimeout = 6000
                $tls = [Net.Security.SslStream]::new($client.GetStream(),$false)
                $tls.AuthenticateAsClient($Site,$null,[Security.Authentication.SslProtocols]::Tls12,$false)
                $msg = [Text.Encoding]::ASCII.GetBytes("GET /api/health HTTP/1.1`r`nHost: $Site`r`nConnection: close`r`n`r`n")
                $tls.Write($msg,0,$msg.Length)
                $reader = [IO.StreamReader]::new($tls)
                $reply = $reader.ReadToEnd()
                if ($reply -match '^HTTP/1.1 200 ' -and $reply.Contains('"version":"' + $version + '"')) { return }
            } finally { $client.Dispose() }
        } catch { $failure = $_.Exception.Message }
    } while ([DateTime]::UtcNow -lt $limit)
    throw "HTTPS 未通过版本或证书检查。$failure 查看 $homeDir\caddy.err.log"
}
New-Item -ItemType Directory -Path $homeDir -Force | Out-Null
Copy-Item (Join-Path $check 'caddy.exe') $bin -Force
Set-Content $config $stage -Encoding ascii
$installed = $false
$switched = $false
$rules = @()
try {
    foreach ($port in 80,443) {
        $rule = "DSH408Https-$port"
        if (!(Get-NetFirewallRule -Name $rule -ErrorAction SilentlyContinue)) {
            New-NetFirewallRule -Name $rule -DisplayName $rule -Direction Inbound -Protocol TCP -LocalPort $port -Action Allow | Out-Null
            $rules += $rule
        }
    }
    Invoke-IslesService install $service $bin
    $installed = $true
    Invoke-IslesService set $service AppDirectory $homeDir
    Invoke-IslesService set $service AppParameters "run --config $config --adapter caddyfile"
    Invoke-IslesService set $service AppStdout (Join-Path $homeDir 'caddy.log')
    Invoke-IslesService set $service AppStderr (Join-Path $homeDir 'caddy.err.log')
    Invoke-IslesService set $service Start SERVICE_AUTO_START
    Start-Service $service
    Write-Host "正在验证 https://$Site/，旧站仍可用。"
    Wait-IslesHttps $old.data.version 150
    New-Item -ItemType Directory -Path $backup | Out-Null
    Copy-Item -LiteralPath $jar,$run -Destination $backup
    Stop-Service $service
    $switched = $true
    Stop-Service DSH408
    Copy-Item -LiteralPath $release -Destination $jar -Force
    [IO.File]::WriteAllText($run,$changed,$latin)
    Set-Content $config $final -Encoding ascii
    Start-Service DSH408
    Start-Service $service
    Wait-IslesHttps '2.1.0' 50
    Write-Host "v1.8.3 HTTPS 迁移完成 https://$Site/  备份位于 $backup"
} catch {
    $failureMessage = $_.Exception.Message
    if ($installed) { Stop-Service $service -ErrorAction SilentlyContinue }
    if ($switched) {
        Stop-Service DSH408 -ErrorAction SilentlyContinue
        Copy-Item (Join-Path $backup 'app.jar') $jar -Force
        Copy-Item (Join-Path $backup 'run-server.bat') $run -Force
        Start-Service DSH408
        Write-Warning '已恢复旧站应用和启动文件。'
    }
    if ($installed) { Invoke-IslesService remove $service confirm }
    foreach ($rule in $rules) { Remove-NetFirewallRule -Name $rule }
    throw $failureMessage
}
