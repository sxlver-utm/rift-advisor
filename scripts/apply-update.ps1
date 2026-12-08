# Applies a downloaded Rift Advisor update safely (started by the app, runs hidden).
# Order: unpack + validate  ->  back up current app  ->  stop app  ->  install  ->  start new version  ->  health check.
# Any failure restores the backup and starts the previous version again. Outcome goes to data\update\result.json.
param(
  [Parameter(Mandatory)][string]$Root,
  [Parameter(Mandatory)][string]$Zip,
  [Parameter(Mandatory)][string]$NewVersion,
  [Parameter(Mandatory)][string]$OldVersion,
  [int]$ServerPid = 0,
  [int]$Port = 5177
)
$ErrorActionPreference = 'Stop'
$dir = Join-Path $Root 'data\update'
$ext = Join-Path $dir 'extracted'
$backup = Join-Path $dir 'backup'
$log = Join-Path $dir 'update.log'
$status = "http://localhost:$Port/api/status"

function Log($m) { Add-Content -Path $log -Value ("{0} {1}" -f (Get-Date -Format s), $m) -Encoding UTF8 }
function Write-Result($ok, $msg) {
  @{ ok = $ok; version = $NewVersion; from = $OldVersion; message = "$msg"; at = (Get-Date).ToString('o') } | ConvertTo-Json | Set-Content -Path (Join-Path $dir 'result.json') -Encoding UTF8
}
function Get-AppVersion {
  try { return (Invoke-RestMethod -Uri $status -TimeoutSec 2).appVersion } catch { return $null }
}
function Stop-App {
  if ($ServerPid) { Stop-Process -Id $ServerPid -Force -ErrorAction SilentlyContinue }
  Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -like '*server.js*' -and $_.CommandLine -like '*--idle-exit*' } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  for ($i = 0; $i -lt 40 -and (Get-AppVersion); $i++) { Start-Sleep -Milliseconds 250 }
}
function Start-App {
  $node = Get-Content (Join-Path $Root 'node-path.txt') -ErrorAction SilentlyContinue | Select-Object -First 1
  if (-not $node -or -not (Test-Path $node)) { $node = 'node' }
  $env:PORT = "$Port"
  Start-Process -FilePath $node -ArgumentList '--max-old-space-size=128', '--max-semi-space-size=4', 'server.js', '--idle-exit' -WorkingDirectory $Root -WindowStyle Hidden `
    -RedirectStandardOutput (Join-Path $Root 'data\server.log') -RedirectStandardError (Join-Path $Root 'data\server.err.log')
}
function Wait-For($version, $seconds) {
  for ($i = 0; $i -lt ($seconds * 2); $i++) {
    if ((Get-AppVersion) -eq $version) { return $true }
    Start-Sleep -Milliseconds 500
  }
  return $false
}
function Copy-Tree($from, $to) {
  robocopy $from $to /MIR /XD data dist .git node_modules /NFL /NDL /NJH /NJS /NP | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "robocopy failed ($LASTEXITCODE)" }
}

$touched = $false
try {
  Log "update $OldVersion -> $NewVersion"
  # 1. unpack and validate while the current version keeps running
  Expand-Archive -Path $Zip -DestinationPath $ext -Force
  $pkg = Get-ChildItem $ext -Directory | Select-Object -First 1
  if (-not $pkg) { throw 'empty package' }
  foreach ($f in 'server.js', 'package.json', 'scripts\install.ps1', 'public\index.html', 'lib\meta.js') {
    if (-not (Test-Path (Join-Path $pkg.FullName $f))) { throw "package is missing $f" }
  }
  $pkgVersion = (Get-Content (Join-Path $pkg.FullName 'package.json') -Raw | ConvertFrom-Json).version
  if ($pkgVersion -ne $NewVersion) { throw "package version $pkgVersion does not match release $NewVersion" }
  $node = Get-Content (Join-Path $Root 'node-path.txt') -ErrorAction SilentlyContinue | Select-Object -First 1
  if (-not $node -or -not (Test-Path $node)) { $node = 'node' }
  & $node --check (Join-Path $pkg.FullName 'server.js')
  if ($LASTEXITCODE -ne 0) { throw 'new server.js does not compile' }

  # 2. back up the current version (your data folder is never touched)
  Copy-Tree $Root $backup
  Log 'backup ok'

  # 3. stop, install, start
  Stop-App
  $touched = $true
  & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $pkg.FullName 'scripts\install.ps1') -InstallDir $Root -NoShortcuts -NoLaunch -NoStop *>> $log
  if ($LASTEXITCODE -ne 0) { throw "installer failed (exit $LASTEXITCODE)" }
  Start-App

  # 4. the new version must answer within 30 seconds
  if (-not (Wait-For $NewVersion 30)) { throw 'the new version did not start' }
  Write-Result $true 'updated'
  Log 'update ok'
  Remove-Item -Recurse -Force $ext, $backup, $Zip -ErrorAction SilentlyContinue
}
catch {
  $err = "$_"
  Log "FAILED: $err"
  try {
    if ($touched -and (Test-Path (Join-Path $backup 'server.js'))) {
      Stop-App
      Copy-Tree $backup $Root
      Log 'rolled back to previous version'
    }
  } catch { Log "rollback error: $_" }
  if (-not (Get-AppVersion)) { Start-App; [void](Wait-For $OldVersion 30) }
  Write-Result $false $err
}
