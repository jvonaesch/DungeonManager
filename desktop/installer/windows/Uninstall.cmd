@echo off
rem Removes Dungeon Manager. See uninstall.ps1 for options.
rem Everything is on one line: this file is deleted while it runs.
cd /d "%TEMP%" & powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0uninstall.ps1" %* & exit /b
