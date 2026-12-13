# Installs or updates Dungeon Manager for the current user (no administrator rights needed).
# See docs/setup/Desktop App.md#Installing
#   Install.cmd                       double-click: install, or update an existing install
#   install.ps1 -Quiet                no questions (closes a running Dungeon Manager)
#   install.ps1 -NoDesktopShortcut    only a Start menu entry
#   install.ps1 -InstallDir <path>    somewhere else than %LOCALAPPDATA%\Programs\DungeonManager
param(
  [switch]$Quiet,
  [switch]$NoDesktopShortcut,
  [string]$InstallDir = (Join-Path $env:LOCALAPPDATA 'Programs\DungeonManager')
)
$ErrorActionPreference = 'Stop'

$Version = '@VERSION@'
$AppName = 'Dungeon Manager'
$Exe = 'Dungeon Manager.exe'
$Source = $PSScriptRoot
$InstallDir = [IO.Path]::GetFullPath($InstallDir).TrimEnd('\')
$UninstallKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\DungeonManager'
$StartMenuLink = Join-Path ([Environment]::GetFolderPath('Programs')) "$AppName.lnk"
$DesktopLink = Join-Path ([Environment]::GetFolderPath('Desktop')) "$AppName.lnk"

function Exit-WithPause([int]$Code) {
  if (-not $Quiet) { Read-Host 'Press Enter to close' | Out-Null }
  exit $Code
}

try {
  if (-not (Test-Path -LiteralPath (Join-Path $Source $Exe))) {
    throw "'$Exe' is missing next to the installer. Unzip the whole download first, then run Install.cmd from the unpacked folder."
  }
  if ([IO.Path]::GetFullPath($Source).TrimEnd('\') -ieq $InstallDir) {
    throw 'This is the installed copy. To update, download the new version and run its Install.cmd.'
  }

  # An existing install: replace it (update). Refuse to overwrite a folder that isn't a Dungeon Manager install.
  $existing = Test-Path -LiteralPath $InstallDir
  $installed = $null
  if ($existing) {
    $versionFile = Join-Path $InstallDir 'version.txt'
    if (Test-Path -LiteralPath $versionFile) { $installed = (Get-Content -LiteralPath $versionFile -Raw).Trim() }
    elseif (Test-Path -LiteralPath (Join-Path $InstallDir $Exe)) { $installed = 'unknown version' }
    elseif (Get-ChildItem -LiteralPath $InstallDir -Force | Select-Object -First 1) {
      throw "'$InstallDir' exists and is not a Dungeon Manager install. Choose another folder with -InstallDir."
    }
  }
  if ($installed) { Write-Host "Updating Dungeon Manager $installed -> $Version in $InstallDir" }
  else { Write-Host "Installing Dungeon Manager $Version to $InstallDir" }

  # Close a running copy of the installed app (files in use can't be replaced).
  $running = @(Get-Process -ErrorAction SilentlyContinue |
      Where-Object { $_.Path -and $_.Path.StartsWith("$InstallDir\", [StringComparison]::OrdinalIgnoreCase) })
  if ($running.Count -gt 0) {
    if (-not $Quiet) { Read-Host 'Dungeon Manager is running. Press Enter to close it and continue (open files are saved automatically)' | Out-Null }
    $running | Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
  }

  # Copy into a staging folder first, so a failed copy never leaves a half-updated install behind.
  $staging = "$InstallDir.new"
  if (Test-Path -LiteralPath $staging) { Remove-Item -LiteralPath $staging -Recurse -Force }
  New-Item -ItemType Directory -Path $staging -Force | Out-Null
  Get-ChildItem -LiteralPath $Source -Force |
    Where-Object { $_.Name -notin @('Install.cmd', 'install.ps1') } |
    Copy-Item -Destination $staging -Recurse -Force
  Set-Content -LiteralPath (Join-Path $staging 'version.txt') -Value $Version -Encoding ascii

  # The global library lives in the installation folder: carry it over to the new version.
  $library = Join-Path $InstallDir 'library'
  if ($existing -and (Test-Path -LiteralPath $library)) { Copy-Item -LiteralPath $library -Destination $staging -Recurse -Force }
  if ($existing) { Remove-Item -LiteralPath $InstallDir -Recurse -Force }
  New-Item -ItemType Directory -Path (Split-Path $InstallDir) -Force | Out-Null
  Move-Item -LiteralPath $staging -Destination $InstallDir

  # Shortcuts: always the Start menu; the desktop on a new install (unless -NoDesktopShortcut), and on
  # an update only if the user kept it.
  $target = Join-Path $InstallDir $Exe
  $shell = New-Object -ComObject WScript.Shell
  $links = @($StartMenuLink)
  if ((-not $installed -and -not $NoDesktopShortcut) -or ($installed -and (Test-Path -LiteralPath $DesktopLink))) { $links += $DesktopLink }
  foreach ($link in $links) {
    $shortcut = $shell.CreateShortcut($link)
    $shortcut.TargetPath = $target
    $shortcut.WorkingDirectory = $InstallDir
    $shortcut.IconLocation = "$target,0"
    $shortcut.Description = 'D&D campaign manager'
    $shortcut.Save()
  }

  # Entry in Settings -> Apps (uninstall from there, too).
  $uninstall = "powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$InstallDir\uninstall.ps1`""
  $sizeKb = [int]((Get-ChildItem -LiteralPath $InstallDir -Recurse -File | Measure-Object -Property Length -Sum).Sum / 1KB)
  New-Item -Path $UninstallKey -Force | Out-Null
  $values = [ordered]@{
    DisplayName          = $AppName
    DisplayVersion       = $Version
    Publisher            = $AppName
    DisplayIcon          = "$target,0"
    InstallLocation      = $InstallDir
    UninstallString      = $uninstall
    QuietUninstallString = "$uninstall -Quiet"
  }
  foreach ($name in $values.Keys) { New-ItemProperty -Path $UninstallKey -Name $name -Value $values[$name] -PropertyType String -Force | Out-Null }
  foreach ($name in @('NoModify', 'NoRepair')) { New-ItemProperty -Path $UninstallKey -Name $name -Value 1 -PropertyType DWord -Force | Out-Null }
  New-ItemProperty -Path $UninstallKey -Name EstimatedSize -Value $sizeKb -PropertyType DWord -Force | Out-Null

  Write-Host ''
  Write-Host "Done. Start Dungeon Manager from the Start menu. To remove it, use Settings -> Apps or $InstallDir\Uninstall.cmd."
  Write-Host 'You can delete the downloaded folder now.'
  Exit-WithPause 0
}
catch {
  Write-Host ''
  Write-Host "Installation failed: $($_.Exception.Message)" -ForegroundColor Red
  if ($staging -and (Test-Path -LiteralPath $staging)) { Remove-Item -LiteralPath $staging -Recurse -Force -ErrorAction SilentlyContinue }
  Exit-WithPause 1
}
