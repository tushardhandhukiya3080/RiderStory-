@echo off
cd /d "%~dp0"
set "PATH=%CD%\runtime;%PATH%"
if exist ".private\staff.json" (
echo Staff already configured. See README.md for access key rotation.
) else (
node scripts/staff.mjs operator admin
)
pause
