@echo off
rem Removes Dungeon Manager. See uninstall.ps1 for options.
rem This file is deleted while it runs: "(goto) 2>nul" ends the batch file first, and the rest of the
rem already-read line still runs, so cmd never looks for the deleted file or folder again.
(goto) 2>nul & cd /d "%TEMP%" & powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0uninstall.ps1" %*
