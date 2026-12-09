# Rift Advisor installer (run via INSTALEAZA.bat).
#  1. installs Node.js LTS automatically if it is missing (winget, the official Windows package manager)
#  2. copies the app to %LOCALAPPDATA%\RiftAdvisor (an update keeps your data/ folder)
#  3. creates the Desktop + Start Menu shortcuts and starts the app
param(
  [string]$InstallDir = (Join-Path $env:LOCALAPPDATA 'RiftAdvisor'),
  [switch]$NoShortcuts,
  [switch]$NoLaunch,
  [switch]$NoStop   # used by the auto-updater, which stops the app itself
)
$ErrorActionPreference = 'Stop'
$src = Split-Path -Parent $PSScriptRoot
function Say($msg, $color = 'Gray') { Write-Host $msg -ForegroundColor $color }

Say "`n  Rift Advisor - instalare`n" 'Yellow'

# ---------- 1. Node.js
function Find-Node {
  $cmd = Get-Command node -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  foreach ($p in @("$env:ProgramFiles\nodejs\node.exe", "${env:ProgramFiles(x86)}\nodejs\node.exe", "$env:LOCALAPPDATA\Programs\nodejs\node.exe")) {
    if (Test-Path $p) { return $p }
  }
  return $null
}
function Node-Major($exe) {
  try { return [int]((& $exe -v).TrimStart('v').Split('.')[0]) } catch { return 0 }
}

$node = Find-Node
if (-not $node -or (Node-Major $node) -lt 20) {
  Say '[1/3] Node.js lipseste (sau e prea vechi) - il instalez automat...' 'Cyan'
  if (Get-Command winget -ErrorAction SilentlyContinue) {
    winget install --id OpenJS.NodeJS.LTS -e --silent --accept-package-agreements --accept-source-agreements | Out-Host
    $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
    $node = Find-Node
  }
  if (-not $node -or (Node-Major $node) -lt 20) {
    Say 'Nu am putut instala Node.js automat. Se deschide pagina de descarcare:' 'Red'
    Say 'instaleaza versiunea "LTS", apoi ruleaza din nou INSTALEAZA.bat.' 'Red'
    Start-Process 'https://nodejs.org/en/download'
    exit 1
  }
}
Say "[1/3] Node.js gasit: $node ($(& $node -v))" 'Green'

# ---------- 2. copy the app
Say "[2/3] Copiez aplicatia in $InstallDir ..." 'Cyan'
New-Item -ItemType Directory -Force $InstallDir | Out-Null
# stop a running copy (started by the shortcut) so its files can be replaced
$running = $false
if (-not $NoStop) { try { Invoke-RestMethod -TimeoutSec 2 'http://localhost:5177/api/status' | Out-Null; $running = $true } catch {} }
if ($running) {
  Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -like '*server.js*--idle-exit*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Start-Sleep -Milliseconds 800
}
if ((Resolve-Path $src).Path -ne (Resolve-Path $InstallDir).Path) {
  # /MIR keeps the destination identical to the package, but never touches data\ (your games and cache)
  robocopy $src $InstallDir /MIR /XD data dist .git .claude node_modules /XF INSTALEAZA.bat DEZINSTALEAZA.bat /NFL /NDL /NJH /NJS /NP | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "Copierea a esuat (robocopy $LASTEXITCODE)" }
}
# The release zip ships a config.json; a copy of the GitHub source ("Source code" zip or git clone) has none.
# Write the same one, so the copy updates itself and keeps coachless.gg off by default.
$cfg = Join-Path $InstallDir 'config.json'
if (-not (Test-Path $cfg)) {
  $repo = $null
  try { $repo = (Get-Content -Raw (Join-Path $src 'release.json') | ConvertFrom-Json).repo } catch {}
  $json = '{ "coachlessDefault": false, "updateRepo": ' + $(if ($repo) { '"' + $repo + '"' } else { 'null' }) + ' }'
  [IO.File]::WriteAllText($cfg, $json)
}
Set-Content -Path (Join-Path $InstallDir 'node-path.txt') -Value $node -Encoding ASCII
New-Item -ItemType Directory -Force (Join-Path $InstallDir 'data') | Out-Null
Say '[2/3] Gata.' 'Green'

# ---------- 3. shortcuts + start
if (-not $NoShortcuts) {
  Say '[3/3] Creez iconitele (Desktop + Start Menu)...' 'Cyan'
  & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $InstallDir 'scripts\install-desktop.ps1') | Out-Host
}
if (-not $NoLaunch) {
  Say "`n  Pornesc Rift Advisor..." 'Yellow'
  Start-Process (Join-Path $env:WINDIR 'System32\wscript.exe') -ArgumentList ('"' + (Join-Path $InstallDir 'scripts\launch.vbs') + '"')
}
Say "`n  Instalare terminata. De acum il deschizi din iconita 'Rift Advisor' de pe Desktop.`n" 'Green'
exit 0
