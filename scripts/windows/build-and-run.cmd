@echo off
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0build-and-run.ps1" %*
if errorlevel 1 (
  echo.
  echo [Error] Build or launch failed. Press any key to close...
  pause >nul
)
