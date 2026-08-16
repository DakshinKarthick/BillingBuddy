@echo off
setlocal

set "ROOT=%~dp0.."
set "SOURCE=%ROOT%\target\BillingBuddy-0.0.1-SNAPSHOT.jar"
set "DESTINATION=%ROOT%\frontend\src-tauri\backend\billingbuddy.jar"

:: Reuse the web-JAR build, then stage its output for the Tauri bundle.
powershell.exe -NoProfile -File "%~dp0build-web-jar.ps1"
if errorlevel 1 exit /b 1

if not exist "%SOURCE%" (
    echo Expected JAR not found: %SOURCE%
    exit /b 1
)

if not exist "%ROOT%\frontend\src-tauri\backend" mkdir "%ROOT%\frontend\src-tauri\backend"
copy /y "%SOURCE%" "%DESTINATION%" >nul
if errorlevel 1 exit /b 1

echo Tauri backend staged at %DESTINATION%
