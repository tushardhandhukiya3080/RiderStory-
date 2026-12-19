@echo off
cd /d "%~dp0"
set "PATH=%CD%\runtime;%PATH%"
if not exist node_modules\next call npm.cmd ci
call node scripts/local-auth.mjs
pause
