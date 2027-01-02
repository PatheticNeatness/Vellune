$ErrorActionPreference="Stop"
Set-Location $PSScriptRoot
if(!(Test-Path ..\VelluneHelper.exe)){throw "VelluneHelper.exe is missing. Run .\build-helper.ps1 (Go 1.27.5+) or keep the helper from the release ZIP beside Vellune.exe."}
& C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe /nologo /target:winexe /platform:x64 /optimize+ /win32icon:vellune.ico /win32manifest:vellune.manifest /out:..\Vellune.exe /resource:icon.png,icon.png /resource:index.html,index.html /resource:styles.css,styles.css /resource:music.js,music.js /resource:player.js,player.js /r:System.Web.Extensions.dll /r:..\Microsoft.Web.WebView2.Core.dll /r:..\Microsoft.Web.WebView2.WinForms.dll /r:..\TagLibSharp.dll /r:System.Net.Http.dll /r:System.Security.dll Vellune.cs Apple.cs Native.cs Version.cs
if($LASTEXITCODE){throw "Compilation failed"}
if($env:VELLUNE_SIGN_THUMBPRINT -or $env:VELLUNE_SIGN_PFX){& (Join-Path $PSScriptRoot 'sign.ps1')}
