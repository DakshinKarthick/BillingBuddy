[CmdletBinding()]
param([string]$JdkHome = $env:JAVA_HOME)

$ErrorActionPreference = "Stop"
$candidates = @()

if ($JdkHome) { $candidates += Join-Path $JdkHome "bin\jlink.exe" }
$fromPath = Get-Command "jlink.exe" -CommandType Application -ErrorAction SilentlyContinue
if ($fromPath) { $candidates += $fromPath.Source }
$candidates += Get-ChildItem "C:\Program Files\Java\jdk*\bin\jlink.exe" -File -ErrorAction SilentlyContinue |
    ForEach-Object FullName
$candidates += Get-ChildItem "C:\Program Files\Eclipse Adoptium\jdk*\bin\jlink.exe" -File -ErrorAction SilentlyContinue |
    ForEach-Object FullName

$jlink = $candidates | Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } |
    Select-Object -Unique -First 1
if (-not $jlink) { throw "jlink.exe not found. Install JDK 21 or set JAVA_HOME." }

$runtime = Join-Path $PSScriptRoot "runtime"
if (Test-Path -LiteralPath $runtime) {
    Remove-Item -LiteralPath $runtime -Recurse -Force
}

# These modules cover the Spring Boot backend and PostgreSQL JDBC driver.
$modules = "java.se,jdk.unsupported,jdk.crypto.ec,jdk.crypto.cryptoki,jdk.zipfs,jdk.localedata,jdk.charsets"
& $jlink --add-modules $modules --strip-debug --no-man-pages `
    --no-header-files --compress=zip-6 --output $runtime

if ($LASTEXITCODE -ne 0) { throw "jlink failed with exit code $LASTEXITCODE." }
$bytes = (Get-ChildItem -LiteralPath $runtime -Recurse -File | Measure-Object Length -Sum).Sum
Write-Host ("Runtime built at {0} ({1:N1} MB)" -f $runtime, ($bytes / 1MB))
& "$runtime\bin\java.exe" -version
