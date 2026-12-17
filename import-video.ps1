$ErrorActionPreference='Stop'
$ids='plants-vs-zombies','minecraft','wzry','lol','genshin','wuthering','delta'
$names='草坪夜班','红石方块局','峡谷开黑局','召唤师战术板','提瓦特漫游局','声骸收集局','撤离倒计时'
for($i=0;$i -lt 7;$i++){Write-Host ($i+1) $names[$i]}
$n=[int](Read-Host '选择岛屿编号 1-7')
if($n -lt 1 -or $n -gt 7){throw '无效编号'}
$url=[uri](Read-Host '输入有权下载及分享的 HTTPS MP4 直链')
if(!$url.IsAbsoluteUri -or $url.Scheme -ne 'https'){throw '需要 HTTPS 直链'}
$dir=New-Item -ItemType Directory -Path "$PSScriptRoot\data\videos" -Force
$file=Join-Path $dir.FullName ($ids[$n-1]+'.mp4')
if((Test-Path $file) -and (Read-Host '覆盖现有课程？输入 YES') -cne 'YES'){exit}
$tmp=Join-Path $dir.FullName ([guid]::NewGuid().ToString()+'.part')
try{
 curl.exe --proto '=https' -fL --max-filesize 524288000 --output $tmp -- $url.AbsoluteUri
 if($LASTEXITCODE){throw '下载未完成'}
 $f=[IO.File]::OpenRead($tmp)
 try{$b=New-Object byte[] 12
 if($f.Read($b,0,12) -ne 12 -or [Text.Encoding]::ASCII.GetString($b,4,4) -ne 'ftyp' -or $f.Length -gt 524288000){throw '需要 500 MB 内的 MP4'}}finally{$f.Dispose()}
 Move-Item -LiteralPath $tmp -Destination $file -Force
 Write-Host '已发布到本机服务器' $file
}finally{if(Test-Path $tmp){Remove-Item -LiteralPath $tmp}}
