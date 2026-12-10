# 408 补给站 · 停止本机 MariaDB
$Port = 3307
$listeners = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if (-not $listeners) {
    Write-Host 'MariaDB 没有在运行。' -ForegroundColor DarkGray
    exit 0
}
foreach ($l in $listeners) {
    try {
        Stop-Process -Id $l.OwningProcess -Force -ErrorAction Stop
        Write-Host "已停止 MariaDB（PID $($l.OwningProcess)）" -ForegroundColor Green
    } catch {
        Write-Host "停止失败：$($_.Exception.Message)" -ForegroundColor Red
    }
}
