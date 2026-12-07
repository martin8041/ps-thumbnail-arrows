# Copies "Thumbnail Arrows.jsx" into every installed Photoshop's Presets\Scripts
# folder so it shows up under File > Scripts. Restart Photoshop afterwards.
$src = Join-Path $PSScriptRoot "Thumbnail Arrows.jsx"

$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $admin) {
    Start-Process powershell -Verb RunAs -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`""
    exit
}

$targets = Get-ChildItem "C:\Program Files\Adobe" -Directory -Filter "Adobe Photoshop*" |
    ForEach-Object { Join-Path $_.FullName "Presets\Scripts" } | Where-Object { Test-Path $_ }
foreach ($t in $targets) {
    Copy-Item $src $t -Force
    Write-Host "Installed -> $t"
}
if (-not $targets) { Write-Host "No Photoshop Scripts folder found." }
Write-Host "Restart Photoshop, then use File > Scripts > Thumbnail Arrows."
Read-Host "Press Enter to close"
