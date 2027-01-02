param(
    [string]$Dotnet
)

$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

if (!$Dotnet) {
    $Dotnet = if ($env:VELLUNE_DOTNET) { $env:VELLUNE_DOTNET } else { 'dotnet' }
}
if (!(Get-Command $Dotnet -ErrorAction SilentlyContinue)) {
    throw 'The .NET 10 SDK (dotnet) is required to restore Vellune packages. Install it from https://dotnet.microsoft.com/download/dotnet/10.0'
}

& $Dotnet restore (Join-Path $PSScriptRoot 'Vellune.csproj') -r win-x64
if ($LASTEXITCODE) { throw 'Package restore failed.' }
