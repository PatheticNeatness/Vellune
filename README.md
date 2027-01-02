# Vellune for Windows

![Vellune icon](src/icon.png)

Vellune is the Windows x64 desktop music player built on **.NET 10**. Local playback and Apple Music share one library and queue. Version 0.8.1 fixes Native FairPlay **Sign in again**: the newly authenticated Apple ID now becomes the active native account, and an already-running native player is stopped and reset so playback uses the new account. This release includes the 0.8.0 migration from legacy .NET Framework 4.x to **.NET 10 (`net10.0-windows`)** with `System.Text.Json`, HTTP/2 + TLS 1.3 `SocketsHttpHandler`, `HighDpiMode.PerMonitorV2`, and single-file publishing; artwork loading fixes across Home, playlists, and tracks; and the floating mini-player's repositioned audio quality badge.

## High-fidelity Apple Music & Takt-style features

- **Apple Music Home (`Listen Now` & Charts)** — top-left **Home** button opens a Takt-style Home feed featuring personalized Listen Now recommendation shelves, a #1 Top Chart hero card, Top Songs / Top Albums / Top Playlists (with "See all" chart views), Recently Played tracks, and your Library Playlists, all disk-cached with a Sync button showing the last synchronization date/time.
- **Floating mini-player & fully scrollable sidebar** — the entire left navigation menu and playlists scroll together while **Settings** stays pinned at the bottom; the bottom mini-player floats as a rounded artwork-tinted card that slides out cleanly while scrolling and springs back smoothly after scrolling settles (toggleable in **Settings → Appearance & Player**).
- **Takt-style Synchronization (`SyncCoordinator` & `RefreshMerge`)** — task-scoped synchronization with an inline progress bar, artwork URL reconciliation to prevent cover flicker, memoized playlist track-count & cover backfill, and explicit **Sync** buttons showing the exact last sync date and time on Home, Library, Songs, Playlists, Albums, and Artists.
- **Full-screen Now Playing & animated synced lyrics** — click the floating player bar or its lyrics/expand buttons to open a full-screen Now Playing overlay (with optional `F11` window fullscreen). It extracts an OKLab palette from the track's cover art into an animated ambient mesh backdrop, renders an expressive wavy or glow seek bar, and switches smoothly into time-synced lyrics (Apple Music TTML `syllable-lyrics` / `lyrics` with LRCLIB fallback and local `.lrc` support) with Takt's progressive distance-blur effect and automatic unblur while scrolling manually.
- **Dedicated Settings interface** — organized into **Account & Region** (Apple Music web session status, storefront selector, live subscription verification, session date, and Native FairPlay account info), **Audio & Sound Quality** (separate streaming and download quality selectors, download quality badges, WASAPI output device, bit-perfect exclusive mode, and Classic/Aurora sound engines), **Downloads & Storage** (`Music\Vellune` folder management and cache statistics/clearing), **Appearance & Player** (accent colors, artwork backdrop & animation toggles, lyrics blur toggle, progress bar styles, bottom bar tint), and **About & Trust**.
- **Unified Library & Songs menu** — browse **Library** (`Songs`, `Albums`, `Artists`, `Playlists` tabs) with `All`, `Downloaded`, `Apple Music`, and `Local files` filter chips, sorting, and quick links in the sidebar.
- **Album View & Artist View** — rich Takt-style detail screens with blurred artwork hero headers, audio trait badges (`Hi-Res Lossless`, `Lossless`, `Dolby Atmos`), multi-disc tracklists, **Show complete album** catalog expansion, circular Artist heroes with **Top Songs**, paginated **All Songs**, **Albums & Singles** carousel/grid toggle, and expandable **About Artist** biographies.
- **Download indicators everywhere & offline-first playback** — track rows across Library, Playlists, Albums, Artists, Search, and Queue show live download progress rings, downloaded check badges with optional codec/sample-rate tags (e.g. `ALAC 24b/96k`), and 1-click download actions; playlist and album headers show collection download progress and **Download all**. Playing a downloaded song automatically plays the offline ALAC file.
- **Persistent disk caching** — synced Apple Music songs, playlists, per-playlist tracklists, albums, artists, lyrics, and cover art are cached atomically on disk (`cache/`, `artcache/`, `apple-library.json`) so startup and navigation paint instantaneously without re-downloading every time. Startup silently verifies the web session without hijacking your view.
- **Music folder downloads (`Music\Vellune`)** — offline Apple Music ALAC `.m4a` downloads are organized into `%USERPROFILE%\Music\Vellune\<Artist>\<Album>\<Title>.m4a` by default (customizable in **Settings → Downloads & Storage**).
- **Classic and Aurora sound engines** — Vellune's Windows implementations of Takt's two sound-enhancement engines (**Classic** 5-band EQ + presets/tone controls; **Aurora** adaptive dynamics, stereo width, styles, and 10-band EQ), with live updates and Compare Dry A/B toggle. Bit-perfect exclusive WASAPI bypasses DSP at 100% digital volume.
- **Apple Music web sign-in & Native FairPlay** — sign in via Apple's web login for library/catalog/lyrics (stored via Windows DPAPI), and sign in to Native FairPlay (2FA supported) for on-device Lossless/Hi-Res ALAC decryption through the bundled `amcore-hiro-go` helper. **Sign in again** in Account & Region reopens either sign-in procedure even when already signed in; the Apple web reauthentication path opens a fresh login page without removing the saved session until a new login succeeds.

