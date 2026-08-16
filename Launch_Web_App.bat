@echo off
setlocal

where npm.cmd >nul 2>&1
if errorlevel 1 (
    echo Node.js and npm are required to run the frontend.
    exit /b 1
)

if not exist "%~dp0frontend\package.json" (
    echo Frontend project not found beside this launcher.
    exit /b 1
)

echo Start the Spring Boot backend separately on http://localhost:8080.
cd /d "%~dp0frontend"
call npm.cmd run dev -- --open
exit /b %errorlevel%
