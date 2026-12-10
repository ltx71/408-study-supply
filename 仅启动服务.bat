@echo off
setlocal
cd /d "%~dp0"
title 408 Study Supply - Server

where java >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Java not found. Please install JRE 8 or newer.
  pause
  exit /b 1
)

set "JAR="
for %%f in ("*.jar") do if not defined JAR set "JAR=%%~ff"
if not defined JAR (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\package.ps1"
  if errorlevel 1 ( pause & exit /b 1 )
  for %%f in ("*.jar") do if not defined JAR set "JAR=%%~ff"
)

if exist "%~dp0scripts\start-db.ps1" (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start-db.ps1"
)

echo URL: http://127.0.0.1:4080
echo Close this window to stop the server.
java -Dfile.encoding=UTF-8 -jar "%JAR%"
pause
