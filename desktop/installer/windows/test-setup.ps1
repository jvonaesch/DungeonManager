# Smoke test for the setup wizard (Setup.exe, Inno Setup) in silent mode: install, update with the app
# running, uninstall. Every wait has a time limit: a Setup that never returns fails the test with its log
# instead of holding the runner for hours. Used by .github/workflows/desktop.yml; run locally with
#   powershell -File desktop\installer\windows\test-setup.ps1 "release\DungeonManager-<version>-win32-x64-setup.exe"
param([Parameter(Mandatory = $true)][string]$Setup)
$ErrorActionPreference = 'Stop'
$Setup = (Resolve-Path -LiteralPath $Setup).Path
$Root = Join-Path ([IO.Path]::GetTempPath()) ('dm-setup-test-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
$Dir = Join-Path $Root 'DungeonManager'
$Exe = Join-Path $Dir 'Dungeon Manager.exe'
$Key = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\{3B1E6F2A-8C4D-4E7B-9A51-2D6C0F8E7B14}_is1'
$StartMenuLink = Join-Path ([Environment]::GetFolderPath('Programs')) 'Dungeon Manager.lnk'
$DesktopLink = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Dungeon Manager.lnk'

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
  if (& $Test) { Write-Host "ok   $Name" } else { Write-Host "FAIL $Name" -ForegroundColor Red; Stop-SetupProcesses; exit 1 }
}
# Stops Setup, the uninstaller and their temporary copies (Setup.tmp in %TEMP%\is-*, _iu*.tmp) and the app.
function Stop-SetupProcesses {
  $temp = [IO.Path]::GetTempPath()
  Get-Process -ErrorAction SilentlyContinue |
    Where-Object { $_.Path -and ($_.Path -eq $Setup -or $_.Path -like "$Dir\*" -or $_.Path -like "$temp*.tmp") } |
    Stop-Process -Force -ErrorAction SilentlyContinue
}
# Starts a program and waits at most $Seconds. Returns its exit code, or -1 after stopping it on time-out.
# (Not Start-Process -Wait: that has no time limit and also waits for every process the program starts.)
function Run-Limited([string]$File, [string[]]$Arguments, [int]$Seconds) {
  $p = Start-Process -FilePath $File -ArgumentList $Arguments -PassThru
  $null = $p.Handle # keeps the handle, so ExitCode is readable after the process ends
  if (-not $p.WaitForExit($Seconds * 1000)) {
    Write-Host "TIMEOUT $(Split-Path -Leaf $File) still running after $Seconds s, stopping it" -ForegroundColor Red
    Stop-SetupProcesses
    return -1
  }
  return $p.ExitCode
}
function Run-Setup([string[]]$Arguments, [string]$Log) {
  $all = @('/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', "/LOG=`"$Log`"") + $Arguments
  $code = Run-Limited $Setup $all 180
  if ($code -ne 0 -and (Test-Path -LiteralPath $Log)) { Get-Content -LiteralPath $Log | Write-Host }
  return $code
}

New-Item -ItemType Directory -Path $Root | Out-Null
$code = Run-Setup @("/DIR=`"$Dir`"", '/TASKS=desktopicon') (Join-Path $Root 'install.log')
Check 'install exit code' { $code -eq 0 }
Check 'installed app' { Test-Path -LiteralPath $Exe }
Check 'uninstaller' { Test-Path -LiteralPath (Join-Path $Dir 'unins000.exe') }
Check 'script installer not included' { -not (Test-Path -LiteralPath (Join-Path $Dir 'install.ps1')) }
Check 'apps entry' { (Get-ItemProperty -LiteralPath $Key).DisplayName -eq 'Dungeon Manager' }
Check 'start menu shortcut' { (Get-ShortcutTarget $StartMenuLink) -eq $Exe }
Check 'desktop shortcut' { Test-Path -LiteralPath $DesktopLink }

# Update: run Setup again without /DIR while the app runs. It finds the install, closes the app and
# replaces the files; stale files inside resources\ are removed.
$stale = Join-Path $Dir 'resources\stale-file'
New-Item -ItemType File -Path $stale | Out-Null
$app = Start-Process -FilePath $Exe -PassThru
Start-Sleep -Seconds 5
$code = Run-Setup @('/CLOSEAPPLICATIONS') (Join-Path $Root 'update.log')
Check 'update exit code' { $code -eq 0 }
Check 'update used the existing folder' { Select-String -LiteralPath (Join-Path $Root 'update.log') -SimpleMatch $Dir -Quiet }
Check 'running app closed' { $app.HasExited }
Check 'stale file removed' { -not (Test-Path -LiteralPath $stale) }
Check 'app still installed' { Test-Path -LiteralPath $Exe }
Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "$Dir\*" } | Stop-Process -Force

# Uninstall. The uninstaller hands over to a copy of itself in %TEMP% and returns at once: wait for the folder.
$code = Run-Limited (Join-Path $Dir 'unins000.exe') @('/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART') 120
Check 'uninstaller finished' { $code -ne -1 }
for ($i = 0; $i -lt 60 -and (Test-Path -LiteralPath $Exe); $i++) { Start-Sleep -Seconds 1 }
Start-Sleep -Seconds 2
Check 'app removed' { -not (Test-Path -LiteralPath $Exe) }
Check 'apps entry removed' { -not (Test-Path -LiteralPath $Key) }
Check 'start menu shortcut removed' { -not (Test-Path -LiteralPath $StartMenuLink) }
Check 'desktop shortcut removed' { -not (Test-Path -LiteralPath $DesktopLink) }

Remove-Item -LiteralPath $Root -Recurse -Force -ErrorAction SilentlyContinue
Write-Host 'Setup test passed.'
