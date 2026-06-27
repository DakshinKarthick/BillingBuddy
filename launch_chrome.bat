@echo off
:: ==========================================
:: BillingBuddy Client Launcher for Windows 7
:: ==========================================

:: EDIT THE URL BELOW to match your server's IP address and port
set URL=http://localhost:8080

echo Launching Chrome to %URL%...

:: 1. Try launching via system PATH
where chrome >nul 2>nul
if %ERRORLEVEL% equ 0 (
    start chrome "%URL%"
    exit /b
)

:: 2. Try Standard 32-bit Program Files path
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
    start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" "%URL%"
    exit /b
)

:: 3. Try Local AppData path (user-only installation)
if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" (
    start "" "%LocalAppData%\Google\Chrome\Application\chrome.exe" "%URL%"
    exit /b
)

:: 4. Fallback: Try opening URL with default browser if Chrome is not found
echo Chrome not found in standard paths. Launching with default browser...
start "" "%URL%"
pause
