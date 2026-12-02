# 408 补给站 · 手机 / 局域网访问启动脚本
# 版权声明：本项目全部代码、文案、题目与视觉设计版权归 罗天祥 所有。
$ErrorActionPreference = 'Stop'

$Project = Split-Path $PSScriptRoot -Parent
$Jar = Get-ChildItem $Project -Filter '*.jar' -File | Sort-Object LastWriteTime -Descending | Select-Object -First 1
$Port = 4080

$java = (Get-Command java -ErrorAction SilentlyContinue).Source
if (-not $java) {
    Write-Host '[错误] 没有找到 Java，请先安装 JRE 8 或更高版本。' -ForegroundColor Red
    exit 1
}
if (-not $Jar) {
    Write-Host '没有找到 jar，正在自动打包...' -ForegroundColor Yellow
    & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'package.ps1')
    if ($LASTEXITCODE -ne 0) { exit 1 }
    $Jar = Get-ChildItem $Project -Filter '*.jar' -File | Sort-Object LastWriteTime -Descending | Select-Object -First 1
}

# 找默认路由所在网卡的 IPv4 地址。
$ip = $null
try {
    $route = Get-NetRoute -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue |
        Where-Object { $_.NextHop -and $_.NextHop -ne '0.0.0.0' } |
        Sort-Object RouteMetric |
        Select-Object -First 1
    if ($route) {
        $ip = (Get-NetIPAddress -InterfaceIndex $route.InterfaceIndex -AddressFamily IPv4 -ErrorAction SilentlyContinue |
            Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } |
            Select-Object -First 1).IPAddress
    }
} catch { }
if (-not $ip) {
    $ip = (Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
        Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } |
        Select-Object -First 1).IPAddress
}
if (-not $ip) { $ip = '本机局域网IP' }

Write-Host ''
Write-Host '==============================================================' -ForegroundColor Cyan
Write-Host '  408 补给站 · 手机访问模式' -ForegroundColor Cyan
Write-Host '==============================================================' -ForegroundColor Cyan
Write-Host ''
Write-Host ('  电脑本机：  http://127.0.0.1:' + $Port)
Write-Host ('  手机访问：  http://' + $ip + ':' + $Port) -ForegroundColor Green
Write-Host ''
Write-Host '  手机和电脑要连同一个 Wi-Fi（或手机热点）。' -ForegroundColor Yellow
Write-Host '  如果手机打不开，双击「开放手机访问端口.bat」，允许管理员权限后再试。'
Write-Host '  只建议在家庭 / 个人热点等可信局域网使用；关闭本窗口即停止服务。'
Write-Host '=============================================================='
Write-Host ''

# 可选：在电脑上同时打开本机页面，不影响手机访问。
try { Start-Process ('http://127.0.0.1:' + $Port) | Out-Null } catch { }

& $java '-Dfile.encoding=UTF-8' -jar $Jar.FullName '--host=0.0.0.0' "--port=$Port"
Write-Host ''
Write-Host '服务已停止。'
