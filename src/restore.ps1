$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$cache = Join-Path $root '.packages'
New-Item -ItemType Directory -Force $cache | Out-Null
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
function Restore-VellunePackage($id,$version,$hash,$files) {
    $package = "$id.$version"
    $zip = Join-Path $cache "$package.zip"
    if (!(Test-Path $zip)) {
        Invoke-WebRequest -UseBasicParsing "https://api.nuget.org/v3-flatcontainer/$id/$version/$package.nupkg" -OutFile $zip
    }
    if ((Get-FileHash $zip).Hash -ne $hash) { throw "Unexpected package hash for $package" }
    $folder = Join-Path $cache $package
    Expand-Archive -LiteralPath $zip -DestinationPath $folder -Force
    foreach ($file in $files) { Copy-Item (Join-Path $folder $file) $root -Force }
}
Restore-VellunePackage 'microsoft.web.webview2' '1.0.2903.40' 'EF128016DD1E51C59178C827ED5B8AA3322C57AFA8675D930F8109505542AD74' @(
    'lib/net462/Microsoft.Web.WebView2.Core.dll'
    'lib/net462/Microsoft.Web.WebView2.WinForms.dll'
    'runtimes/win-x64/native/WebView2Loader.dll'
)
Restore-VellunePackage 'taglibsharp' '2.3.0' '3C3F5B55988F69E0BC84DC760FEB8351FEF4D5C09A322D88462E683D334DFBFC' @('lib/net462/TagLibSharp.dll')
