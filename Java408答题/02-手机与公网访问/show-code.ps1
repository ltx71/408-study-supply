# 408 补给站 · 分类启动脚本（跳板，代码与数据都在项目根目录）
# 版权声明：本产品全部版权归 罗天祥 所有。
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$proj = Split-Path -Parent (Split-Path -Parent $here)
if (-not (Test-Path -LiteralPath (Join-Path $proj '408补给站.jar'))) {
    $proj = 'D:\java\java作业408答题'
}
if (-not (Test-Path -LiteralPath $proj)) {
    Write-Host '找不到项目目录：' -NoNewline
    Write-Host $proj -ForegroundColor Red
    Read-Host '按回车退出'
    exit 1
}
Start-Transcript -Path (Join-Path $here 'last-run.log') -Force -ErrorAction SilentlyContinue | Out-Null
try {
    $file = Join-Path $proj 'data\access-code.txt'
    Write-Host ''
    if (Test-Path -LiteralPath $file) {
        Write-Host '本机空间访问码：' -ForegroundColor Cyan
        Write-Host ((Get-Content -LiteralPath $file -Raw).Trim()) -ForegroundColor Green -NoNewline
        Write-Host ''
        Write-Host ''
        Write-Host '分享给同学：打开网页 → 填自己的昵称 + 这个访问码。' -ForegroundColor Yellow
        Write-Host '每个昵称的进度分别保存在 data\users\ 下，互不覆盖。'
    } else {
        Write-Host '还没有生成访问码。先双击「启动408补给站.bat」跑一次服务，再回来查看。' -ForegroundColor Yellow
    }
    Read-Host '按回车关闭'
} catch {
    Write-Host ('执行失败：' + $_.Exception.Message) -ForegroundColor Red
    Read-Host '按回车退出'
} finally {
    Stop-Transcript -ErrorAction SilentlyContinue | Out-Null
}