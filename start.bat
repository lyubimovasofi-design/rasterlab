@echo off
rem Start RasterLab (double-click). Add -Public for a public Cloudflare link.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start.ps1" %*
pause
