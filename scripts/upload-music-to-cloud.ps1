# 把本机合法拥有的音乐上传到你的 SupplyVerse 云站（需先登录访问码）。
# 只上传音频，不抓取网络音乐；上传后云站「本地曲库」可见，手机也能播放。
param(
    [Parameter(Mandatory=$true)][string]$Server,
    [string]$Code = $env:DSH408_ACCESS_CODE,
    [string]$Nickname = '站长',
    [string]$Source = 'D:\视频存放架\音频存放区'
)

$ErrorActionPreference = 'Stop'
if (-not (Test-Path $Source)) { throw "找不到音乐目录：$Source" }
# Windows PowerShell 5.1 默认会用本地代码页编码字符串；这里显式发送 UTF-8，避免中文昵称变成问号。
$endpoint = [uri]$Server
if (!$endpoint.IsAbsoluteUri -or $endpoint.Scheme -ne 'https' -or $endpoint.UserInfo -or $endpoint.Query -or $endpoint.Fragment) {
    throw '请指定可信的 HTTPS 站点地址。'
}
if (!$Code) {
    $typed = Read-Host '请输入站点访问码' -AsSecureString
    $Code = [Net.NetworkCredential]::new('', $typed).Password
}
if (!$Code) { throw '未输入站点访问码。' }
function Connect-Server {
    $s = New-Object Microsoft.PowerShell.Commands.WebRequestSession
    $loginJson = @{ nickname = $Nickname; code = $Code } | ConvertTo-Json -Compress
    $loginBytes = [Text.Encoding]::UTF8.GetBytes($loginJson)
    $login = Invoke-RestMethod -MaximumRedirection 0 -Uri ($Server.TrimEnd('/') + '/api/auth/enter') -Method Post `
        -ContentType 'application/json; charset=utf-8' -Body $loginBytes -WebSession $s
    if (-not $login.ok) { throw '登录失败：请检查访问码或服务器地址。' }
    return $s
}
$session = Connect-Server
Write-Host "已登录 $Server，开始检查曲库..."

$existing = @()
try {
    $list = Invoke-RestMethod -MaximumRedirection 0 -Uri ($Server.TrimEnd('/') + '/api/music/list') -WebSession $session
    if ($list.ok -and $list.data.tracks) { $existing = @($list.data.tracks) }
} catch { }

$exts = @('.mp3', '.m4a', '.aac', '.ogg', '.wav', '.flac')
$files = Get-ChildItem $Source -File | Where-Object { $exts -contains $_.Extension.ToLowerInvariant() -and $_.Length -gt 300000 } | Sort-Object Name
$added = 0; $skipped = 0; $failed = 0

foreach ($file in $files) {
    $base = [IO.Path]::GetFileNameWithoutExtension($file.Name)
    $parts = $base -split '\s+-\s+', 2
    $artist = if ($parts.Count -gt 1) { $parts[0].Trim() } else { '本地音乐' }
    $title = if ($parts.Count -gt 1) { $parts[1].Trim() } else { $base.Trim() }
    if ($existing | Where-Object { $_.title -eq $title -and $_.artist -eq $artist }) {
        Write-Host "跳过（云端已有）：$($file.Name)"
        $skipped++
        continue
    }
    # 每首上传前刷新登录会话，避免一次上传很多首时中途过期。
    $session = Connect-Server
    try {
        $name = [uri]::EscapeDataString($file.Name)
        $url = $Server.TrimEnd('/') + '/api/music/upload?name=' + $name
        Write-Host "上传：$($file.Name) ($([math]::Round($file.Length / 1MB, 1))MB)..."
        $r = Invoke-RestMethod -MaximumRedirection 0 -Uri $url -Method Post -InFile $file.FullName -ContentType 'audio/mpeg' -WebSession $session -TimeoutSec 600
        if ($r.ok) {
            $added++
            $existing += $r.data
        } else {
            $failed++
            Write-Warning "失败：$($file.Name) - $($r.error)"
        }
    } catch {
        $failed++
        Write-Warning "失败：$($file.Name) - $($_.Exception.Message)"
    }
}

Write-Host ""
Write-Host "完成：新增 $added 首，跳过 $skipped 首，失败 $failed 首。"
Write-Host "手机/电脑打开 $($Server.TrimEnd('/')) 登录后，点右下角音乐 → 本地曲库。"
