# Rift Advisor uninstaller (run via DEZINSTALEAZA.bat): stops the app, removes the shortcuts and, after confirmation, the app folder.
param([string]$InstallDir = (Join-Path $env:LOCALAPPDATA 'RiftAdvisor'))
$ErrorActionPreference = 'SilentlyContinue'
Write-Host "`n  Rift Advisor - dezinstalare`n" -ForegroundColor Yellow
Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -like '*server.js*--idle-exit*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
foreach ($dir in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))) {
  $lnk = Join-Path $dir 'Rift Advisor.lnk'
  if (Test-Path $lnk) { Remove-Item $lnk -Force; Write-Host "Sters: $lnk" }
}
if (Test-Path $InstallDir) {
  $answer = Read-Host "Stergi si folderul aplicatiei ($InstallDir), inclusiv meciurile salvate? (da/nu)"
  if ($answer -match '^(d|da|y|yes)$') {
    Remove-Item -Recurse -Force $InstallDir
    Write-Host 'Folder sters.' -ForegroundColor Green
  } else {
    Write-Host 'Folderul a fost pastrat.'
  }
}
Write-Host "`n  Gata.`n" -ForegroundColor Green
