# 408 补给站 · 一键编译 + 打包为可执行 jar
# 版权声明：本项目全部代码、文案、题目与视觉设计版权归 罗天祥 所有。
$ErrorActionPreference = 'Stop'

$Project = Split-Path $PSScriptRoot -Parent
& (Join-Path $PSScriptRoot 'build.ps1')
if ($LASTEXITCODE -ne 0) { throw '编译失败，停止打包' }

$Classes = Join-Path $Project 'build\classes'
$ToolsClasses = Join-Path $Project 'build\tools'
$Web = Join-Path $Project 'web'
$Jar = Join-Path $Project '408补给站.jar'
$MainClass = 'com.luotianxiang.kaoyan408.App'
$PyCharmJdk = 'D:\PYCHARM.pycharm\PyCharm 2026.1.2\jbr'

$java = $null
if ($env:JAVA_HOME -and (Test-Path (Join-Path $env:JAVA_HOME 'bin\java.exe'))) {
    $java = Join-Path $env:JAVA_HOME 'bin\java.exe'
} elseif (Test-Path (Join-Path $PyCharmJdk 'bin\java.exe')) {
    $java = Join-Path $PyCharmJdk 'bin\java.exe'
} elseif (Get-Command java -ErrorAction SilentlyContinue) {
    $java = (Get-Command java).Source
} else {
    throw '找不到 java 可执行文件'
}

if (Test-Path $Jar) { Remove-Item $Jar -Force }
Write-Host ''
Write-Host '正在打包可执行 jar（class + web 页面）...' -ForegroundColor Cyan
& $java -cp "$Classes;$ToolsClasses" JarPacker $Classes $Web $Jar $MainClass
if ($LASTEXITCODE -ne 0) { throw 'jar 打包失败' }

$size = [Math]::Round((Get-Item $Jar).Length / 1KB, 1)
Write-Host ''
Write-Host ("可执行 jar：" + $Jar + "（" + $size + " KB）") -ForegroundColor Green
Write-Host '启动方式：双击项目根目录的「启动408补给站.bat」' -ForegroundColor DarkGray
