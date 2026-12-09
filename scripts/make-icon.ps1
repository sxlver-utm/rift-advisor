# Renders assets/logo.svg (and logo-small.svg for 16-24 px) into assets/rift-advisor.ico and public/icon-256.png.
# Uses Microsoft Edge in headless mode as the SVG renderer (ships with Windows 10/11).
# Usage:  powershell -ExecutionPolicy Bypass -File scripts\make-icon.ps1
$ErrorActionPreference = 'Stop'
$app = Split-Path -Parent $PSScriptRoot
$assets = Join-Path $app 'assets'
$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw 'Microsoft Edge was not found; it is needed to render the SVG logo.' }

$tmp = Join-Path ([IO.Path]::GetTempPath()) ("rift-icon-" + [guid]::NewGuid())
New-Item -ItemType Directory $tmp | Out-Null
function Render-Svg([string]$svg) {
  $name = [IO.Path]::GetFileNameWithoutExtension($svg)
  $html = Join-Path $tmp "$name.html"
  $png = Join-Path $tmp "$name.png"
  $uri = ([Uri]$svg).AbsoluteUri
  Set-Content -Encoding utf8 $html "<html><body style='margin:0;background:transparent'><img src='$uri' width='512' height='512' style='display:block'></body></html>"
  # Start-Process: Edge logs harmless lines to stderr, which would stop the script under ErrorActionPreference=Stop
  $args = @('--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', '--default-background-color=00000000',
    "`"--user-data-dir=$tmp\profile`"", '--window-size=512,512', "`"--screenshot=$png`"", ([Uri]$html).AbsoluteUri)
  Start-Process -FilePath $edge -ArgumentList $args -Wait -WindowStyle Hidden
  for ($i = 0; $i -lt 50 -and -not (Test-Path $png); $i++) { Start-Sleep -Milliseconds 100 }
  if (-not (Test-Path $png)) { throw "Edge did not render $svg" }
  return $png
}

Add-Type -AssemblyName System.Drawing
function Resize-Png([string]$src, [int]$size) {
  $img = [System.Drawing.Image]::FromFile($src)
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = 'HighQualityBicubic'; $g.PixelOffsetMode = 'HighQuality'; $g.SmoothingMode = 'AntiAlias'
  $g.Clear([System.Drawing.Color]::Transparent)
  $g.DrawImage($img, 0, 0, $size, $size)
  $g.Dispose(); $img.Dispose()
  $ms = New-Object System.IO.MemoryStream
  $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  return ,$ms.ToArray()
}

try {
  $big = Render-Svg (Join-Path $assets 'logo.svg')
  $small = Render-Svg (Join-Path $assets 'logo-small.svg')
  $sizes = 16, 24, 32, 48, 64, 128, 256
  $pngs = $sizes | ForEach-Object { ,(Resize-Png $(if ($_ -le 24) { $small } else { $big }) $_) }

  $ico = Join-Path $assets 'rift-advisor.ico'
  $fs = [System.IO.File]::Create($ico)
  $w = New-Object System.IO.BinaryWriter $fs
  $w.Write([uint16]0); $w.Write([uint16]1); $w.Write([uint16]$sizes.Count)
  $offset = 6 + 16 * $sizes.Count
  for ($k = 0; $k -lt $sizes.Count; $k++) {
    $s = $sizes[$k]; $len = $pngs[$k].Length
    $b = [byte]$(if ($s -ge 256) { 0 } else { $s })
    $w.Write($b); $w.Write($b); $w.Write([byte]0); $w.Write([byte]0); $w.Write([uint16]1); $w.Write([uint16]32)
    $w.Write([uint32]$len); $w.Write([uint32]$offset); $offset += $len
  }
  foreach ($p in $pngs) { $w.Write($p) }
  $w.Close()
  [System.IO.File]::WriteAllBytes((Join-Path $app 'public\icon-256.png'), $pngs[-1])
  Copy-Item (Join-Path $assets 'logo.svg') (Join-Path $app 'public\logo.svg') -Force
  Write-Host "Icon written: $ico"
} finally {
  Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
}
