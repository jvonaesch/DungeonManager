# Removes Dungeon Manager installed by install.ps1. Campaign folders are never touched.
# See docs/setup/Desktop App.md#Installing
#   Uninstall.cmd                     double-click (also used by Settings -> Apps)
#   uninstall.ps1 -Quiet              no questions; keeps settings unless -RemoveData is given
#   uninstall.ps1 -RemoveData         also delete settings, layout and the recent campaigns list
param(
  [switch]$Quiet,
  [switch]$RemoveData
)
$ErrorActionPreference = 'Stop'

$AppName = 'Dungeon Manager'
$Exe = 'Dungeon Manager.exe'
$InstallDir = $PSScriptRoot.TrimEnd('\')
$UninstallKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\DungeonManager'
$DataDir = Join-Path $env:APPDATA 'dungeon-manager'
$Links = @(
  (Join-Path ([Environment]::GetFolderPath('Programs')) "$AppName.lnk"),
  (Join-Path ([Environment]::GetFolderPath('Desktop')) "$AppName.lnk")
)

function Remove-WithRetry([string]$Path) {
  for ($i = 1; ; $i++) {
    try { Remove-Item -LiteralPath $Path -Recurse -Force; return }
    catch { if ($i -ge 10) { throw }; Start-Sleep -Milliseconds 500 }
  }
}

function Exit-WithPause([int]$Code) {
  if (-not $Quiet) { Read-Host 'Press Enter to close' | Out-Null }
  exit $Code
}

try {
  if (-not (Test-Path -LiteralPath (Join-Path $InstallDir 'version.txt'))) {
    throw "'$InstallDir' is not an installed copy of Dungeon Manager (version.txt is missing)."
  }
  if (-not $Quiet) {
    $answer = Read-Host "Remove Dungeon Manager from $InstallDir? Your campaign folders are not touched. [y/N]"
    if ($answer -notmatch '^(y|yes|j|ja)$') { Write-Host 'Cancelled.'; Exit-WithPause 0 }
    if (-not $RemoveData -and (Test-Path -LiteralPath $DataDir)) {
      $answer = Read-Host 'Also delete the app settings, layout and recent campaigns list? [y/N]'
      $RemoveData = $answer -match '^(y|yes|j|ja)$'
    }
  }

  Get-Process -ErrorAction SilentlyContinue |
    Where-Object { $_.Path -and $_.Path.StartsWith("$InstallDir\", [StringComparison]::OrdinalIgnoreCase) } |
    Stop-Process -Force -ErrorAction SilentlyContinue
  Start-Sleep -Seconds 1

  # Only remove shortcuts that point into this install. The shortcut object keeps the .lnk open until it is
  # released, and Explorer may briefly hold it too: release it, then retry the delete a few times.
  $shell = New-Object -ComObject WScript.Shell
  foreach ($link in $Links) {
    if (-not (Test-Path -LiteralPath $link)) { continue }
    $shortcut = $shell.CreateShortcut($link)
    $target = $shortcut.TargetPath
    [void][Runtime.InteropServices.Marshal]::ReleaseComObject($shortcut)
    if ($target -like "$InstallDir\*") { Remove-WithRetry $link }
  }
  [void][Runtime.InteropServices.Marshal]::ReleaseComObject($shell)
  if (Test-Path $UninstallKey) { Remove-Item -Path $UninstallKey -Recurse -Force }

  # Step out of the folder before deleting it (this script is already loaded, so it can delete itself).
  Set-Location -LiteralPath $env:TEMP
  Remove-WithRetry $InstallDir
  if ($RemoveData -and (Test-Path -LiteralPath $DataDir)) { Remove-Item -LiteralPath $DataDir -Recurse -Force }

  Write-Host 'Dungeon Manager was removed.'
  if (-not $RemoveData -and (Test-Path -LiteralPath $DataDir)) { Write-Host "Settings were kept in $DataDir." }
  Exit-WithPause 0
}
catch {
  Write-Host "Uninstalling failed: $($_.Exception.Message)" -ForegroundColor Red
  Exit-WithPause 1
}
