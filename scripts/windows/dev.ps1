#Requires -Version 5.1
<#
.SYNOPSIS
    Starts Work Efficiency Workspace in Tauri development mode on Windows.
#>
$ErrorActionPreference = "Stop"

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
Push-Location $RepoRoot

try {
    if (-not (Test-Path "node_modules")) {
        Write-Host "[1/2] Installing npm dependencies..." -ForegroundColor Cyan
        npm install
        if ($LASTEXITCODE -ne 0) { throw "npm install failed." }
    }

    Write-Host "[2/2] Starting Tauri dev mode..." -ForegroundColor Cyan
    npm run tauri:dev
    if ($LASTEXITCODE -ne 0) { throw "tauri:dev exited with code $LASTEXITCODE." }
}
finally {
    Pop-Location
}
