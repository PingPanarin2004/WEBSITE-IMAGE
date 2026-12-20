$ErrorActionPreference = 'Stop'
$xampp = 'C:\xampp'
$public = Join-Path $PSScriptRoot 'web'
$site = Join-Path $xampp 'htdocs\photosort'
if (!(Test-Path -LiteralPath $site)) {
    New-Item -ItemType Junction -Path $site -Target $public | Out-Null
}
$link = Get-Item -LiteralPath $site
if ($link.LinkType -ne 'Junction' -or $link.Target -notcontains $public) {
    throw "Existing path $site does not point to $public. No files were replaced."
}

function Start-PhotoSortService($binary, $arguments) {
    $exe = Join-Path $xampp $binary
    $name = [IO.Path]::GetFileNameWithoutExtension($exe)
    if (!(Get-Process -Name $name -ErrorAction SilentlyContinue | Where-Object Path -eq $exe)) {
        Start-Process -FilePath $exe -WorkingDirectory $xampp -ArgumentList $arguments -WindowStyle Hidden
    }
}
Start-PhotoSortService 'apache\bin\httpd.exe' '-f C:/xampp/apache/conf/httpd.conf'
Start-PhotoSortService 'mysql\bin\mysqld.exe' '--defaults-file=C:/xampp/mysql/bin/my.ini --standalone'

$url = 'http://127.0.0.1/photosort/'
for ($attempt = 0; $attempt -lt 20; $attempt++) {
    Start-Sleep -Milliseconds 500
    try {
        $page = Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 2
        if ($page.Content -match '<title>PhotoSort') { break }
    } catch { continue }
}
if ($attempt -eq 20) { throw "Check Apache on port 80 and $url" }
Write-Host "PhotoSort ready at $url"
& "$xampp\php\php.exe" "$PSScriptRoot\setup-mysql.php"
if ($LASTEXITCODE -ne 0) { throw 'MySQL setup failed. The landing page still works.' }
