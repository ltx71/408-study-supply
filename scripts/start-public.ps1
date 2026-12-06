# 408 补给站 · 公网访问（临时隧道 / Cloudflare 稳定隧道）
# 版权声明：本项目全部代码、文案、题目与视觉设计版权归 罗天祥 所有。
#
# 用法：
#   powershell -File scripts\start-public.ps1              # localhost.run 免费临时隧道
#   powershell -File scripts\start-public.ps1 -Cloudflare  # 使用 tools\cloudflared\cloudflared.exe
param(
    [switch]$Cloudflare
)
$ErrorActionPreference = 'Stop'
try { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 } catch { }

$Project = Split-Path $PSScriptRoot -Parent
$Port = 4080
$Jar = Get-ChildItem $Project -Filter '*.jar' -File | Sort-Object LastWriteTime -Descending | Select-Object -First 1
$Java = (Get-Command java -ErrorAction SilentlyContinue).Source
$Ssh = (Get-Command ssh -ErrorAction SilentlyContinue).Source
$Cloudflared = Join-Path $Project 'tools\cloudflared\cloudflared.exe'
if (-not (Test-Path $Cloudflared)) {
    # 兼容旧版把 exe 直接放在 tools\ 下的情况。
    $legacyCloudflared = Join-Path $Project 'tools\cloudflared.exe'
    if (Test-Path $legacyCloudflared) { $Cloudflared = $legacyCloudflared }
}

function Write-Banner($text, $color) {
    Write-Host ''
    Write-Host '==============================================================' -ForegroundColor $color
    Write-Host ('  ' + $text) -ForegroundColor $color
    Write-Host '==============================================================' -ForegroundColor $color
}

if (-not $Java) {
    Write-Host '[错误] 没有找到 Java，请先安装 JRE 8 或更高版本。' -ForegroundColor Red
    Read-Host '按回车退出'
    exit 1
}
if ($Cloudflare) {
    if (-not (Test-Path $Cloudflared)) {
        Write-Host '[错误] 没有找到 tools\cloudflared\cloudflared.exe。' -ForegroundColor Red
        Write-Host '请从 Cloudflare 官方下载后放到 tools\cloudflared\cloudflared.exe：' -ForegroundColor Yellow
        Write-Host 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe' -ForegroundColor Yellow
        Read-Host '按回车退出'
        exit 1
    }
} elseif (-not $Ssh) {
    Write-Host '[错误] 没有找到 OpenSSH 客户端。' -ForegroundColor Red
    Write-Host '请在 Windows 设置 → 应用 → 可选功能 中安装“OpenSSH 客户端”。' -ForegroundColor Yellow
    Read-Host '按回车退出'
    exit 1
}
if (-not $Jar) {
    Write-Host '没有找到 jar，正在自动打包...' -ForegroundColor Yellow
    & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'package.ps1')
    if ($LASTEXITCODE -ne 0) { Read-Host '按回车退出'; exit 1 }
    $Jar = Get-ChildItem $Project -Filter '*.jar' -File | Sort-Object LastWriteTime -Descending | Select-Object -First 1
}

function Test-App {
    try {
        $r = Invoke-WebRequest -Uri ('http://127.0.0.1:' + $Port + '/api/health') -UseBasicParsing -TimeoutSec 2
        return $r.StatusCode -eq 200
    } catch { return $false }
}

$startedApp = $false
if (-not (Test-App)) {
    Write-Host '正在启动本机 408 服务...' -ForegroundColor Cyan
    Start-Process -FilePath $Java -ArgumentList @(
        '-Dfile.encoding=UTF-8',
        '-jar', $Jar.FullName,
        ('--port=' + $Port)
    ) -WorkingDirectory $Project -RedirectStandardOutput (Join-Path $env:TEMP '408-public-server.log') -RedirectStandardError (Join-Path $env:TEMP '408-public-server.err') | Out-Null
    $startedApp = $true
    $ready = $false
    for ($i = 0; $i -lt 40; $i++) {
        Start-Sleep -Milliseconds 400
        if (Test-App) { $ready = $true; break }
    }
    if (-not $ready) {
        Write-Host '[错误] 本机 408 服务启动失败。请先双击“启动408补给站.bat”检查。' -ForegroundColor Red
        if ($startedApp) {
            $listener = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
            if ($listener) { Stop-Process -Id $listener.OwningProcess -Force -ErrorAction SilentlyContinue }
        }
        Read-Host '按回车退出'
        exit 1
    }
}

function Show-Share-Hint($url) {
    Write-Banner '公网地址已就绪' Green
    Write-Host ('  ' + $url) -ForegroundColor Yellow
    Write-Host ''
    Write-Host '  把这个 https 地址发给同学/老师，对方任意网络都能打开。' -ForegroundColor Gray
    Write-Host '  对方第一次进入需要填：自己的昵称 + 启动窗口里的空间访问码。' -ForegroundColor Gray
    Write-Host '  演示结束请按 Ctrl+C 或直接关闭本窗口，公网入口会立即失效。' -ForegroundColor Gray
    Write-Host ''
    Write-Host '  正在从公网侧自检这个地址（最多 20 秒）...' -ForegroundColor DarkGray
    try {
        $probe = $url.TrimEnd('/') + '/api/health'
        $resp = Invoke-WebRequest -Uri $probe -UseBasicParsing -TimeoutSec 20
        if ($resp.StatusCode -eq 200) {
            Write-Host '  自检通过：这个地址现在可以从公网访问。' -ForegroundColor Green
        } else {
            Write-Host ('  自检返回 HTTP ' + $resp.StatusCode + '，如果别人打不开，换 Cloudflare 或云服务器。') -ForegroundColor Yellow
        }
    } catch {
        Write-Host '  自检未通过：隧道可能刚建立/被限速，或当前网络拦截了出站 HTTPS。' -ForegroundColor Yellow
        Write-Host '  如果别人打不开，优先改用“公网访问\公网稳定访问.bat”或云服务器。' -ForegroundColor Yellow
    }
    Write-Host ''
}

