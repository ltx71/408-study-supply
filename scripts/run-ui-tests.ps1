# 408 补给站 · 一键运行界面 E2E 测试与截图
# 版权声明：本项目全部代码、文案、题目与视觉设计版权归 罗天祥 所有。
$ErrorActionPreference = 'Stop'

$Project = Split-Path $PSScriptRoot -Parent
$Jar = Join-Path $Project '408补给站.jar'
$DemoHome = Join-Path $Project 'build\demo-home'
$DemoData = Join-Path $DemoHome 'data'
$DemoBank = Join-Path $DemoData 'bank'
$Log = Join-Path $Project 'build\demo-server.log'
$ErrLog = Join-Path $Project 'build\demo-server.err.log'
$Port = 4081
$Base = "http://127.0.0.1:$Port"

$Node = 'C:\Users\luo15\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe'
if (-not (Test-Path $Node)) {
    $cmd = Get-Command node -ErrorAction SilentlyContinue
    if ($cmd) { $Node = $cmd.Source } else { throw '找不到 Node.js（开发测试用）' }
}
$Edge = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
if (-not (Test-Path $Edge)) { throw '找不到 Microsoft Edge' }

if (-not (Test-Path $Jar)) {
    & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'package.ps1')
    if ($LASTEXITCODE -ne 0) { throw '打包失败' }
}

# 清掉旧演示环境，保证每次测试从干净档案开始。
$existing = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if ($existing) {
    Stop-Process -Id $existing.OwningProcess -Force -ErrorAction SilentlyContinue
    Start-Sleep -Milliseconds 600
}
if (Test-Path $DemoHome) { Remove-Item $DemoHome -Recurse -Force }
New-Item -ItemType Directory -Force -Path $DemoBank | Out-Null
Copy-Item (Join-Path $Project 'data\bank\*.json') $DemoBank -Force

Write-Host ''
Write-Host '==============================================================' -ForegroundColor Cyan
Write-Host '  408 补给站 · 启动演示测试环境' -ForegroundColor Cyan
Write-Host '==============================================================' -ForegroundColor Cyan

$java = (Get-Command java -ErrorAction SilentlyContinue).Source
if (-not $java) { throw '找不到 java' }
$p = Start-Process -FilePath $java -ArgumentList @(
    '-Dfile.encoding=UTF-8',
    '-Ddsh408.testMode=true',
    ('-Dapp.home=' + $DemoHome),
    '-jar', $Jar,
    ('--port=' + $Port)
) -WorkingDirectory $Project -RedirectStandardOutput $Log -RedirectStandardError $ErrLog -PassThru

$ready = $false
for ($i = 0; $i -lt 40; $i++) {
    Start-Sleep -Milliseconds 350
    try {
        $health = Invoke-WebRequest -Uri ($Base + '/api/health') -UseBasicParsing -TimeoutSec 2
        if ($health.StatusCode -eq 200) { $ready = $true; break }
    } catch { }
}
if (-not $ready) {
    if (Test-Path $ErrLog) { Get-Content $ErrLog -Encoding UTF8 | Select-Object -Last 20 }
    throw '演示服务启动失败'
}
Write-Host ('演示服务已启动：' + $Base) -ForegroundColor Green

$testExit = 1
$shotExit = 1
try {
    Write-Host ''
    Write-Host '---------------- 接口 + 界面 E2E 测试 ----------------' -ForegroundColor Yellow
    $env:BASE_URL = $Base
    $env:DSH408_ACCESS_CODE = 'TEST408'
    & $Node (Join-Path $PSScriptRoot 'ui-test.js')
    $testExit = $LASTEXITCODE

    Write-Host ''
    Write-Host '---------------- 自动截图 ----------------' -ForegroundColor Yellow
    & $Node (Join-Path $PSScriptRoot 'screenshot.js')
    $shotExit = $LASTEXITCODE
} finally {
    $server = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
    if ($server) { Stop-Process -Id $server.OwningProcess -Force -ErrorAction SilentlyContinue }
    Remove-Item Env:\BASE_URL -ErrorAction SilentlyContinue
    Remove-Item Env:\DSH408_ACCESS_CODE -ErrorAction SilentlyContinue
}

Write-Host ''
if ($testExit -eq 0 -and $shotExit -eq 0) {
    Write-Host '全部完成：E2E 测试通过，截图已输出到 docs\screenshots。' -ForegroundColor Green
} else {
    Write-Host ('有步骤未通过：E2E=' + $testExit + '，截图=' + $shotExit) -ForegroundColor Red
    exit 1
}
