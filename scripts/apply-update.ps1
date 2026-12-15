# Applies a downloaded Rift Advisor update safely (started by the app, runs hidden).
# Order: unpack + validate  ->  back up current app  ->  stop app  ->  install  ->  start new version  ->  health check.
# Any failure restores the backup and starts the previous version again. Outcome goes to data\update\result.json.
# Parameters come from params.json next to this script (written by the app), or from the command line.
param(
  [string]$Root,
  [string]$Zip,
  [string]$NewVersion,
  [string]$OldVersion,
  [int]$ServerPid = 0,
  [int]$Port = 5177
)
$ErrorActionPreference = 'Stop'
$paramsFile = Join-Path $PSScriptRoot 'params.json'
if (-not $Root -and (Test-Path $paramsFile)) {
  $p = Get-Content $paramsFile -Raw -Encoding UTF8 | ConvertFrom-Json
  $Root = $p.root; $Zip = $p.zip; $NewVersion = $p.newVersion; $OldVersion = $p.oldVersion; $ServerPid = [int]$p.serverPid; $Port = [int]$p.port
}
# Run an external program and judge it only by its exit code. (In Windows PowerShell 5.1, any stderr
# output of a native program becomes a terminating error when $ErrorActionPreference is 'Stop'.)
function Invoke-Native([scriptblock]$cmd) {
  $prev = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try { $out = & $cmd 2>&1 | ForEach-Object { "$_" }; return @{ code = $LASTEXITCODE; out = $out } }
  finally { $ErrorActionPreference = $prev }
}
# started through a one-time scheduled task: remove the task now (it already did its job; fine if it is gone)
[void](Invoke-Native { schtasks.exe /Delete /TN 'RiftAdvisorUpdate' /F })
$dir = Join-Path $Root 'data\update'
$ext = Join-Path $dir 'extracted'
$backup = Join-Path $dir 'backup'
$log = Join-Path $dir 'update.log'
$status = "http://127.0.0.1:$Port/api/status"
$deadline = (Get-Date).AddMinutes(5)   # watchdog: the whole update may take at most 5 minutes

function Log($m) { Add-Content -Path $log -Value ("{0} {1}" -f (Get-Date -Format s), $m) -Encoding UTF8 }
function Write-Result($ok, $msg) {
  @{ ok = $ok; version = $NewVersion; from = $OldVersion; message = "$msg"; at = (Get-Date).ToString('o') } | ConvertTo-Json | Set-Content -Path (Join-Path $dir 'result.json') -Encoding UTF8
}
# A fresh connection per check with hard timeouts. (Invoke-RestMethod in Windows PowerShell 5.1 reuses
# keep-alive connections and can hang forever once the old server is gone.)
function Get-AppVersion {
  try {
    $req = [System.Net.HttpWebRequest]::Create($status)
    $req.KeepAlive = $false
    $req.Timeout = 2000
    $req.ReadWriteTimeout = 2000
    $req.Proxy = $null
    $res = $req.GetResponse()
    try {
      $reader = New-Object System.IO.StreamReader($res.GetResponseStream())
      return ($reader.ReadToEnd() | ConvertFrom-Json).appVersion
    } finally { $res.Close() }
  } catch { return $null }
}
function Assert-Time { if ((Get-Date) -gt $deadline) { throw 'update took too long (watchdog)' } }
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
  $until = (Get-Date).AddSeconds($seconds)
  while ((Get-Date) -lt $until) {
    if ((Get-AppVersion) -eq $version) { return $true }
    Start-Sleep -Milliseconds 500
  }
  return $false
}
function Copy-Tree($from, $to) {
  $r = Invoke-Native { robocopy $from $to /MIR /XD data dist .git node_modules /NFL /NDL /NJH /NJS /NP }
  if ($r.code -ge 8) { throw "robocopy failed ($($r.code))" }  # robocopy: 0-7 = success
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
  $chk = Invoke-Native { & $node --check (Join-Path $pkg.FullName 'server.js') }
  if ($chk.code -ne 0) { throw "new server.js does not compile: $($chk.out -join ' ')" }

  Log 'package ok'

  # 2. back up the current version (your data folder is never touched)
  Copy-Tree $Root $backup
  Log 'backup ok'
  Assert-Time

  # 3. stop, install, start
  Stop-App
  $touched = $true
  Log 'app stopped'
  $inst = Invoke-Native { & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $pkg.FullName 'scripts\install.ps1') -InstallDir $Root -NoShortcuts -NoLaunch -NoStop }
  $inst.out | Where-Object { $_.Trim() } | ForEach-Object { Log "  install: $($_.Trim())" }
  if ($inst.code -ne 0) { throw "installer failed (exit $($inst.code))" }
  Assert-Time
  Start-App
  Log 'new version started'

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
