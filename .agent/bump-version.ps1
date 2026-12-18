<#
.SYNOPSIS
    Deterministic single-command version bumper for Notchiey.
.DESCRIPTION
    Updates version numbers across Tauri, Cargo, npm, Control Center, version.json,
    GitHub release workflow defaults, docs, and Notchiey website in one pass (BOM-free UTF-8),
    avoiding manual multi-file AI edits.
.EXAMPLE
    .\.agent\bump-version.ps1 -Version "3.1.2" -Notes "Update v3.1.2: ..."
#>
param(
    [Parameter(Mandatory = $true)]
    [ValidatePattern('^\d+\.\d+\.\d+$')]
    [string]$Version,

    [string]$OldVersion = "",
    [string]$Notes = "",
    [string]$SizeLabel = ""
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$utf8NoBom = [System.Text.UTF8Encoding]::new($false)

# Auto-detect current version from src-tauri/tauri.conf.json if -OldVersion omitted
$tauriConfPath = Join-Path $root "src-tauri\tauri.conf.json"
if ([string]::IsNullOrWhiteSpace($OldVersion)) {
    $conf = Get-Content $tauriConfPath -Raw | ConvertFrom-Json
    $OldVersion = $conf.version
}

if ($OldVersion -eq $Version) {
    Write-Host "Version is already $Version."
    exit 0
}

Write-Host "Bumping Notchiey: v$OldVersion -> v$Version"

function Replace-InFile([string]$RelPath, [scriptblock]$Transform) {
    $full = Join-Path $root $RelPath
    if (-not (Test-Path $full)) {
        Write-Warning "Skipped missing file: $RelPath"
        return
    }
    $orig = [System.IO.File]::ReadAllText($full, $utf8NoBom)
    $updated = & $Transform $orig
    if ($updated -ne $orig) {
        [System.IO.File]::WriteAllText($full, $updated, $utf8NoBom)
        Write-Host "  Updated $RelPath"
    } else {
        Write-Host "  No change in $RelPath"
    }
}

$escOld = [regex]::Escape($OldVersion)

Replace-InFile "src-tauri\tauri.conf.json" { param($s) $s -replace """version""\s*:\s*""$escOld""", """version"": ""$Version""" }
Replace-InFile "src-tauri\msix\Package.appxmanifest" { param($s) $s -replace "(?<=\s)Version=""$escOld\.0""", "Version=""$Version.0""" }
Replace-InFile "src-tauri\Cargo.toml" { param($s) $s -replace "version\s*=\s*""$escOld""", "version = ""$Version""" }
Replace-InFile "package.json" { param($s) $s -replace """version""\s*:\s*""$escOld""", """version"": ""$Version""" }
Replace-InFile "src\control.html" { param($s) $s -replace "v$escOld", "v$Version" }
Replace-InFile "src\control\main.js" { param($s) $s -replace "appVersion\s*=\s*""$escOld""", "appVersion = ""$Version""" }
Replace-InFile ".github\workflows\release.yml" { param($s) $s -replace "v$escOld", "v$Version" }
Replace-InFile "README.md" { param($s) $s -replace $escOld, $Version }
Replace-InFile "WHY_NOTCHIEY.md" { param($s) $s -replace $escOld, $Version }
Replace-InFile "Notchiey website\app.js" { param($s) $s -replace $escOld, $Version }

$today = (Get-Date).ToString("MMM d, yyyy", [System.Globalization.CultureInfo]::InvariantCulture)
Replace-InFile "Notchiey website\index.html" {
    param($s)
    $out = $s -replace $escOld, $Version
    $metaPattern = 'Latest version v' + [regex]::Escape($Version) + ' &middot; [^<]+</div>'
    if (-not [string]::IsNullOrWhiteSpace($SizeLabel)) {
        $out = [regex]::Replace($out, $metaPattern, "Latest version v$Version &middot; $today &middot; $SizeLabel</div>")
    }
    return $out
}

# Update version.json cleanly via JSON round-trip
$verJsonPath = Join-Path $root "version.json"
if (Test-Path $verJsonPath) {
    $vj = Get-Content $verJsonPath -Raw | ConvertFrom-Json
    $vj.latest_version = $Version
    $vj.store_latest_version = $Version
    if (-not [string]::IsNullOrWhiteSpace($Notes)) {
        $vj.release_notes = $Notes
    }
    [System.IO.File]::WriteAllText($verJsonPath, (($vj | ConvertTo-Json -Depth 4) + "`n"), $utf8NoBom)
    Write-Host "  Updated version.json"
}

Write-Host "`nDone! Remember to add a v$Version entry to CHANGELOG.md and release highlights in README.md / release.yml."
