$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$root = Split-Path $PSScriptRoot -Parent
$versionSource = Get-Content (Join-Path $PSScriptRoot 'Version.cs') -Raw
$match = [regex]::Match($versionSource, 'AssemblyVersion\("(\d+\.\d+\.\d+)\.0"\)')
if (!$match.Success) { throw 'Could not read the version from src\Version.cs.' }
$version = $match.Groups[1].Value

$names = @(
    'Vellune.exe',
    'VelluneHelper.exe',
    'WebView2Loader.dll',
    'README.txt',
    'README.md',
    'RELEASING.md',
    'THIRD-PARTY-NOTICES.md',
    'TagLib-LICENSE.txt',
    'WebView2-LICENSE.txt',
    'WebView2-NOTICE.txt'
)
$paths = @()
$seen = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)
foreach ($name in $names) {
    $path = Join-Path $root $name
    if (!(Test-Path -LiteralPath $path)) { throw "Missing release file: $path" }
    if ($seen.Add($path)) { $paths += $path }
}

# Include any additional native runtime binaries if published with -SelfContained
$publishDir = Join-Path $PSScriptRoot 'bin\publish-win-x64'
if (Test-Path -LiteralPath $publishDir) {
    foreach ($item in (Get-ChildItem -LiteralPath $publishDir -File | Where-Object { $_.Extension -ne '.xml' })) {
        $rootCopy = Join-Path $root $item.Name
        if ((Test-Path -LiteralPath $rootCopy) -and $seen.Add($rootCopy)) {
            $paths += $rootCopy
        }
    }
}

$zip = Join-Path $root ("Vellune-$version-Windows-x64.zip")
if (Test-Path -LiteralPath $zip) { Remove-Item -LiteralPath $zip -Force }
Compress-Archive -LiteralPath $paths -DestinationPath $zip -CompressionLevel Optimal
$hash = (Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash.ToLowerInvariant()
$checksum = Join-Path $root ("Vellune-$version-Windows-x64.zip.sha256")
"$hash  Vellune-$version-Windows-x64.zip" | Set-Content -LiteralPath $checksum -Encoding ascii
Write-Host "Built $zip"
Write-Host "SHA256 $hash"
