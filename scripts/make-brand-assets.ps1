param(
  [string]$Root = 'C:\Users\liao-\Desktop\RenScope'
)

Add-Type -AssemblyName System.Drawing

$source = (Get-ChildItem -LiteralPath $Root -Filter '*.jpeg' | Select-Object -First 1).FullName
if (-not $source) { throw 'jpeg source not found' }

$assetDir = Join-Path $Root 'apps\web\src\assets'
if (-not (Test-Path -LiteralPath $assetDir)) {
  New-Item -ItemType Directory -Path $assetDir | Out-Null
}

$src = [System.Drawing.Bitmap]::FromFile($source)

# Crop the upper emblem (ink strokes + 观壬 + red seal), drop the bottom wordmark.
$crop = New-Object System.Drawing.Rectangle 140, 36, 736, 736

function Resize-Square([System.Drawing.Bitmap]$bmp, [int]$size, [string]$outPath) {
  $dst = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($dst)
  $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $rect = New-Object System.Drawing.Rectangle 0, 0, $size, $size
  $g.DrawImage($bmp, $rect, $crop, [System.Drawing.GraphicsUnit]::Pixel)
  $g.Dispose()
  $dst.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $dst.Dispose()
}

$headerPath = Join-Path $assetDir 'brand-mark.png'
$favPath = Join-Path (Split-Path $assetDir -Parent) 'brand-favicon-64.png'
Resize-Square $src 160 $headerPath
Resize-Square $src 64 $favPath
$src.Dispose()

Get-Item $headerPath, $favPath | Select-Object Name, Length
