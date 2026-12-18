<#
.SYNOPSIS
    Builds an unsigned Microsoft Store MSIX package for Notchiey.
.DESCRIPTION
    Stages the compiled release binary (src-tauri/target/release/notchiey.exe),
    generates all required Store & Taskbar tile assets cleanly from src-tauri/icons/logo.png,
    validates & packs with Windows SDK MakeAppx.exe into
    src-tauri/target/release/bundle/msix/Notchiey_<Version>.0_x64.msix.
    Leave the output UNSIGNED for Microsoft Partner Center uploads (Microsoft Store signs it).
#>
param(
    [string]$Version = "",
    [switch]$SkipBuild = $false
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$conf = Get-Content (Join-Path $root "src-tauri\tauri.conf.json") -Raw | ConvertFrom-Json
if ([string]::IsNullOrWhiteSpace($Version)) {
    $Version = $conf.version
}
$msixVersion = if ($Version -match '^\d+\.\d+\.\d+\.\d+$') { $Version } else { "$Version.0" }

$tauriDir = Join-Path $root "src-tauri"
if (-not $SkipBuild) {
    Write-Host "Building Store-clean release binary (--no-default-features --features store)..."
    $prevTauriCfg = $env:TAURI_CONFIG
    $env:TAURI_CONFIG = '{"bundle":{"createUpdaterArtifacts":false},"plugins":{"updater":null}}'
    Push-Location $tauriDir
    try {
        & cargo build --release --no-default-features --features store
        if ($LASTEXITCODE -ne 0) {
            throw "Store cargo build failed with exit code $LASTEXITCODE"
        }
    } finally {
        $env:TAURI_CONFIG = $prevTauriCfg
        Pop-Location
    }
}

$exePath = Join-Path $tauriDir "target\release\notchiey.exe"
if (-not (Test-Path $exePath)) {
    throw "Release binary not found at $exePath. Run 'cargo build --release' (or 'pnpm tauri build') first."
}

$makeAppx = Get-ChildItem "C:\Program Files (x86)\Windows Kits\10\bin\*\x64\makeappx.exe" -ErrorAction SilentlyContinue |
    Sort-Object FullName -Descending | Select-Object -First 1
if (-not $makeAppx) {
    throw "Windows SDK makeappx.exe was not found under C:\Program Files (x86)\Windows Kits\10\bin\*\x64\."
}

$manifestSrc = Join-Path $root "src-tauri\msix\Package.appxmanifest"
$logoSrc = Join-Path $root "src-tauri\icons\logo.png"
if (-not (Test-Path $logoSrc)) {
    $logoSrc = Join-Path $root "src-tauri\icons\icon.png"
}

$bundleDir = Join-Path $root "src-tauri\target\release\bundle\msix"
$stageDir = Join-Path $bundleDir "stage"
if (Test-Path $stageDir) {
    Remove-Item $stageDir -Recurse -Force
}
$assetsDir = Join-Path $stageDir "Assets"
New-Item -ItemType Directory -Path $assetsDir -Force | Out-Null

function New-SizedLogo([string]$SrcFile, [string]$DestFile, [int]$W, [int]$H, [bool]$DarkCanvas = $false) {
    $srcImg = [System.Drawing.Image]::FromFile($SrcFile)
    $bmp = New-Object System.Drawing.Bitmap($W, $H, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality

    if ($DarkCanvas) {
        $bgBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 16, 18, 24))
        $g.FillRectangle($bgBrush, 0, 0, $W, $H)
        $bgBrush.Dispose()
    } else {
        $g.Clear([System.Drawing.Color]::Transparent)
    }

    $side = [int]([Math]::Min($W, $H) * $(if ($W -ne $H) { 0.72 } else { 0.90 }))
    $x = [int](($W - $side) / 2)
    $y = [int](($H - $side) / 2)
    $g.DrawImage($srcImg, $x, $y, $side, $side)
    $bmp.Save($DestFile, [System.Drawing.Imaging.ImageFormat]::Png)

    $g.Dispose()
    $bmp.Dispose()
    $srcImg.Dispose()
}

Write-Host "Staging Store MSIX assets for Notchiey v$msixVersion..."
Copy-Item $exePath (Join-Path $stageDir "notchiey.exe") -Force

$utf8NoBom = [System.Text.UTF8Encoding]::new($false)
$manifestXml = [System.IO.File]::ReadAllText($manifestSrc, $utf8NoBom)
$manifestXml = [regex]::Replace($manifestXml, '(?<=\s)Version="\d+\.\d+\.\d+\.\d+"', "Version=""$msixVersion""")
[System.IO.File]::WriteAllText((Join-Path $stageDir "AppxManifest.xml"), $manifestXml, $utf8NoBom)

# Generate all Store tiles and unplated Taskbar/Start sizes cleanly from logo.png
New-SizedLogo $logoSrc (Join-Path $assetsDir "StoreLogo.png") 50 50 $false
New-SizedLogo $logoSrc (Join-Path $assetsDir "Square44x44Logo.png") 44 44 $false
New-SizedLogo $logoSrc (Join-Path $assetsDir "Square71x71Logo.png") 71 71 $false
New-SizedLogo $logoSrc (Join-Path $assetsDir "Square150x150Logo.png") 150 150 $false
New-SizedLogo $logoSrc (Join-Path $assetsDir "Wide310x150Logo.png") 310 150 $true
New-SizedLogo $logoSrc (Join-Path $assetsDir "Square310x310Logo.png") 310 310 $false

foreach ($sz in @(16, 24, 32, 48, 256)) {
    New-SizedLogo $logoSrc (Join-Path $assetsDir "Square44x44Logo.targetsize-$sz.png") $sz $sz $false
    New-SizedLogo $logoSrc (Join-Path $assetsDir "Square44x44Logo.altform-unplated_targetsize-$sz.png") $sz $sz $false
}

$makePri = Join-Path $makeAppx.DirectoryName "makepri.exe"
if (Test-Path $makePri) {
    $priCfg = Join-Path $bundleDir "priconfig.xml"
    $priOut = Join-Path $stageDir "resources.pri"
    & $makePri createconfig /cf $priCfg /dq en-US /o | Out-Null
    & $makePri new /pr $stageDir /cf $priCfg /mn (Join-Path $stageDir "AppxManifest.xml") /of $priOut /o
    if ($LASTEXITCODE -ne 0) {
        throw "makepri.exe failed with exit code $LASTEXITCODE"
    }
    Remove-Item $priCfg -Force -ErrorAction SilentlyContinue
}

$outMsix = Join-Path $bundleDir "Notchiey_${msixVersion}_x64.msix"
if (Test-Path $outMsix) {
    Remove-Item $outMsix -Force
}

Write-Host "Packing unsigned MSIX via $($makeAppx.FullName)..."
& $makeAppx.FullName pack /v /o /d $stageDir /p $outMsix
if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
}

$sizeMB = [Math]::Round(((Get-Item $outMsix).Length / 1MB), 2)
Write-Host "`nMSIX Ready (unsigned for Partner Center upload): $outMsix ($sizeMB MB)"