try {
    if ($Cloudflare) {
        Write-Banner '408 补给站 · Cloudflare 稳定隧道' Cyan
        Write-Host '  本机服务：http://127.0.0.1:4080' -ForegroundColor Green
        Write-Host '  正在建立 Cloudflare 隧道（首次可能需要 10-30 秒）...' -ForegroundColor Yellow
        Write-Host '  窗口里出现 https://xxxx.trycloudflare.com 后，把它发给别人。' -ForegroundColor Yellow
        Write-Host ''
        & $Cloudflared tunnel --url ('http://127.0.0.1:' + $Port) --no-autoupdate
        $cloudflaredExit = $LASTEXITCODE
        if ($cloudflaredExit -ne 0) {
            Write-Host ''
            Write-Host '[提示] Cloudflare 临时隧道创建失败。' -ForegroundColor Yellow
            Write-Host '  如果日志里出现 429 / Tunnelstore request failed，是 Cloudflare 对免费' -ForegroundColor Gray
            Write-Host '  临时隧道做了限流：等 1-2 分钟再试，或换网络；长期使用请用命名隧道/云服务器。' -ForegroundColor Gray
            Read-Host '按回车退出'
        }
        return
    }

    $providers = @(
        @{ Name = 'localhost.run（22 端口）'; Args = @('-p', '22') },
        @{ Name = 'localhost.run（443 端口）'; Args = @('-p', '443') },
        @{ Name = 'pinggy.io（443 端口）'; Args = @('-p', '443') }
    )
    $extra = @(
        '-T',
        '-o', 'StrictHostKeyChecking=no',
        '-o', 'UserKnownHostsFile=NUL',
        '-o', 'ServerAliveInterval=30',
        '-o', 'ServerAliveCountMax=3',
        '-o', 'ExitOnForwardFailure=yes',
        '-o', 'ConnectTimeout=15'
    )

    $connected = $false
    for ($round = 1; $round -le 3 -and -not $connected; $round++) {
        if ($round -gt 1) {
            Write-Host ''
            Write-Host ('隧道断开，正在重连（第 ' + $round + '/3 次）...') -ForegroundColor Yellow
            Start-Sleep -Seconds 3
        }
        foreach ($provider in $providers) {
            $target = 'nokey@localhost.run'
            $forward = '80:127.0.0.1:' + $Port
            if ($provider.Name.StartsWith('pinggy')) {
                $target = 'a.pinggy.io'
                $forward = '0:127.0.0.1:' + $Port
            }
            Write-Banner ('408 补给站 · 公网临时访问 · ' + $provider.Name) Cyan
            Write-Host '  本机服务：http://127.0.0.1:4080' -ForegroundColor Green
            Write-Host '  正在建立公网隧道，请稍等 10-20 秒...' -ForegroundColor Yellow
            Write-Host '  免费隧道会限速，页面第一次打开可能慢 2-5 秒。' -ForegroundColor DarkYellow
            Write-Host ''
            $script:foundUrl = $null
            $ErrorActionPreference = 'Continue'
            & $Ssh @extra @($provider.Args) @('-R', $forward) $target 2>&1 | ForEach-Object {
                if ($_ -is [System.Management.Automation.ErrorRecord]) {
                    $line = $_.Exception.Message
                    if (-not $line) { $line = $_.ToString() }
                } else {
                    $line = [string]$_
                }
                Write-Host $line
                if (-not $script:foundUrl -and $line -match 'https://[A-Za-z0-9][A-Za-z0-9.-]*\.(?:lhr\.life|trycloudflare\.com|pinggy\.io|pinggy\.link|serveo\.net)') {
                    $script:foundUrl = $Matches[0]
                    Show-Share-Hint $script:foundUrl
                }
            }
            $ErrorActionPreference = 'Stop'
            if ($script:foundUrl) {
                $connected = $true
                break
            }
            Write-Host ('  ' + $provider.Name + ' 没有返回可用地址，尝试下一个方案...') -ForegroundColor DarkYellow
        }
    }

    if (-not $connected) {
        Write-Banner '公网隧道建立失败' Red
        Write-Host '  常见原因：' -ForegroundColor Yellow
        Write-Host '  1. 学校/公司网络封了 SSH 22 或 443 端口；' -ForegroundColor Gray
        Write-Host '  2. 免费隧道服务当前不可用，或本机防火墙拦截了 ssh.exe；' -ForegroundColor Gray
        Write-Host '  3. 电脑没有联网。' -ForegroundColor Gray
        Write-Host ''
        Write-Host '  更稳的办法：把 cloudflared.exe 放到 tools\cloudflared\cloudflared.exe，' -ForegroundColor Yellow
        Write-Host '  然后双击“公网访问\公网稳定访问.bat”，或使用手机热点让电脑联网后重试。' -ForegroundColor Yellow
        Read-Host '按回车退出'
    }
} finally {
    if ($startedApp) {
        $listener = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
        if ($listener) {
            Stop-Process -Id $listener.OwningProcess -Force -ErrorAction SilentlyContinue
        }
        Write-Host ''
        Write-Host '公网隧道已关闭，本机 408 服务也已停止。' -ForegroundColor DarkGray
    } else {
        Write-Host ''
        Write-Host '公网隧道已关闭；本机 408 服务仍在运行。' -ForegroundColor DarkGray
    }
}
