# 408 补给站 · 编译脚本
# 版权声明：本项目全部代码、文案、题目与视觉设计版权归 罗天祥 所有。
$ErrorActionPreference = 'Stop'

$Project = Split-Path $PSScriptRoot -Parent
$Src = Join-Path $Project 'src'
$Classes = Join-Path $Project 'build\classes'
$ToolsClasses = Join-Path $Project 'build\tools'
$EcjJar = Join-Path $Project 'tools\ecj.jar'
$Lib = Join-Path $Project 'lib'
$PyCharmJdk = 'D:\PYCHARM.pycharm\PyCharm 2026.1.2\jbr'

Write-Host '==============================================================' -ForegroundColor Cyan
Write-Host '  408 补给站 · 编译（Java 8 字节码）' -ForegroundColor Cyan
Write-Host '==============================================================' -ForegroundColor Cyan

$javac = $null
$java = $null
$useEcj = $false

if ($env:JAVA_HOME -and (Test-Path (Join-Path $env:JAVA_HOME 'bin\javac.exe'))) {
    $javac = Join-Path $env:JAVA_HOME 'bin\javac.exe'
    $java = Join-Path $env:JAVA_HOME 'bin\java.exe'
} elseif (Test-Path (Join-Path $PyCharmJdk 'bin\javac.exe')) {
    $javac = Join-Path (Join-Path $PyCharmJdk 'bin') 'javac.exe'
    $java = Join-Path (Join-Path $PyCharmJdk 'bin') 'java.exe'
} elseif (Get-Command javac -ErrorAction SilentlyContinue) {
    $javac = (Get-Command javac).Source
    $java = (Get-Command java -ErrorAction SilentlyContinue).Source
} elseif ((Get-Command java -ErrorAction SilentlyContinue) -and (Test-Path $EcjJar)) {
    $useEcj = $true
    $java = (Get-Command java).Source
} else {
    throw '没有找到 Java 编译器；请安装 JDK，或保留 tools\ecj.jar 并使用 JRE 8 运行。'
}

Write-Host ("编译器：" + $(if ($useEcj) { 'ECJ（备用）' } else { $javac }))
New-Item -ItemType Directory -Force -Path $Classes, $ToolsClasses | Out-Null
Get-ChildItem $Classes -Recurse -ErrorAction SilentlyContinue | Remove-Item -Recurse -Force
Get-ChildItem $ToolsClasses -Recurse -ErrorAction SilentlyContinue | Remove-Item -Recurse -Force

$files = Get-ChildItem $Src -Recurse -Filter *.java | Select-Object -ExpandProperty FullName
Write-Host ("源文件：" + $files.Count + " 个")
if ($useEcj) {
    & $java -jar $EcjJar -source 1.8 -target 1.8 -encoding UTF-8 -classpath "$Lib\*" -d $Classes $files
} else {
    & $javac -Xlint:-options --release 8 -encoding UTF-8 -classpath "$Lib\*" -d $Classes $files
}
if ($LASTEXITCODE -ne 0) { throw 'Java 源码编译失败' }

$packer = Join-Path $Project 'tools\JarPacker.java'
if ($useEcj) {
    & $java -jar $EcjJar -source 1.8 -target 1.8 -encoding UTF-8 -d $ToolsClasses $packer
} else {
    & $javac -Xlint:-options --release 8 -encoding UTF-8 -d $ToolsClasses $packer
}
if ($LASTEXITCODE -ne 0) { throw '打包器编译失败' }

$classCount = (Get-ChildItem $Classes -Recurse -Filter *.class).Count
Write-Host ("编译成功：生成 " + $classCount + " 个 class 文件") -ForegroundColor Green
