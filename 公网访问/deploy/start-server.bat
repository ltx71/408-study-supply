@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0..\.."
title 408 Study Supply - Public Server

where java >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Java not found. Please install JRE 8 or newer.
  pause
  exit /b 1
)

set "JAR="
for %%f in ("*.jar") do if not defined JAR set "JAR=%%~ff"
if not defined JAR (
  echo [ERROR] No jar file found in the project folder.
  pause
  exit /b 1
)

echo.
echo Starting 408 Study Supply on all network interfaces...
echo Local:  http://127.0.0.1:4080
echo Public: http://YOUR-SERVER-IP:4080
echo Open TCP 4080 in Windows Firewall / cloud security group.
echo Close this window to stop the server.
echo.

java -Dfile.encoding=UTF-8 -jar "%JAR%" --host=0.0.0.0 --port=4080
echo.
echo Server stopped.
pause
