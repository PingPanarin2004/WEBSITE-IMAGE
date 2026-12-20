@echo off
setlocal
if not defined PHOTOSORT_PHP set "PHOTOSORT_PHP=C:\xampp\php\php.exe"
if not exist "%PHOTOSORT_PHP%" (
  echo Set PHOTOSORT_PHP to your XAMPP php.exe path.
  pause
  exit /b 1
)
"%PHOTOSORT_PHP%" "%~dp0test_lab.php"
set "result=%errorlevel%"
pause
exit /b %result%
