# import-database.ps1
# Restores the billingbuddy database from the billingbuddy_dump.sql file.
$ErrorActionPreference = "Stop"

# Try to find psql in common locations
$PgPaths = @(
    "C:\Program Files\PostgreSQL\17\bin\psql.exe",
    "C:\Program Files\PostgreSQL\16\bin\psql.exe",
    "C:\Program Files\PostgreSQL\15\bin\psql.exe",
    "C:\Program Files\PostgreSQL\14\bin\psql.exe",
    "psql.exe"
)

$Psql = $null
foreach ($path in $PgPaths) {
    if (Test-Path $path) {
        $Psql = $path
        break
    }
}

if ($null -eq $Psql) {
    $resolved = Get-Command psql -ErrorAction SilentlyContinue
    if ($resolved) {
        $Psql = $resolved.Source
    }
}

if ($null -eq $Psql) {
    Write-Error "Could not find psql.exe. Please ensure PostgreSQL is installed."
    exit 1
}

# Configuration
$DbName = "billingbuddy"
$DbUser = "postgres"
$DbPass = "admin" # Default password, edit if yours differs
$DumpFile = Join-Path $PSScriptRoot "..\billingbuddy_dump.sql"

if (-not (Test-Path $DumpFile)) {
    Write-Error "Could not find dump file at $DumpFile. Please ensure 'billingbuddy_dump.sql' is in the root project folder."
    exit 1
}

# Prompt for password if needed
$userInput = Read-Host "Enter PostgreSQL password for user '$DbUser' [Default: $DbPass]"
if ($userInput -ne "") {
    $DbPass = $userInput
}

$env:PGPASSWORD = $DbPass

# Check if database exists, create if not
Write-Host "Checking if database '$DbName' exists..."
$dbExists = & $Psql -U $DbUser -h localhost -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='$DbName'" 2>$null

if ($dbExists -ne "1") {
    Write-Host "Creating database '$DbName'..."
    & $Psql -U $DbUser -h localhost -d postgres -c "CREATE DATABASE $DbName"
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Failed to create database '$DbName'."
        exit 1
    }
}

Write-Host "Importing data into database '$DbName' from $DumpFile..."
& $Psql -U $DbUser -h localhost -d $DbName -f $DumpFile

if ($LASTEXITCODE -eq 0) {
    Write-Host "Success! Database imported successfully." -ForegroundColor Green
} else {
    Write-Error "Failed to import database. Exit code: $LASTEXITCODE"
}
