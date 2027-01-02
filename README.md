# Vellune for Windows

![Vellune icon](src/icon.png)

Vellune is the Windows x64 desktop music player. Local playback and Apple Music share one library and queue. Version 0.6.1 keeps the app header and bottom player fixed while the main page and left playlist list scroll independently, and includes Apple Music web sign-in, Classic and Aurora sound engines, native FairPlay lossless and Hi-Res lossless playback, and offline downloads.

## High-fidelity Apple Music

- **Apple Music web sign-in** — open Apple's own `music.apple.com` login page inside Vellune and sign in with your Apple ID, including two-factor authentication. No Apple Developer account or developer token is needed. Vellune keeps the session's `media-user-token` together with the public developer JWT that the web player ships, using Windows DPAPI; your password stays on Apple's page.
- **Library, playlists, and catalog search** — Vellune calls Apple's web-player API through the bundled helper with that web session. The helper discovers and refreshes the public web-player JWT. This is the same web-session approach used by Takt. Apple Music playlists appear in the left sidebar and on the Apple Music page.
- **Fixed bottom player and Now Playing** — the music player stays at the bottom of the window at all times. Click its track pane, or the Now Playing button in its right-hand controls, to open the dedicated screen with large artwork, title, artist, album, seek, transport controls, delivered quality, and the active sound engine. Apple Music metadata is cached locally so the queue, last track, songs, and playlists return immediately at startup while the web session and library refresh.
- **Independent scrolling** — only the main page/playlist song list and the left playlist list scroll. The header, sidebar navigation, and bottom music player remain visible.
- **Lossless and Hi-Res Lossless** — requests ALAC up to 24-bit / 192 kHz through the bundled `amcore-hiro-go` engine also used by Takt. The actual delivered format is shown in **Sound & quality**.
- **Classic and Aurora sound engines** — Vellune's Windows implementations of Takt's two sound-enhancement approaches. **Classic** provides EQ presets, effect strength, bass and clarity tone controls, and a five-band EQ. **Aurora** provides style presets, intensity, fullness/bass, vocal presence, stereo width, detail, adaptive dynamics, and a 10-band EQ. Compare dry bypasses processing for A/B listening. Apple Music and downloaded ALAC use the native DSP path; local files use Web Audio. Bit-perfect playback bypasses both.
- **Shared or bit-perfect output** — choose the Windows default, or a named exclusive WASAPI endpoint. Bit-perfect playback runs at the source rate and depth with unity gain and no DSP; Vellune fixes the digital volume at 100% while it is active. Use a shared output for Classic/Aurora processing.
- **Offline downloads** — right-click an Apple Music track and choose **Download Lossless** or **Download Hi-Res Lossless**. Completed downloads appear in **Downloads**, stay in your local library, and play offline through the native audio path.
- **Native FairPlay playback** — Apple Music playback and downloads use the native helper. Sign in to FairPlay separately with your Apple ID and two-factor authentication; if it is not signed in, Vellune prompts for that sign-in instead of falling back to another player.

An Apple Music subscription, available catalog renditions, and a compatible output device are still required. Apple can deliver a lower tier than requested; Vellune reports the delivered format instead of assuming the requested one. Shared WASAPI may resample audio to the Windows mix format — use bit-perfect with a named device for an exact digital path. Bit-perfect requires stereo lossless ALAC at 16 or 24 bits and an endpoint that accepts the source rate.

Downloads are decrypted ALAC `.m4a` files under the active data folder's `downloads` directory (normally `%LOCALAPPDATA%\SonoraWindows`). The native Apple session lives under its `native` directory; keep that profile private. The cached Apple library snapshot is `apple-library.json` in the active data folder and contains track and playlist metadata, not audio. Downloaded tracks are for your own offline listening under Apple's terms, not DRM-free redistribution.

## Download

