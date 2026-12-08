# Smoke test for install.ps1 / uninstall.ps1: install, update (with the app running), uninstall.
# Used by .github/workflows/desktop.yml; run locally with  powershell -File desktop\installer\windows\test-installer.ps1 "<unpacked app folder>"
param([Parameter(Mandatory = $true)][string]$Package)
$ErrorActionPreference = 'Stop'
$Package = (Resolve-Path -LiteralPath $Package).Path
$Root = Join-Path ([IO.Path]::GetTempPath()) ("dm-installer-test-" + [guid]::NewGuid().ToString('N').Substring(0, 8))
$Dir = Join-Path $Root 'DungeonManager'
$Exe = Join-Path $Dir 'Dungeon Manager.exe'
$Key = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\DungeonManager'
$StartMenuLink = Join-Path ([Environment]::GetFolderPath('Programs')) 'Dungeon Manager.lnk'

# Reads a shortcut's target and releases the COM objects at once: a live shortcut object keeps the .lnk
# file open, and the uninstaller could then not delete it.
function Get-ShortcutTarget([string]$Path) {
  $shell = New-Object -ComObject WScript.Shell
  $shortcut = $shell.CreateShortcut($Path)
  $target = $shortcut.TargetPath
  [void][Runtime.InteropServices.Marshal]::ReleaseComObject($shortcut)
  [void][Runtime.InteropServices.Marshal]::ReleaseComObject($shell)
  return $target
}
function Check([string]$Name, [scriptblock]$Test) {
  if (& $Test) { Write-Host "ok   $Name" } else { Write-Host "FAIL $Name" -ForegroundColor Red; exit 1 }
}
function Install([string[]]$Arguments) {
  $out = & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $Package 'install.ps1') -Quiet @Arguments 2>&1 | Out-String
  Write-Host $out
  return @{ Code = $LASTEXITCODE; Output = $out }
}

New-Item -ItemType Directory -Path $Root | Out-Null
$r = Install @('-InstallDir', $Dir, '-NoDesktopShortcut')
Check 'install exit code' { $r.Code -eq 0 }
Check 'installed app' { Test-Path -LiteralPath $Exe }
Check 'version file' { (Get-Content -LiteralPath (Join-Path $Dir 'version.txt') -Raw).Trim() -ne '' }
Check 'uninstall scripts' { (Test-Path -LiteralPath (Join-Path $Dir 'Uninstall.cmd')) -and (Test-Path -LiteralPath (Join-Path $Dir 'uninstall.ps1')) }
Check 'install script not copied' { -not (Test-Path -LiteralPath (Join-Path $Dir 'install.ps1')) }
Check 'start menu shortcut' { (Get-ShortcutTarget $StartMenuLink) -eq $Exe }
Check 'apps entry' { (Get-ItemProperty -Path $Key).InstallLocation -eq $Dir }

# Update while the app runs: it is closed, the old marker and a stale file are replaced.
Set-Content -LiteralPath (Join-Path $Dir 'version.txt') -Value '0.0.1'
New-Item -ItemType File -Path (Join-Path $Dir 'stale-file') | Out-Null
$app = Start-Process -FilePath $Exe -PassThru
Start-Sleep -Seconds 5
$r = Install @('-InstallDir', $Dir)
Check 'update exit code' { $r.Code -eq 0 }
Check 'update message' { $r.Output -match 'Updating Dungeon Manager 0\.0\.1 ->' }
Check 'running app closed' { $app.HasExited }
Check 'stale file removed' { -not (Test-Path -LiteralPath (Join-Path $Dir 'stale-file')) }
Check 'app still installed' { Test-Path -LiteralPath $Exe }

# Refuses to overwrite an unrelated folder.
$other = Join-Path $Root 'Other'
New-Item -ItemType Directory -Path $other | Out-Null
New-Item -ItemType File -Path (Join-Path $other 'notes.txt') | Out-Null
$r = Install @('-InstallDir', $other)
Check 'refuses foreign folder' { $r.Code -ne 0 }
Check 'foreign folder intact' { Test-Path -LiteralPath (Join-Path $other 'notes.txt') }

# Uninstall through the .cmd wrapper, as Settings -> Apps and a double-click would.
$out = & cmd.exe /c "`"$(Join-Path $Dir 'Uninstall.cmd')`" -Quiet" 2>&1 | Out-String
$code = $LASTEXITCODE
Write-Host $out
Check 'uninstall exit code' { $code -eq 0 }
# cmd.exe must not trip over its own deleted batch file or folder.
Check 'uninstall without cmd errors' { $out -notmatch 'cannot find' }
Check 'app removed' { -not (Test-Path -LiteralPath $Dir) }
Check 'apps entry removed' { -not (Test-Path -Path $Key) }
Check 'start menu shortcut removed' { -not (Test-Path -LiteralPath $StartMenuLink) }

Remove-Item -LiteralPath $Root -Recurse -Force
Write-Host 'Installer test passed.'
