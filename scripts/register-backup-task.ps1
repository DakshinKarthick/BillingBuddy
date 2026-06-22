# Registers the nightly 20:00 backup with Windows Task Scheduler.
# Run once, in PowerShell, from this folder.
$script = Join-Path $PSScriptRoot "backup-billingbuddy.ps1"

$action  = New-ScheduledTaskAction -Execute "powershell.exe" `
           -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$script`""
$trigger = New-ScheduledTaskTrigger -Daily -At 8:00PM
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -DontStopOnIdleEnd

Register-ScheduledTask -TaskName "BillingBuddy Nightly Backup" `
  -Action $action -Trigger $trigger -Settings $settings `
  -Description "Backs up the billingbuddy PostgreSQL database every night at 8 PM." -Force

Write-Host "Done. The task 'BillingBuddy Nightly Backup' will run daily at 20:00."
Write-Host "Test it now with:  Start-ScheduledTask -TaskName 'BillingBuddy Nightly Backup'"
