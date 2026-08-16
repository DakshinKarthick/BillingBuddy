[CmdletBinding()]
param(
    [string]$Database = "billingbuddy",
    [string]$DatabaseUser = "postgres",
    [string]$DatabaseHost = "localhost",
    [ValidateRange(1, 65535)][int]$Port = 5432,
    [string]$OutputFile = (Join-Path (Split-Path -Parent $PSScriptRoot) "billingbuddy_dump.sql")
)

$ErrorActionPreference = "Stop"
. "$PSScriptRoot\postgres-tools.ps1"

$pgDump = Find-PostgresTool "pg_dump"
$outputPath = [System.IO.Path]::GetFullPath($OutputFile)
$outputDirectory = Split-Path -Parent $outputPath
if (-not (Test-Path -LiteralPath $outputDirectory -PathType Container)) {
    throw "Output directory not found: $outputDirectory"
}

Write-Host "Exporting '$Database' to $outputPath"
& $pgDump `
    "--host=$DatabaseHost" "--port=$Port" "--username=$DatabaseUser" `
    "--dbname=$Database" "--file=$outputPath" --format=plain `
    --clean --if-exists --no-owner --no-privileges

if ($LASTEXITCODE -ne 0) { throw "pg_dump failed with exit code $LASTEXITCODE." }
Write-Host "Database export complete." -ForegroundColor Green
