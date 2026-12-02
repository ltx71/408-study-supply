@echo off
setlocal
cd /d "%~dp0"
title 408 Study Supply - Rebuild
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\package.ps1"
pause
