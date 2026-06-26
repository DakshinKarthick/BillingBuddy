@echo off
echo ========================================================
echo BillingBuddy Full Standalone Packager
echo ========================================================
echo.
echo Step 1: Building the Frontend Web App...
cd frontend
call npm run build
if %errorlevel% neq 0 (
    echo [ERROR] Frontend build failed!
    pause
    exit /b %errorlevel%
)
cd ..

echo.
echo Step 2: Preparing Java Server Static Files...
REM Clear the old static files
if exist "src\main\resources\static" rmdir /s /q "src\main\resources\static"
mkdir "src\main\resources\static"

REM Copy the newly built frontend files into the Java backend
xcopy "frontend\dist\*" "src\main\resources\static\" /E /I /Y

echo.
echo Step 3: Compiling the Java Spring Boot Backend into a standalone JAR...
call mvnw.cmd clean package -DskipTests
if %errorlevel% neq 0 (
    echo [ERROR] Java build failed!
    pause
    exit /b %errorlevel%
)

echo.
echo ========================================================
echo [SUCCESS] Your standalone app is ready!
echo ========================================================
echo You can now copy the final .jar file to any other PC.
echo.
echo Your compiled application is located here:
echo target\BillingBuddy-0.0.1-SNAPSHOT.jar
echo.
echo To run it on the other PC, simply open a command prompt there,
echo navigate to the folder with the jar, and run:
echo    java -jar BillingBuddy-0.0.1-SNAPSHOT.jar
echo.
echo Then open a web browser on that PC and go to:
echo    http://localhost:8080
echo ========================================================
pause