[Download Vellune 0.6.1 for Windows x64](https://github.com/PatheticNeatness/Vellune/releases/latest/download/Vellune-0.6.1-Windows-x64.zip). Extract the entire archive and run `Vellune.exe`. Keep `VelluneHelper.exe`, the DLLs, and the readme beside it.

## Startup and WebView2

Vellune is single-instance. Launching it while it is already open activates the existing window instead of starting a second process. WebView2 requires exclusive use of its user-data folder; if the normal `Web` folder is still held by the older Sonora app, an old Vellune build, or a lingering WebView2 process, Vellune retries the profile and then starts with `WebFallback` or a temporary `WebTemporary-*` profile. For each attempt Vellune forces the Windows process variable `WEBVIEW2_USER_DATA_FOLDER` to that exact profile, so an inherited environment override cannot make every fallback reuse one locked folder. If that happens, the Apple Music web login may need to be reconnected. Your local library, downloads, native FairPlay session, and the main Web profile are not deleted.

Vellune normally stores data in `%LOCALAPPDATA%\SonoraWindows`. If that folder is not writable (for example, a portable or sandboxed launch), Vellune uses `VelluneData` beside `Vellune.exe`; `%TEMP%\VelluneData` is the final fallback. Set `VELLUNE_DATA_DIR` to choose an explicit location. The startup error dialog shows the active `crash.log` path, which includes the failing WebView2 stage, the profile, the runtime version, and any inherited `WEBVIEW2_USER_DATA_FOLDER`.

If the controller still fails, close other Vellune or Sonora windows, then repair or reinstall Microsoft Edge WebView2 Runtime and check that log. The log includes the installed runtime version, any inherited `WEBVIEW2_USER_DATA_FOLDER`, and the effective profile.

## Windows SmartScreen and Defender

Unsigned Windows executables can trigger **Windows protected your PC** / **Unknown publisher** or Microsoft Defender SmartScreen. This is a reputation warning, not proof of malware. Both `Vellune.exe` and `VelluneHelper.exe` must be Authenticode-signed with a publicly trusted code-signing certificate and timestamp for a release-grade fix. A brand-new certificate may still need time to build SmartScreen reputation; EV code-signing certificates generally give the best first-run experience.

```powershell
$env:VELLUNE_SIGN_THUMBPRINT = '<certificate thumbprint>'
.\src\build-helper.ps1
.\src\build.ps1
Remove-Item Env:VELLUNE_SIGN_THUMBPRINT
```

`build.ps1` calls `src\sign.ps1` automatically when a signing certificate is configured. See [Releasing Vellune](RELEASING.md) for PFX signing, timestamp options, verification, and release steps. Never commit a PFX file or its password.

The repository also includes a tag-triggered signed-release workflow in `.github/workflows/release.yml`. It builds, signs, verifies, packages, and publishes only when the repository secrets `WINDOWS_CODESIGN_PFX_BASE64` and `WINDOWS_CODESIGN_PFX_PASSWORD` are configured. Without those secrets it fails rather than publishing an unsigned release.

If you trust an unsigned local build and want to test it, choose **More info → Run anyway** in the SmartScreen prompt. For a downloaded archive with Mark-of-the-Web, **Properties → Unblock** on the ZIP before extraction may also avoid an Explorer-launch warning. This is only a workaround; do not disable Defender or add broad folder exclusions. If Defender names a specific detection, submit the file, hash, and detection name to [Microsoft Security Intelligence](https://www.microsoft.com/en-us/wdsi/filesubmission) as a possible false positive.

## Build from source

From this directory in Windows PowerShell, with .NET Framework 4.8 and Edge WebView2 Runtime installed:

```powershell
.\src\restore.ps1
.\src\build-helper.ps1    # Go 1.27.5 or newer; optional when restoring a release ZIP
.\src\build.ps1
.\Vellune.exe
```

`build-helper.ps1` builds `VelluneHelper.exe` from the bundled helper source. Set `VELLUNE_GO` to a Go executable path if `go` is not on `PATH`. The release ZIP includes the compiled helper. If PowerShell script execution is disabled, run the same scripts with `powershell.exe -NoProfile -ExecutionPolicy Bypass -File <script>`. Signing is opt-in until a trusted certificate is configured; see [Releasing Vellune](RELEASING.md).

The restore script verifies packages by SHA-256. See [setup, limitations and licenses](README.txt) and [third-party notices](THIRD-PARTY-NOTICES.md). Vellune reuses the Sonora Windows profile, so close the older app before starting Vellune.

The native helper is built from the AGPL-3.0 `amcore-hiro-go` project. Its complete source is bundled under `src/native/amcore-hiro-go`; [the native helper notes](src/native/README.md) describe the Vellune-specific command and build.
