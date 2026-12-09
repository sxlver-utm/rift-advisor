@echo off
rem Opens Rift Advisor in its own app window (same as the Desktop icon). For a full install with icons, run INSTALEAZA.bat.
cd /d "%~dp0"
where node >nul 2>nul || if not exist node-path.txt (echo Node.js nu e instalat. Ruleaza INSTALEAZA.bat. & pause & exit /b 1)
start "" wscript "%~dp0scripts\launch.vbs"
