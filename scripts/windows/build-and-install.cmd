@echo off
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0build-and-install.ps1" %*
if errorlevel 1 (
  echo.
  echo [Error] Build or install failed. Press any key to close...
  pause >nul
)
