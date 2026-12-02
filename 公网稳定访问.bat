@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title 408 Study Supply - Cloudflare Public Access

where java >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Java not found. Please install JRE 8 or newer.
  pause
  exit /b 1
)

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start-public.ps1" -Cloudflare
pause
