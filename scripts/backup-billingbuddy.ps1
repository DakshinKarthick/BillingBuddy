# Nightly backup of the BillingBuddy PostgreSQL database.
# Run by Task Scheduler at 20:00 (see register-backup-task.ps1).
$ErrorActionPreference = "Stop"

# --- settings (edit if yours differ) ---
$PgBin     = "C:\Program Files\PostgreSQL\17\bin"
$DbName    = "billingbuddy"
$DbUser    = "postgres"
$env:PGPASSWORD = "admin"            # your Postgres password
$BackupDir = "C:\BillingBuddyBackups"
$KeepDays  = 30                       # delete backups older than this
# ----------------------------------------

New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
$stamp = Get-Date -Format "yyyy-MM-dd_HHmm"
$file  = Join-Path $BackupDir "billingbuddy_$stamp.sql"

& "$PgBin\pg_dump.exe" -U $DbUser -h localhost -d $DbName -f $file
if ($LASTEXITCODE -ne 0) { throw "pg_dump failed (exit $LASTEXITCODE)" }
Write-Host "Backup written: $file ($([math]::Round((Get-Item $file).Length/1MB,2)) MB)"

# prune old backups
Get-ChildItem $BackupDir -Filter "billingbuddy_*.sql" |
  Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-$KeepDays) } |
  ForEach-Object { Remove-Item $_.FullName -Force; Write-Host "Pruned old backup: $($_.Name)" }

# To RESTORE a backup later:
#   1. createdb -U postgres billingbuddy   (if the DB was lost)
#   2. psql -U postgres -d billingbuddy -f "C:\BillingBuddyBackups\billingbuddy_YYYY-MM-DD_HHMM.sql"
