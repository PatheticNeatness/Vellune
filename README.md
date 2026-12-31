# Vellune for Windows

![Vellune icon](src/icon.png)

Vellune is the Windows x64 desktop preview of the music player. Local playback and Apple Music share a library view and queue. Apple Music requires a developer token and subscriber authorization. Protected playback and live sync are unverified. Apple lossless playback is unavailable.

## Download

[Download Vellune for Windows x64](https://github.com/PatheticNeatness/Vellune/releases/latest/download/Vellune-0.3-Windows-x64.zip). Extract the entire archive and run Vellune.exe. Keep the DLLs beside it.

## Build from source

From this directory in Windows PowerShell, with .NET Framework 4.8 and Edge WebView2 Runtime installed, run

    .\src\restore.ps1
    .\src\build.ps1
    .\Vellune.exe

The restore script verifies the two NuGet packages by SHA-256. See [setup, limitations and licenses](README.txt). Vellune reuses the Sonora Windows profile. Close the older app before starting Vellune.

