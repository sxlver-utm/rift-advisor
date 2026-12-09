# Creates the Rift Advisor icon and a Desktop + Start Menu shortcut.
# Usage:  powershell -ExecutionPolicy Bypass -File scripts\install-desktop.ps1
$ErrorActionPreference = 'Stop'
$app = Split-Path -Parent $PSScriptRoot
$assets = Join-Path $app 'assets'
New-Item -ItemType Directory -Force $assets | Out-Null
$ico = Join-Path $assets 'rift-advisor.ico'

if (-not (Get-Command node -ErrorAction SilentlyContinue) -and -not (Test-Path (Join-Path $app 'node-path.txt'))) { throw 'Node.js is not installed (https://nodejs.org).' }

# --- the icon ships in assets/ (made by scripts/make-icon.ps1 from assets/logo.svg); the drawing below is only a fallback
if (-not (Test-Path $ico)) {
Add-Type -AssemblyName System.Drawing
function New-LogoPng([int]$size) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.Clear([System.Drawing.Color]::Transparent)
  $r = [int]($size * 0.22)
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $path.AddArc(0, 0, $r, $r, 180, 90); $path.AddArc($size - $r - 1, 0, $r, $r, 270, 90)
  $path.AddArc($size - $r - 1, $size - $r - 1, $r, $r, 0, 90); $path.AddArc(0, $size - $r - 1, $r, $r, 90, 90); $path.CloseFigure()
  $bg = New-Object System.Drawing.Drawing2D.LinearGradientBrush ([System.Drawing.Point]::new(0, 0)), ([System.Drawing.Point]::new(0, $size)), ([System.Drawing.Color]::FromArgb(255, 30, 43, 69)), ([System.Drawing.Color]::FromArgb(255, 13, 20, 36))
  $g.FillPath($bg, $path)
  $c = $size / 2
  $o = $size * 0.36; $i = $size * 0.15
  $outer = [System.Drawing.PointF[]]@([System.Drawing.PointF]::new($c, $c - $o), [System.Drawing.PointF]::new($c + $o, $c), [System.Drawing.PointF]::new($c, $c + $o), [System.Drawing.PointF]::new($c - $o, $c))
  $inner = [System.Drawing.PointF[]]@([System.Drawing.PointF]::new($c, $c - $i), [System.Drawing.PointF]::new($c + $i, $c), [System.Drawing.PointF]::new($c, $c + $i), [System.Drawing.PointF]::new($c - $i, $c))
  $pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(255, 200, 164, 90)), ([float]($size * 0.07))
  $pen.LineJoin = 'Round'
  $g.DrawPolygon($pen, $outer)
  $g.FillPolygon((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 56, 201, 180))), $inner)
  $g.Dispose()
  $ms = New-Object System.IO.MemoryStream
  $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  return ,$ms.ToArray()
}
$sizes = 16, 24, 32, 48, 64, 128, 256
$pngs = $sizes | ForEach-Object { ,(New-LogoPng $_) }
$fs = [System.IO.File]::Create($ico)
$w = New-Object System.IO.BinaryWriter $fs
$w.Write([uint16]0); $w.Write([uint16]1); $w.Write([uint16]$sizes.Count)
$offset = 6 + 16 * $sizes.Count
for ($k = 0; $k -lt $sizes.Count; $k++) {
  $s = $sizes[$k]; $len = $pngs[$k].Length
  $w.Write([byte]($(if ($s -ge 256) { 0 } else { $s }))); $w.Write([byte]($(if ($s -ge 256) { 0 } else { $s })))
  $w.Write([byte]0); $w.Write([byte]0); $w.Write([uint16]1); $w.Write([uint16]32)
  $w.Write([uint32]$len); $w.Write([uint32]$offset); $offset += $len
}
foreach ($p in $pngs) { $w.Write($p) }
$w.Close()
[System.IO.File]::WriteAllBytes((Join-Path $app 'public\icon-256.png'), $pngs[-1])

}

# --- shortcuts
$shell = New-Object -ComObject WScript.Shell
$targets = @([Environment]::GetFolderPath('Desktop'), (Join-Path ([Environment]::GetFolderPath('Programs')) ''))
foreach ($dir in $targets) {
  $lnk = $shell.CreateShortcut((Join-Path $dir 'Rift Advisor.lnk'))
  $lnk.TargetPath = Join-Path $env:WINDIR 'System32\wscript.exe'
  $lnk.Arguments = '"' + (Join-Path $app 'scripts\launch.vbs') + '"'
  $lnk.WorkingDirectory = $app
  $lnk.IconLocation = "$ico,0"
  $lnk.Description = 'Rift Advisor - League of Legends builds and game insights'
  $lnk.Save()
  Write-Host "Shortcut created: $(Join-Path $dir 'Rift Advisor.lnk')"
}
# Explorer caches shortcut icons by path: ask it to reload so a new logo shows up right away
try { Start-Process -FilePath (Join-Path $env:WINDIR 'System32\ie4uinit.exe') -ArgumentList '-show' -WindowStyle Hidden -Wait } catch {}
Write-Host 'Done. Double-click "Rift Advisor" on your Desktop.'