An Apple Music subscription, available catalog renditions, and a compatible output device are still required. Apple can deliver a lower tier than requested; Vellune reports the delivered format in the **Audio Quality & Signal Path** inspector instead of assuming the requested one. Downloaded tracks are for your own offline listening under Apple's terms, not DRM-free redistribution.

## Download

[Download Vellune 0.8.1 for Windows x64](https://github.com/PatheticNeatness/Vellune/releases/latest/download/Vellune-0.8.1-Windows-x64.zip). Extract the entire archive and run `Vellune.exe`. Keep `VelluneHelper.exe`, `WebView2Loader.dll`, and the readme beside it. Requires [.NET 10 Desktop Runtime (x64)](https://dotnet.microsoft.com/download/dotnet/10.0) and [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/).

## Startup and WebView2

Vellune is single-instance and embeds a Windows 10/11 application manifest (`asInvoker`, `PerMonitorV2` DPI awareness, long-path awareness). Launching it while it is already open activates the existing window instead of contending for the WebView2 user-data folder. If the main `Web` profile is locked by an older process, Vellune retries briefly and falls back to `WebFallback` or `WebTemporary-*`.

Vellune stores app metadata, caches, settings, WebView2 profile, and native FairPlay state in `%LOCALAPPDATA%\SonoraWindows` (with portable `VelluneData` / `%TEMP%\VelluneData` fallback, or `VELLUNE_DATA_DIR`). Downloaded audio files are stored in `%USERPROFILE%\Music\Vellune` by default.

## Windows SmartScreen and Defender

Vellune embeds a standard Windows application manifest and full assembly metadata, but **Windows Defender SmartScreen runs before an executable starts** and checks for a publicly trusted **Authenticode code-signing certificate** with SmartScreen reputation whenever a file carries Mark-of-the-Web (downloaded from the internet). No code change inside an unsigned `.exe` can disable SmartScreen.

For a permanent release-grade fix, both `Vellune.exe` and `VelluneHelper.exe` must be signed with a publicly trusted code-signing certificate and RFC 3161 timestamp — for example:
- **Microsoft Artifact Signing (Trusted Signing)** (fast SmartScreen trust via Microsoft's CA)
- **SignPath Foundation** (free publicly trusted code-signing for eligible open-source projects)
- A paid **OV / EV Authenticode code-signing certificate**

```powershell
$env:VELLUNE_SIGN_THUMBPRINT = '<certificate thumbprint>'
.\src\build-helper.ps1
.\src\build.ps1
Remove-Item Env:VELLUNE_SIGN_THUMBPRINT
```

`build.ps1` calls `src\sign.ps1` automatically when a signing certificate is configured. See [Releasing Vellune](RELEASING.md) and `.github/workflows/release.yml` for automated signed GitHub Releases.

For a trusted unsigned ZIP you downloaded directly, right-click the ZIP → **Properties → Unblock** (or `Unblock-File`) before extracting, or choose **More info → Run anyway** on first launch. Do not disable Windows Defender.

## Build from source

From this directory in Windows PowerShell, with the [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0) and Edge WebView2 Runtime installed:

```powershell
.\src\restore.ps1
.\src\build-helper.ps1    # Go 1.27.5 or newer; optional when keeping helper from a release ZIP
.\src\build.ps1           # Add -SelfContained to bundle the .NET 10 runtime
.\Vellune.exe
```

`restore.ps1` and `build.ps1` use `dotnet restore` and `dotnet publish` on `src/Vellune.csproj` (`net10.0-windows`, single-file x64). See [setup, limitations and licenses](README.txt) and [third-party notices](THIRD-PARTY-NOTICES.md). The native helper is built from the AGPL-3.0 `amcore-hiro-go` project bundled under `src/native/amcore-hiro-go`.
