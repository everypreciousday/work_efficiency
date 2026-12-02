#Requires -Version 5.1
<#
.SYNOPSIS
    Builds the release binary (without installer packaging) and launches it immediately on Windows.
.PARAMETER SkipInstall
    Skip checking/installing npm packages.
#>
param(
    [switch]$SkipInstall
)

$ErrorActionPreference = "Stop"

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
Push-Location $RepoRoot

try {
    if (-not $SkipInstall -and -not (Test-Path "node_modules")) {
        Write-Host "[1/3] Installing npm dependencies..." -ForegroundColor Cyan
        npm install
        if ($LASTEXITCODE -ne 0) { throw "npm install failed." }
    }

    Write-Host "[2/3] Building Windows release binary (--no-bundle)..." -ForegroundColor Cyan
    npm run tauri:build -- --no-bundle
    if ($LASTEXITCODE -ne 0) { throw "tauri:build failed." }

    $ExePath = Join-Path $RepoRoot "src-tauri\target\release\work_efficiency.exe"
    if (-not (Test-Path $ExePath)) {
        throw "Release executable not found at: $ExePath"
    }

    Write-Host "[3/3] Launching Work Efficiency Workspace..." -ForegroundColor Green
    Start-Process -FilePath $ExePath
}
finally {
    Pop-Location
}
