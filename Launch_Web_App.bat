@echo off
echo ========================================================
echo BillingBuddy Web App Launcher
echo ========================================================
echo.
echo Please ensure your Java Spring Boot backend is already running!
echo.
echo Starting the web server...

cd frontend

:: Start the Vite development server in the background
start /B npm run dev

:: Wait a few seconds for the server to start up
echo Waiting for server to initialize...
timeout /t 3 /nobreak > nul

:: Open the default web browser to the web app
echo Opening in your browser...
start http://localhost:5173

echo.
echo The app is running! You can close this window when you are done.
pause
