@echo off
echo ===================================================
echo   Building Hybrid Backend for Tauri (Web Server Mode)
echo ===================================================

echo.
echo [1/4] Building Vite Frontend...
cd /d "%~dp0\.."
cd frontend
call npm install
call npm run build
if %errorlevel% neq 0 (
    echo [ERROR] Frontend build failed!
    exit /b %errorlevel%
)
cd ..

echo.
echo [2/4] Injecting frontend into Java static resources...
if exist "src\main\resources\static" rmdir /s /q "src\main\resources\static"
mkdir "src\main\resources\static"
xcopy "frontend\dist\*" "src\main\resources\static\" /E /I /Y

echo.
echo [3/4] Packaging Spring Boot Backend...
call mvnw clean package -DskipTests
if %errorlevel% neq 0 (
    echo [ERROR] Backend build failed!
    exit /b %errorlevel%
)

echo.
echo [4/4] Copying Hybrid JAR to Tauri bundle directory...
if not exist "frontend\src-tauri\backend" mkdir "frontend\src-tauri\backend"
copy /y "target\BillingBuddy-0.0.1-SNAPSHOT.jar" "frontend\src-tauri\backend\billingbuddy.jar"

echo.
echo ===================================================
echo   Build Complete!
echo   The backend JAR now contains the web frontend.
echo   You can now safely run 'npm run tauri build'
echo   or 'build_for_ubuntu.bat'.
echo ===================================================

