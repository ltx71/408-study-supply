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
    Start-Process -FilePath (Join-Path $proj '开放手机访问端口.bat') -WorkingDirectory $proj -Verb RunAs
} catch {
    Write-Host ('执行失败：' + $_.Exception.Message) -ForegroundColor Red
    Read-Host '按回车退出'
} finally {
    Stop-Transcript -ErrorAction SilentlyContinue | Out-Null
}