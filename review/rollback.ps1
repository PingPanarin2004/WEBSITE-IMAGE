param([switch]$Restore)
$ErrorActionPreference = 'Stop'
$web = Join-Path (Split-Path -Parent $PSScriptRoot) 'web'
$manifest = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'redesign.json') -Raw | ConvertFrom-Json
$original = @('index.html','lab.html','js/main.js','js/city.js','js/tower-scene.js')
$added = @('js/atrium.js','studio.css')
foreach ($name in ($original + $added)) {
    $file = Join-Path $web $name
    if ((Get-FileHash -LiteralPath $file).Hash -ne ($manifest | Where-Object file -eq $name).hash) {
        throw "File changed since redesign. Review before restoring $name"
    }
    if ($name -in $original -and !(Test-Path -LiteralPath (Join-Path $PSScriptRoot "original/$name"))) {throw "Missing backup $name"}
}
if (!$Restore) { Write-Output 'Checked 7 files. Use -Restore to restore the original design.'; return }
$archive = Join-Path $PSScriptRoot ('reverted-' + (Get-Date -Format yyyyMMdd-HHmmss))
New-Item -ItemType Directory -Path (Join-Path $archive 'js') -Force | Out-Null
foreach ($name in $original) {
    Copy-Item -LiteralPath (Join-Path $web $name) -Destination (Join-Path $archive $name)
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot "original/$name") -Destination (Join-Path $web $name)
}
foreach ($name in $added) {
    Move-Item -LiteralPath (Join-Path $web $name) -Destination (Join-Path $archive $name)
}
Write-Output "Restored. Redesign archived in $archive"
