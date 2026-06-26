@echo off
echo ========================================================
echo BillingBuddy Ubuntu 24.04 Tauri Builder
echo ========================================================
echo.
echo Make sure Docker Desktop is open and running!
echo.
pause

echo.
echo Step 1: Building the Ubuntu 24.04 Docker image (This will take a few minutes the first time to download Ubuntu and install Rust/Node)...
cd "%~dp0\.."
docker build -t billingbuddy-ubuntu-builder -f scripts\build_ubuntu_tauri.Dockerfile .
if %errorlevel% neq 0 (
    echo [ERROR] Failed to build the Docker image! Is Docker running?
    pause
    exit /b %errorlevel%
)

echo.
echo Step 2: Running the build process inside Ubuntu container...
REM Remove any old temp container just in case
docker rm -f billingbuddy-build-temp 2>nul
docker run --privileged --env APPIMAGE_EXTRACT_AND_RUN=1 --name billingbuddy-build-temp billingbuddy-ubuntu-builder
if %errorlevel% neq 0 (
    echo [ERROR] The Tauri build process failed inside the container!
    pause
    exit /b %errorlevel%
)

echo.
echo Step 3: Extracting the built .deb and .AppImage files...
if not exist "ubuntu_builds" mkdir ubuntu_builds
docker cp billingbuddy-build-temp:/app/src-tauri/target/release/bundle/deb ./ubuntu_builds/deb
docker cp billingbuddy-build-temp:/app/src-tauri/target/release/bundle/appimage ./ubuntu_builds/appimage

echo.
echo Step 4: Cleaning up...
docker rm billingbuddy-build-temp

echo.
echo ========================================================
echo [SUCCESS] Build complete! 
echo Check the 'frontend\ubuntu_builds' folder for your files.
echo ========================================================
pause
