# 408 补给站 · 让同一 Wi-Fi 的手机访问 WSL2 里的网站
# 需要“以管理员身份运行”。
$ErrorActionPreference = 'Stop'

$wslIp = (wsl.exe -d Ubuntu-24.04 -u root -- hostname -I).Trim().Split(' ')[0]
if (-not $wslIp) { throw '无法读取 WSL2 IP，请先启动 Ubuntu-24.04。' }

$lanIp = (Get-NetIPAddress -AddressFamily IPv4 |
    Where-Object {
        $_.IPAddress -notlike '127.*' -and
        $_.IPAddress -notlike '169.254*' -and
        $_.IPAddress -notlike '172.*' -and
        $_.InterfaceAlias -notmatch 'WSL|Loopback'
    } |
    Select-Object -First 1 -ExpandProperty IPAddress)
if (-not $lanIp) { throw '没有找到局域网 IPv4 地址。' }

Write-Host "WSL IP: $wslIp"
Write-Host "Windows LAN IP: $lanIp"

netsh interface portproxy delete v4tov4 listenport=4080 listenaddress=0.0.0.0 2>$null | Out-Null
netsh interface portproxy add v4tov4 listenport=4080 listenaddress=0.0.0.0 connectport=4080 connectaddress=$wslIp | Out-Null

if (-not (Get-NetFirewallRule -DisplayName '408 WSL LAN' -ErrorAction SilentlyContinue)) {
    New-NetFirewallRule -DisplayName '408 WSL LAN' -Direction Inbound -Protocol TCP -LocalPort 4080 -Action Allow | Out-Null
}

Write-Host ''
Write-Host '手机（同一 Wi-Fi）访问：' -ForegroundColor Green
Write-Host "http://$lanIp`:4080" -ForegroundColor Green
Write-Host ''
Write-Host '如果 Windows 有多个网卡，请把上面 IP 换成当前 Wi-Fi 的 IPv4。'
Write-Host 'WSL 重启后 IP 可能变化，重新运行本脚本即可。'
