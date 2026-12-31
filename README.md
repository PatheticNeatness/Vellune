# Vellune for Windows

![Vellune icon](src/icon.png)

Vellune is the Windows x64 desktop music player. Local playback and Apple Music share one library and queue. Version 0.4 adds native FairPlay lossless and Hi-Res lossless playback and offline downloads.

## High-fidelity Apple Music

- **Native FairPlay sign-in** — a separate Apple ID + two-factor sign-in for Apple's native endpoints. MusicKit remains responsible for your library, playlists, and catalog search.
- **Lossless and Hi-Res Lossless** — requests ALAC up to 24-bit / 192 kHz through the bundled `amcore-hiro-go` engine also used by Takt. The actual delivered format is shown in **Audio quality**.
- **Shared or bit-perfect output** — choose the Windows default, or a named exclusive WASAPI endpoint. Bit-perfect playback runs at the source rate and depth with unity gain and no DSP; Vellune fixes the digital volume at 100% while it is active.
- **Offline downloads** — right-click an Apple Music track and choose **Download Lossless** or **Download Hi-Res Lossless**. Completed downloads appear in **Downloads**, stay in your local library, and play offline through the native audio path.
- **MusicKit fallback** — when native FairPlay is not signed in, Apple Music playback uses MusicKit at High quality (AAC 256 kbps). Lossless and Hi-Res choices require the native sign-in.

An Apple Music subscription, available catalog renditions, and a compatible output device are still required. Apple can deliver a lower tier than requested; Vellune reports the delivered format instead of assuming the requested one. Shared WASAPI may resample audio to the Windows mix format — use bit-perfect with a named device for an exact digital path. Bit-perfect requires stereo lossless ALAC at 16 or 24 bits and an endpoint that accepts the source rate.

Downloads are decrypted ALAC `.m4a` files under `%LOCALAPPDATA%\SonoraWindows\downloads`. The native Apple session lives under `%LOCALAPPDATA%\SonoraWindows\native`; keep that profile private. Downloaded tracks are for your own offline listening under Apple's terms, not DRM-free redistribution.

## Download

[Download Vellune 0.4 for Windows x64](https://github.com/PatheticNeatness/Vellune/releases/latest/download/Vellune-0.4-Windows-x64.zip). Extract the entire archive and run `Vellune.exe`. Keep `VelluneHelper.exe`, the DLLs, and the readme beside it.

## Build from source

From this directory in Windows PowerShell, with .NET Framework 4.8 and Edge WebView2 Runtime installed:

```powershell
.\src\restore.ps1
.\src\build-helper.ps1    # Go 1.27.5 or newer; optional when restoring a release ZIP
.\src\build.ps1
.\Vellune.exe
```

`build-helper.ps1` builds `VelluneHelper.exe` from the bundled helper source. Set `VELLUNE_GO` to a Go executable path if `go` is not on `PATH`. The release ZIP includes the compiled helper. If PowerShell script execution is disabled, run the same scripts with `powershell.exe -NoProfile -ExecutionPolicy Bypass -File <script>`.

The restore script verifies packages by SHA-256. See [setup, limitations and licenses](README.txt) and [third-party notices](THIRD-PARTY-NOTICES.md). Vellune reuses the Sonora Windows profile, so close the older app before starting Vellune.

The native helper is built from the AGPL-3.0 `amcore-hiro-go` project. Its complete source is bundled under `src/native/amcore-hiro-go`; [the native helper notes](src/native/README.md) describe the Vellune-specific command and build.
