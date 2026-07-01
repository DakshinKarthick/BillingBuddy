# Regenerates the trimmed Java runtime bundled into the Tauri app (src-tauri/runtime).
#
# Why: tauri.conf.json lists "runtime/**/*" as a bundle resource, and lib.rs prefers
# runtime/bin/java.exe over a system Java. This folder is .gitignored (it's ~60 MB and
# machine/JDK-specific), so regenerate it here before `npm run tauri build` on a new machine.
#
# Usage:  pwsh ./build-runtime.ps1        (run from src-tauri, or anywhere)

$ErrorActionPreference = 'Stop'

# --- Locate a JDK that has jlink (needs a full JDK, not just a JRE) ---
$candidates = @()
if ($env:JAVA_HOME) { $candidates += (Join-Path $env:JAVA_HOME 'bin\jlink.exe') }
$candidates += Get-ChildItem 'C:\Program Files\Java\jdk*\bin\jlink.exe' -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName }
$candidates += Get-ChildItem 'C:\Program Files\Eclipse Adoptium\jdk*\bin\jlink.exe' -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName }

$jlink = $candidates | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
if (-not $jlink) {
    throw "jlink.exe not found. Install a JDK 21 (not just a JRE) or set JAVA_HOME to its folder."
}
Write-Host "Using jlink: $jlink"

# --- Output dir (jlink refuses to write into an existing folder) ---
$out = Join-Path $PSScriptRoot 'runtime'
if (Test-Path $out) {
    Write-Host "Removing existing runtime/ ..."
    Remove-Item $out -Recurse -Force
}

# Robust module set for a Spring Boot fat jar (classpath app): java.se aggregates all Java SE
# modules; the jdk.* extras cover sun.misc.Unsafe, TLS elliptic curves, zip FS, locales, charsets.
$modules = 'java.se,jdk.unsupported,jdk.crypto.ec,jdk.crypto.cryptoki,jdk.zipfs,jdk.localedata,jdk.charsets'

& $jlink --add-modules $modules `
    --strip-debug --no-man-pages --no-header-files --compress=zip-6 `
    --output $out

if ($LASTEXITCODE -ne 0) { throw "jlink failed with exit code $LASTEXITCODE" }

$sizeMb = '{0:N1} MB' -f ((Get-ChildItem $out -Recurse | Measure-Object Length -Sum).Sum / 1MB)
Write-Host "Runtime built at $out  ($sizeMb)"
& "$out\bin\java.exe" -version
