@echo off
chcp 65001 >nul
setlocal
set "PROJ=%~dp0.."
cd /d "%PROJ%"
title 408 Study Supply - Cloudflare Public Access

where java >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Java not found. Please install JRE 8 or newer.
  pause
  exit /b 1
)

powershell -NoProfile -ExecutionPolicy Bypass -File "%PROJ%\scripts\start-public.ps1" -Cloudflare
pause
