[CmdletBinding()]
param(
    [string]$Database = "billingbuddy",
    [string]$DatabaseUser = "postgres",
    [string]$DatabaseHost = "localhost",
    [ValidateRange(1, 65535)][int]$Port = 5432,
    [string]$BackupDirectory = "C:\BillingBuddyBackups",
    [ValidateRange(1, 3650)][int]$KeepDays = 30
)

$ErrorActionPreference = "Stop"
. "$PSScriptRoot\postgres-tools.ps1"

$pgDump = Find-PostgresTool "pg_dump"
New-Item -ItemType Directory -Force -Path $BackupDirectory | Out-Null

$stamp = Get-Date -Format "yyyy-MM-dd_HHmmss"
$backupFile = Join-Path $BackupDirectory "billingbuddy_$stamp.sql"

# --no-password prevents a scheduled task from waiting for keyboard input.
& $pgDump `
    "--host=$DatabaseHost" "--port=$Port" "--username=$DatabaseUser" `
    "--dbname=$Database" "--file=$backupFile" --format=plain `
    --clean --if-exists --no-owner --no-privileges --no-password

if ($LASTEXITCODE -ne 0) {
    Remove-Item -LiteralPath $backupFile -Force -ErrorAction SilentlyContinue
    throw "pg_dump failed with exit code $LASTEXITCODE. Configure pgpass.conf for unattended login."
}

Write-Host "Backup written: $backupFile"
$cutoff = (Get-Date).AddDays(-$KeepDays)
Get-ChildItem -LiteralPath $BackupDirectory -Filter "billingbuddy_*.sql" -File |
    Where-Object LastWriteTime -lt $cutoff |
    ForEach-Object {
        Remove-Item -LiteralPath $_.FullName -Force
        Write-Host "Removed expired backup: $($_.Name)"
    }
