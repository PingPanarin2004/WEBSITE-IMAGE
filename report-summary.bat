@echo off
setlocal
if not defined PHOTOSORT_PHP set "PHOTOSORT_PHP=C:\xampp\php\php.exe"
"%PHOTOSORT_PHP%" "%~dp0report.php" summary
set "result=%errorlevel%"
pause
exit /b %result%
