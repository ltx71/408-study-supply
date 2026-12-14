# 本地音乐索引：把音频复制到 data/music/files，生成 index.json。
# 只用于本机个人播放；音频版权归各自权利人，不要提交到 GitHub 或公开分发。
param(
    [string]$Source = 'D:\视频存放架\音频存放区',
    [string]$Project = (Split-Path $PSScriptRoot -Parent)
)

$ErrorActionPreference = 'Stop'
$Target = Join-Path $Project 'data\music'
$FilesDir = Join-Path $Target 'files'
New-Item -ItemType Directory -Force -Path $FilesDir | Out-Null

$exts = @('.mp3', '.m4a', '.aac', '.ogg', '.wav', '.flac')
$files = Get-ChildItem $Source -File |
    Where-Object { $exts -contains $_.Extension.ToLowerInvariant() -and $_.Length -gt 300000 } |
    Sort-Object Name

$tracks = New-Object System.Collections.Generic.List[object]
$i = 0
foreach ($file in $files) {
    $i++
    $id = ('m{0:D3}' -f $i)
    $ext = $file.Extension.ToLowerInvariant()
    $dest = Join-Path $FilesDir ($id + $ext)
    if (-not (Test-Path $dest) -or (Get-Item $dest).Length -ne $file.Length) {
        Copy-Item $file.FullName $dest -Force
    }
    $name = [IO.Path]::GetFileNameWithoutExtension($file.Name)
    $parts = $name -split '\s+-\s+', 2
    $artist = if ($parts.Count -gt 1) { $parts[0].Trim() } else { '本地音乐' }
    $title = if ($parts.Count -gt 1) { $parts[1].Trim() } else { $name.Trim() }
    $mime = switch ($ext) {
        '.mp3' { 'audio/mpeg' }
        '.m4a' { 'audio/mp4' }
        '.aac' { 'audio/aac' }
        '.ogg' { 'audio/ogg' }
        '.wav' { 'audio/wav' }
        '.flac' { 'audio/flac' }
        default { 'application/octet-stream' }
    }
    $tracks.Add([pscustomobject]@{
        id = $id
        title = $title
        artist = $artist
        file = $id + $ext
        mime = $mime
        bytes = $file.Length
    })
}

$index = [pscustomobject]@{
    generatedAt = (Get-Date).ToString('yyyy-MM-dd HH:mm:ss')
    note = '本地个人音乐，版权归各权利人；仅本机播放，不提交 GitHub。'
    tracks = $tracks
}
$json = $index | ConvertTo-Json -Depth 6
[IO.File]::WriteAllText((Join-Path $Target 'index.json'), $json, (New-Object Text.UTF8Encoding($false)))
Write-Host "已收录 $($tracks.Count) 首本地音乐 -> $Target"
