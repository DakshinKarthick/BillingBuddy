[CmdletBinding()]
param()

$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $PSScriptRoot
$frontend = Join-Path $projectRoot "frontend"
$frontendDist = Join-Path $frontend "dist"
$staticFiles = Join-Path $projectRoot "src\main\resources\static"
$jar = Join-Path $projectRoot "target\BillingBuddy-0.0.1-SNAPSHOT.jar"

$npm = (Get-Command "npm.cmd" -CommandType Application -ErrorAction Stop).Source
Write-Host "[1/3] Building the React frontend..."
& $npm --prefix $frontend run build
if ($LASTEXITCODE -ne 0) { throw "Frontend build failed with exit code $LASTEXITCODE." }

Write-Host "[2/3] Copying the frontend into Spring Boot resources..."
if (Test-Path -LiteralPath $staticFiles) {
    Remove-Item -LiteralPath $staticFiles -Recurse -Force
}
New-Item -ItemType Directory -Path $staticFiles | Out-Null
Copy-Item -Path (Join-Path $frontendDist "*") -Destination $staticFiles -Recurse -Force

Write-Host "[3/3] Packaging the Spring Boot JAR..."
Push-Location $projectRoot
try {
    & ".\mvnw.cmd" package -DskipTests
    if ($LASTEXITCODE -ne 0) { throw "Maven build failed with exit code $LASTEXITCODE." }
} finally {
    Pop-Location
}

if (-not (Test-Path -LiteralPath $jar -PathType Leaf)) {
    throw "Expected JAR not found: $jar"
}

$size = [math]::Round((Get-Item -LiteralPath $jar).Length / 1MB, 1)
Write-Host "Built $jar ($size MB)" -ForegroundColor Green
