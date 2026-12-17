@echo off
setlocal
cd /d "%~dp0"
title 408 Study Supply

where java >nul 2>nul
if errorlevel 1 (
  echo.
  echo [ERROR] Java not found. Please install JRE 8 or newer.
  echo.
  pause
  exit /b 1
)

set "JAR="
for %%f in ("*.jar") do if not defined JAR set "JAR=%%~ff"
if not defined JAR (
  echo.
  echo First run: building the application, please wait...
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\package.ps1"
  if errorlevel 1 (
    echo.
    echo [ERROR] Build failed. See the messages above.
    pause
    exit /b 1
  )
  for %%f in ("*.jar") do if not defined JAR set "JAR=%%~ff"
)
if not defined JAR (
  echo [ERROR] No jar file found.
  pause
  exit /b 1
)

if exist "%~dp0scripts\start-db.ps1" (
  echo Starting local MariaDB...
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start-db.ps1"
  if errorlevel 1 (
    echo [WARN] MariaDB failed to start; community features will be unavailable.
  )
)

echo.
echo Starting 408 Study Supply...
echo URL: https://localhost:4443
echo Close this window to stop the server.
echo.
start "" /b cmd /c "timeout /t 2 >nul & start https://localhost:4443"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0https.ps1"
echo.
echo Server stopped.
pause
