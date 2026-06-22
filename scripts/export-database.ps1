# export-database.ps1
# Creates a SQL dump of the billingbuddy database (schema + data) in the project root.
$ErrorActionPreference = "Stop"

# Try to find pg_dump in common locations
$PgPaths = @(
    "C:\Program Files\PostgreSQL\17\bin\pg_dump.exe",
    "C:\Program Files\PostgreSQL\16\bin\pg_dump.exe",
    "C:\Program Files\PostgreSQL\15\bin\pg_dump.exe",
    "C:\Program Files\PostgreSQL\14\bin\pg_dump.exe",
    "pg_dump.exe" # If in PATH
)

$PgDump = $null
foreach ($path in $PgPaths) {
    if (Test-Path $path) {
        $PgDump = $path
        break
    }
}

if ($null -eq $PgDump) {
    # Try searching path
    $resolved = Get-Command pg_dump -ErrorAction SilentlyContinue
    if ($resolved) {
        $PgDump = $resolved.Source
    }
}

if ($null -eq $PgDump) {
    Write-Error "Could not find pg_dump.exe. Please ensure PostgreSQL is installed, or add its 'bin' directory to your system environment variables (PATH)."
    exit 1
}

# Configuration
$DbName = "billingbuddy"
$DbUser = "postgres"
$DbPass = "admin"  # Default password, edit if yours differs
$OutFile = Join-Path $PSScriptRoot "..\billingbuddy_dump.sql"

# Prompt for password if needed
$userInput = Read-Host "Enter PostgreSQL password for user '$DbUser' [Default: $DbPass]"
if ($userInput -ne "") {
    $DbPass = $userInput
}

Write-Host "Exporting database '$DbName' using $PgDump..."
$env:PGPASSWORD = $DbPass

# Run pg_dump
# We use --clean --if-exists so the generated SQL drops existing tables first when imported,
# ensuring a clean replication of the source DB.
& $PgDump -U $DbUser -h localhost -d $DbName -f $OutFile --clean --if-exists

if ($LASTEXITCODE -eq 0) {
    Write-Host "Success! Database exported to: $(Resolve-Path $OutFile)" -ForegroundColor Green
    Write-Host "You can now copy this 'billingbuddy_dump.sql' file to your main PC."
} else {
    Write-Error "Failed to export database. Exit code: $LASTEXITCODE"
}
