@echo off
setlocal

:: Pass a server URL as the first argument; localhost is the default.
set "URL=%~1"
if not defined URL set "URL=http://localhost:8080"

where chrome.exe >nul 2>&1
if not errorlevel 1 (
    start "" chrome.exe "%URL%"
    exit /b 0
)

for %%P in (
    "%ProgramFiles%\Google\Chrome\Application\chrome.exe"
    "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
    "%LocalAppData%\Google\Chrome\Application\chrome.exe"
) do (
    if exist "%%~P" (
        start "" "%%~P" "%URL%"
        exit /b 0
    )
)

echo Chrome was not found; opening %URL% in the default browser.
start "" "%URL%"
