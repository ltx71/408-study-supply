@echo off
setlocal
title 408 Study Supply - Open Firewall Port

net session >nul 2>&1
if not "%errorlevel%"=="0" (
  echo Requesting administrator permission...
  powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b
)

echo.
echo Opening TCP port 4080 for the 408 Study Supply...
netsh advfirewall firewall delete rule name="408 Supply Station 4080" >nul 2>&1
netsh advfirewall firewall add rule name="408 Supply Station 4080" dir=in action=allow protocol=TCP localport=4080 profile=any
echo.
echo Done. Now run the mobile access batch again and open the LAN URL on your phone.
echo Only use this on a trusted home / personal hotspot network.
echo.
pause
