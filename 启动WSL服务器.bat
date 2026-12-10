@echo off
chcp 65001 >nul
title 408 Study Supply - WSL
echo Starting MariaDB + 408 server in WSL (Ubuntu-24.04)...
wsl.exe -d Ubuntu-24.04 -u root -- bash /opt/dsh408/scripts/start-wsl.sh
if errorlevel 1 (
  echo.
  echo [ERROR] WSL start failed. Check that Ubuntu-24.04 exists.
  pause
  exit /b 1
)
start "" http://localhost:4080
echo.
echo Site: http://localhost:4080
echo The server runs in the background; see docs/wsl-local.md to stop it.
pause
