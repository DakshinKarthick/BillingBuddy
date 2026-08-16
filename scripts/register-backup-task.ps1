[CmdletBinding()]
param(
    [string]$TaskName = "BillingBuddy Nightly Backup",
    [datetime]$At = [datetime]::Today.AddHours(20)
)

$ErrorActionPreference = "Stop"
$backupScript = Join-Path $PSScriptRoot "backup-billingbuddy.ps1"
if (-not (Test-Path -LiteralPath $backupScript -PathType Leaf)) {
    throw "Backup script not found: $backupScript"
}

$powerShellPath = (Get-Process -Id $PID).Path
$actionArguments = "-NoProfile -NonInteractive -File `"$backupScript`""
$action = New-ScheduledTaskAction -Execute $powerShellPath -Argument $actionArguments
$trigger = New-ScheduledTaskTrigger -Daily -At $At
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -DontStopOnIdleEnd

Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger `
    -Settings $settings -Description "Back up the BillingBuddy PostgreSQL database." `
    -Force | Out-Null

Write-Host "Registered '$TaskName' for $($At.ToString('HH:mm')) each day."
