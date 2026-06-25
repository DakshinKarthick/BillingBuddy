# =============================================================================
# build-web-jar.ps1
# Builds a self-contained BillingBuddy JAR that serves BOTH the Spring Boot
# REST API AND the React frontend as a web page (no Tauri / no Electron).
#
# TARGET: Windows 7 (32-bit) or any PC where the Tauri .exe cannot run.
# USAGE : Run this script on your main developer PC, then copy the output
#         JAR to the Windows 7 server PC and run it with 32-bit Java.
# =============================================================================

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot

Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  BillingBuddy Web-JAR Builder" -ForegroundColor Cyan
Write-Host "  (Spring Boot + React, no Tauri)" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ""

# ---------------------------------------------------------------------------
# Step 1: Build the React frontend
# ---------------------------------------------------------------------------
Write-Host "[1/4] Building React frontend..." -ForegroundColor Yellow

$FrontendDir = Join-Path $ProjectRoot "frontend"
Push-Location $FrontendDir

# Point the API calls to the backend on localhost:8080 (same origin = no CORS)
$EnvContent = "VITE_API_BASE_URL="
Set-Content -Path ".env.production" -Value $EnvContent -Encoding UTF8

npm run build
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "React build failed!" }

Pop-Location
Write-Host "  React build complete." -ForegroundColor Green

# ---------------------------------------------------------------------------
# Step 2: Copy built frontend into Spring Boot static resources
# ---------------------------------------------------------------------------
Write-Host "[2/4] Copying frontend into Spring Boot static folder..." -ForegroundColor Yellow

$StaticDir  = Join-Path $ProjectRoot "src\main\resources\static"
$FrontendDist = Join-Path $FrontendDir "dist"

# Clean and recreate the static directory
if (Test-Path $StaticDir) {
    Remove-Item -Recurse -Force $StaticDir
}
New-Item -ItemType Directory -Force -Path $StaticDir | Out-Null

# Copy all built files
Copy-Item -Recurse -Force "$FrontendDist\*" $StaticDir
Write-Host "  Files copied to: $StaticDir" -ForegroundColor Green

# ---------------------------------------------------------------------------
# Step 3: Build the Spring Boot JAR (includes static files + FrontendController)
# ---------------------------------------------------------------------------
Write-Host "[3/4] Building Spring Boot JAR (this may take ~1 minute)..." -ForegroundColor Yellow

Push-Location $ProjectRoot
.\mvnw package -DskipTests
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "Maven build failed!" }
Pop-Location

Write-Host "  JAR build complete." -ForegroundColor Green

# ---------------------------------------------------------------------------
# Step 4: Confirm output
# ---------------------------------------------------------------------------
$JarPath = Join-Path $ProjectRoot "target\BillingBuddy-0.0.1-SNAPSHOT.jar"
if (-not (Test-Path $JarPath)) {
    throw "JAR not found at expected path: $JarPath"
}

$JarSize = [math]::Round((Get-Item $JarPath).Length / 1MB, 1)

Write-Host ""
Write-Host "[4/4] Done!" -ForegroundColor Green
Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  Output JAR: $JarPath" -ForegroundColor White
Write-Host "  Size      : $JarSize MB" -ForegroundColor White
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "NEXT STEPS for the Windows 7 (32-bit) Server PC:" -ForegroundColor Yellow
Write-Host "  1. Copy '$JarPath' to the Windows 7 PC (e.g. C:\BillingBuddy\app.jar)" -ForegroundColor White
Write-Host "  2. Make sure 32-bit Java 17 is installed on the Windows 7 PC." -ForegroundColor White
Write-Host "  3. Run: java -jar C:\BillingBuddy\app.jar" -ForegroundColor White
Write-Host "  4. Open a browser and go to: http://localhost:8080" -ForegroundColor White
Write-Host ""
