$ErrorActionPreference="Stop"
Set-Location $PSScriptRoot
& C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe /nologo /target:winexe /platform:x64 /optimize+ /win32icon:vellune.ico /out:..\Vellune.exe /resource:icon.png,icon.png /resource:index.html,index.html /r:System.Web.Extensions.dll /r:..\Microsoft.Web.WebView2.Core.dll /r:..\Microsoft.Web.WebView2.WinForms.dll /r:..\TagLibSharp.dll /r:System.Net.Http.dll /r:System.Security.dll /resource:music.js,music.js /resource:kit.html,kit.html Vellune.cs Apple.cs Version.cs
if($LASTEXITCODE){throw "Compilation failed"}



