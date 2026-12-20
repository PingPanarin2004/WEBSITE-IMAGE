@echo off
cd /d "%~dp0"
py -3 --version >nul 2>&1
if not errorlevel 1 (
  py -3 server.py --open
) else if exist "%ProgramFiles%\WindowsApps\OpenAI.CodexPrimaryRuntime.v26-1218-836-0_26.1218.836.0_x64__3k8sg7r9htsxt\dependencies\python\python.exe" (
  "%ProgramFiles%\WindowsApps\OpenAI.CodexPrimaryRuntime.v26-1218-836-0_26.1218.836.0_x64__3k8sg7r9htsxt\dependencies\python\python.exe" server.py --open
) else (
  python server.py --open
)
if errorlevel 1 pause
