@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0start-xampp.ps1"
if errorlevel 1 (
  pause
  exit /b 1
)
start "" "http://localhost/photosort/#/"
