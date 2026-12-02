#Requires -Version 5.1
<#
.SYNOPSIS
    Builds and registers/installs Work Efficiency Workspace as a Windows application.
.PARAMETER QuickRegister
    Builds the release binary only (--no-bundle), copies it to %LOCALAPPDATA%\Programs\Work Efficiency,
    and registers a Start Menu shortcut without running an NSIS/MSI installer (no admin rights required).
.PARAMETER DesktopShortcut
    When used with -QuickRegister, also creates a Desktop shortcut.
.PARAMETER NoLaunch
    Do not launch the app (or installer) automatically after build/registration.
#>
param(
    [switch]$QuickRegister,
    [switch]$DesktopShortcut,
    [switch]$NoLaunch
)

$ErrorActionPreference = "Stop"

$AppName = "Work Efficiency"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
Push-Location $RepoRoot

function New-WindowsShortcut {
    param(
        [string]$ShortcutPath,
        [string]$TargetPath,
        [string]$WorkingDirectory,
        [string]$IconLocation
    )
    $WshShell = New-Object -ComObject WScript.Shell
    $Shortcut = $WshShell.CreateShortcut($ShortcutPath)
    $Shortcut.TargetPath = $TargetPath
    $Shortcut.WorkingDirectory = $WorkingDirectory
    $Shortcut.Description = "Work Efficiency Workspace"
    if ($IconLocation -and (Test-Path $IconLocation)) {
        $Shortcut.IconLocation = $IconLocation
    }
    $Shortcut.Save()
}

try {
    if (-not (Test-Path "node_modules")) {
        Write-Host "[1/3] Installing npm dependencies..." -ForegroundColor Cyan
        npm install
        if ($LASTEXITCODE -ne 0) { throw "npm install failed." }
    }

    if ($QuickRegister) {
        Write-Host "[2/3] Building release binary (--no-bundle)..." -ForegroundColor Cyan
        npm run tauri:build -- --no-bundle
        if ($LASTEXITCODE -ne 0) { throw "tauri:build failed." }

        $SourceExe = Join-Path $RepoRoot "src-tauri\target\release\work_efficiency.exe"
        if (-not (Test-Path $SourceExe)) {
            throw "Release executable not found at: $SourceExe"
        }

        # Close running instance before replacing executable
        Get-Process -Name "work_efficiency" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
        Start-Sleep -Milliseconds 300

        $InstallDir = Join-Path $env:LOCALAPPDATA "Programs\$AppName"
        New-Item -ItemType Directory -Path $InstallDir -Force | Out-Null

        $TargetExe = Join-Path $InstallDir "work_efficiency.exe"
        Copy-Item -Path $SourceExe -Destination $TargetExe -Force

        $IconSource = Join-Path $RepoRoot "src-tauri\icons\icon.ico"
        $TargetIcon = Join-Path $InstallDir "icon.ico"
        if (Test-Path $IconSource) {
            Copy-Item -Path $IconSource -Destination $TargetIcon -Force
        }

        $StartMenuDir = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs"
        $StartMenuShortcut = Join-Path $StartMenuDir "$AppName.lnk"
        New-WindowsShortcut `
            -ShortcutPath $StartMenuShortcut `
            -TargetPath $TargetExe `
            -WorkingDirectory $InstallDir `
            -IconLocation $TargetIcon

        Write-Host "[3/3] Registered in Start Menu: $StartMenuShortcut" -ForegroundColor Green

        if ($DesktopShortcut) {
            $DesktopDir = [Environment]::GetFolderPath("Desktop")
            $DesktopLnk = Join-Path $DesktopDir "$AppName.lnk"
            New-WindowsShortcut `
                -ShortcutPath $DesktopLnk `
                -TargetPath $TargetExe `
                -WorkingDirectory $InstallDir `
                -IconLocation $TargetIcon
            Write-Host "      Created Desktop shortcut: $DesktopLnk" -ForegroundColor Green
        }

        if (-not $NoLaunch) {
            Start-Process -FilePath $TargetExe
        }
    }
    else {
        Write-Host "[2/3] Building Windows installer bundles (NSIS / MSI)..." -ForegroundColor Cyan
        npm run tauri:build
        if ($LASTEXITCODE -ne 0) { throw "tauri:build failed." }

        $NsisDir = Join-Path $RepoRoot "src-tauri\target\release\bundle\nsis"
        $MsiDir = Join-Path $RepoRoot "src-tauri\target\release\bundle\msi"

        $Installer = $null
        if (Test-Path $NsisDir) {
            $Installer = Get-ChildItem -Path $NsisDir -Filter "*-setup.exe" | Sort-Object LastWriteTime -Descending | Select-Object -First 1
        }
        if (-not $Installer -and (Test-Path $MsiDir)) {
            $Installer = Get-ChildItem -Path $MsiDir -Filter "*.msi" | Sort-Object LastWriteTime -Descending | Select-Object -First 1
        }

        if (-not $Installer) {
            throw "No NSIS or MSI installer found in src-tauri\target\release\bundle."
        }

        Write-Host "[3/3] Installer ready: $($Installer.FullName)" -ForegroundColor Green
        if (-not $NoLaunch) {
            Write-Host "      Launching installer..." -ForegroundColor Cyan
            Start-Process -FilePath $Installer.FullName
        }
    }
}
finally {
    Pop-Location
}
