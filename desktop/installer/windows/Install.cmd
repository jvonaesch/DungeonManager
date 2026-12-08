@echo off
rem Installs or updates Dungeon Manager. See install.ps1 for options.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0install.ps1" %*
