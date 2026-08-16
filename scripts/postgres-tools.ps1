function Find-PostgresTool {
    param([Parameter(Mandatory)][string]$Name)

    $command = Get-Command "$Name.exe" -CommandType Application -ErrorAction SilentlyContinue
    if ($command) { return $command.Source }

    $candidates = foreach ($root in @($env:ProgramFiles, ${env:ProgramFiles(x86)})) {
        if ($root) {
            $pattern = Join-Path $root "PostgreSQL\*\bin\$Name.exe"
            Get-ChildItem -Path $pattern -File -ErrorAction SilentlyContinue
        }
    }

    $tool = $candidates | Sort-Object FullName -Descending | Select-Object -First 1
    if (-not $tool) {
        throw "$Name.exe was not found. Install PostgreSQL or add its bin directory to PATH."
    }

    return $tool.FullName
}
