[CmdletBinding()]
param(
    [string]$Database = "billingbuddy",
    [string]$DatabaseUser = "postgres",
    [string]$DatabaseHost = "localhost",
    [ValidateRange(1, 65535)][int]$Port = 5432,
    [string]$DumpFile = (Join-Path (Split-Path -Parent $PSScriptRoot) "billingbuddy_dump.sql")
)

$ErrorActionPreference = "Stop"
. "$PSScriptRoot\postgres-tools.ps1"

$dumpPath = [System.IO.Path]::GetFullPath($DumpFile)
if (-not (Test-Path -LiteralPath $dumpPath -PathType Leaf)) {
    throw "SQL dump not found: $dumpPath"
}

$psql = Find-PostgresTool "psql"
Write-Host "Importing $dumpPath into '$Database'"
& $psql `
    "--host=$DatabaseHost" "--port=$Port" "--username=$DatabaseUser" `
    "--dbname=$Database" --set=ON_ERROR_STOP=on "--file=$dumpPath"

if ($LASTEXITCODE -ne 0) { throw "psql failed with exit code $LASTEXITCODE." }
Write-Host "Database import complete." -ForegroundColor Green
