# 适用于原 Windows 部署。只更新应用文件，要求启动命令已经限制到本机。
[CmdletBinding()]
param(
    [string]$Jar = (Join-Path $PSScriptRoot '..\release\app.jar'),
    [switch]$CheckOnly
)
$ErrorActionPreference = 'Stop'
$App = 'C:\dsh408\app'
$Version = '2.3.2'
$Expected = '05FE0BAAC435FD7C48615666C4E884D2502E22C789D8540883E2762DE96F6C10'
if (!(Test-Path -LiteralPath $Jar -PathType Leaf) -or (Get-FileHash -LiteralPath $Jar).Hash -ne $Expected) {
    throw '请使用同一发行包里的 release\app.jar，校验未通过。'
}
if ($CheckOnly) { Write-Output "app.jar $Version SHA256 OK"; return }
$runningJar = Join-Path $App 'app.jar'
$launcher = Join-Path $App 'run-server.bat'
if (!(Test-Path $runningJar) -or !(Test-Path $launcher) -or
    !([IO.File]::ReadAllText($launcher).Contains('--host=127.0.0.1 --port=4082'))) {
    throw '请先运行 enable-https.ps1 完成 HTTPS 迁移。'
}
if ((Get-Service DSH408).Status -ne 'Running') { throw 'DSH408 当前未运行。' }
if ((Get-FileHash $runningJar).Hash -eq $Expected) {
    $health = Invoke-RestMethod 'http://127.0.0.1:4082/api/health' -TimeoutSec 5
    if ($health.data.version -ne $Version) { throw '请检查正在运行的进程和版本。' }
    Write-Host '服务器已经是当前构建。'
    return
}
$backup = Join-Path $App ('app.jar.' + (Get-Date -Format 'yyyyMMddHHmmss') + '.bak')
Copy-Item -LiteralPath $runningJar -Destination $backup -ErrorAction Stop
Stop-Service DSH408
try {
    Copy-Item -LiteralPath $Jar -Destination $runningJar -Force
    Start-Service DSH408
    foreach ($i in 1..30) {
        Start-Sleep 1
        try { $health = Invoke-RestMethod 'http://127.0.0.1:4082/api/health' -TimeoutSec 3 } catch { continue }
        if ($health.ok -and $health.data.version -eq $Version) {
            Write-Host "应用更新成功，原文件位于 $backup"
            return
        }
    }
    throw '新版未通过健康检查。'
} catch {
    Stop-Service DSH408 -ErrorAction SilentlyContinue
    Copy-Item -LiteralPath $backup -Destination $runningJar -Force
    Start-Service DSH408
    throw
}
