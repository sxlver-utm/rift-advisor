@echo off
title Rift Advisor
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js is not installed: https://nodejs.org & pause & exit /b 1)
start "" http://localhost:5177
node --max-old-space-size=128 --max-semi-space-size=4 server.js
pause
