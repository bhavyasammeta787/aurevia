@echo off
setlocal
cd /d "%~dp0"
node -e "process.exit(Number(process.versions.node.split('.')[0])>=22 ? 0 : 1)" >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 24 from https://nodejs.org/ and reopen this file.
  pause
  exit /b 1
)
node start.mjs --open
if errorlevel 1 pause
