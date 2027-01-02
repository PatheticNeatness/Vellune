param(
    [switch]$SelfContained,
    [switch]$SkipHelperCheck,
    [string]$Dotnet
)

$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$root = Split-Path $PSScriptRoot -Parent

if (!$SkipHelperCheck -and !(Test-Path (Join-Path $root 'VelluneHelper.exe'))) {
    throw 'VelluneHelper.exe is missing. Run .\src\build-helper.ps1 (Go 1.27.5+) or keep the helper from the release ZIP beside Vellune.exe.'
}

if (!$Dotnet) {
    $Dotnet = if ($env:VELLUNE_DOTNET) { $env:VELLUNE_DOTNET } else { 'dotnet' }
}
if (!(Get-Command $Dotnet -ErrorAction SilentlyContinue)) {
    throw 'The .NET 10 SDK (dotnet) is required to build Vellune. Install it from https://dotnet.microsoft.com/download/dotnet/10.0'
}

$publishDir = Join-Path $PSScriptRoot 'bin\publish-win-x64'
if (Test-Path -LiteralPath $publishDir) { Remove-Item -LiteralPath $publishDir -Recurse -Force }

$scValue = if ($SelfContained) { 'true' } else { 'false' }
& $Dotnet publish (Join-Path $PSScriptRoot 'Vellune.csproj') `
    -c Release `
    -r win-x64 `
    -p:SelfContained=$scValue `
    -p:PublishSingleFile=true `
    -o $publishDir
if ($LASTEXITCODE) { throw 'Compilation failed.' }

# Clean up legacy .NET Framework side-by-side managed DLLs and stray XML/runtimes if present
foreach ($legacy in @('Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll', 'Microsoft.Web.WebView2.Core.xml', 'Microsoft.Web.WebView2.WinForms.xml', 'TagLibSharp.dll', 'Vellune.dll', 'Vellune.deps.json', 'Vellune.runtimeconfig.json')) {
    $legacyPath = Join-Path $root $legacy
    if (Test-Path -LiteralPath $legacyPath) { Remove-Item -LiteralPath $legacyPath -Force }
}
$staleRuntimes = Join-Path $root 'runtimes'
if (Test-Path -LiteralPath $staleRuntimes) { Remove-Item -LiteralPath $staleRuntimes -Recurse -Force }

Get-ChildItem -LiteralPath $publishDir -File | Where-Object { $_.Extension -ne '.xml' } | ForEach-Object {
    Copy-Item -LiteralPath $_.FullName -Destination (Join-Path $root $_.Name) -Force
}
if ($env:VELLUNE_SIGN_THUMBPRINT -or $env:VELLUNE_SIGN_PFX) {
    & (Join-Path $PSScriptRoot 'sign.ps1')
}
