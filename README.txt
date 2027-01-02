VELLUNE FOR WINDOWS    |    Desktop 0.8.4    |    Windows x64

Extract the entire ZIP to a writable folder and open Vellune.exe. Keep
VelluneHelper.exe and WebView2Loader.dll next to it. This build uses .NET 10
Desktop Runtime (x64) and Microsoft Edge WebView2 Runtime. If either runtime
is missing, install it from Microsoft:
https://dotnet.microsoft.com/download/dotnet/10.0
https://developer.microsoft.com/microsoft-edge/webview2/

WHAT IS NEW IN 0.8.4
- Replaced heavy clip-path transition with a crisp, GPU-composited transform
  and reduced-resolution mesh canvas for snappy 60+ fps full-screen player
  maximize/minimize animations.
- Fixed clicking Play on a track restored at startup: pressing Play now starts
  playback cleanly (or queues auto-start with a clear connecting notice while
  Apple Music/FairPlay finishes initializing).
- Added hover Play/Pause overlay icons on track artwork (and track numbers on
  album tracklists).
- Maximizing the player now triggers by double-clicking anywhere on the
  mini-player area or clicking the dedicated maximize button on the right.
- Fixed Apple Music syllable-TTML lyrics timestamp parsing (reading child
  <span> begin/end timestamps) and made clicking any synced lyric line seek
  reliably and start/resume playback immediately.
- Fixed seeking in the maximized player and native helper: eliminated bare
  "internal" errors, stopped non-fatal warnings from dropping live progress
  updates, debounced scrub input, queued seeks made while loading, and added
  immediate position updates on seek.
- Fixed online Apple Music Play/Pause button desynchronization via strict
  serial filtering, immediate helper state emissions on pause/resume/seek,
  loading-state preservation, and brief command-lock debouncing.
- Moved audio quality badges in song lists directly beneath the artist name.

WHAT IS NEW IN 0.8.3
- Automatic startup session resume & library sync with live progress indicator:
  launching Vellune while signed in automatically verifies the saved Apple
  Music session (retrying transient startup failures), displays a live sync
  banner & progress bar instead of offering to connect, and syncs Home,
  Library, playlists, and Favorites automatically.
- Takt-style floating list jump controls (jump to currently playing song, top,
  or bottom) on scrollable playlists and song lists, tinted to match the
  mini-player and hiding smoothly during scroll.
- Smooth horizontal directional slide animations when switching between Library
  tabs (Songs, Albums, Artists, Playlists) without re-animating the header.
- Removed redundant Songs link from the top-left sidebar (Library opens Songs
  directly with song count badge) and removed unnecessary "Sign in again"
  buttons from Settings > Account & Region.
- Upgraded full-screen Synced Lyrics to 60fps damped scrolling with interpolated
  native playback timing and fluid easing/blur transitions.
- Upgraded full-screen Now Playing <-> mini-player transition to physically
  morph from and back into the floating mini-player's rounded bounding box.
- Redesigned Aurora 2.0 & 10-band Aurora EQ console in Settings > Audio with
  Aurora 1.0/2.0 switcher, Sound Profile chips, live logarithmic frequency
  response curve, auto-preamp readout, and vertical studio EQ faders.
- Bidirectional Apple Music Favorites synchronization via Apple's ratings API
  (GET/PUT/DELETE /v1/me/ratings/songs and library-songs), with cached loved
  state, filled pink heart icons, and synced Favorites view.
- Cleaner Takt-style inline audio quality chips & subtle downloaded icon on
  the artist subtitle line in song lists and playlists.

WHAT IS NEW IN 0.8.2
- Removed playlist row pagination so playlists load and render as a whole
  (using CSS content-visibility for smooth scrolling on large playlists).
- Fixed Settings category rail and card icon alignment.
- Fixed playlists and track lists reloading with a jump/slide animation when
  clicking a song to play: active row highlight, equalizer bars, and favorite
  state now update in-place without rebuilding the view DOM, and view-enter
  animations only run on actual route changes.
- Added a foldable/minimizable left navigation sidebar (toggle button in the
  sidebar header or Ctrl+B, persisted across restarts) with compact icon and
  playlist artwork rail and adaptive floating mini-player width.

WHAT IS NEW IN 0.8.1
- Fixed Native FairPlay Sign in again: after successful Apple ID / 2FA
  authentication, the newly signed-in account becomes the active default even
  when another native account already existed. Any running native player is
  stopped and reset so subsequent playback uses the newly authenticated account.

WHAT IS NEW IN 0.8.0
- Migrated Vellune from legacy .NET Framework 4.x to modern .NET 10
  (net10.0-windows) with SDK-style project src\Vellune.csproj, single-file
  x64 publishing, System.Text.Json (replacing legacy JavaScriptSerializer),
  SocketsHttpHandler with native HTTP/2 & TLS 1.3 + Brotli/GZip/Deflate, and
  native WinForms PerMonitorV2 high-DPI support.
- Fixed artwork loading across Apple Music Home, playlists, albums, artists,
  and songs: modern TLS 1.2/1.3 & HTTP/2 multiplexing on the disk-cached /img
  artwork proxy (and LRCLIB), Apple {c}/{f} artwork URL template expansion,
  *.apple.com / *.cdn-apple.com / *.icloud*.com cover host support, '+'-safe
  query decoding, image payload validation, and automatic direct-HTTPS
  fallback on <img> elements.
- Moved the floating mini-player's clickable audio quality badge directly
  beneath the artist name for a cleaner, more balanced footer layout.

WHAT IS NEW IN 0.7.2
- Account & Region now exposes Sign in again for both the Apple Music web
  session and Native FairPlay, even while signed in. The Apple Music path opens
  a fresh Apple login page and keeps the saved session until a new login
  succeeds; Native FairPlay reopens the Apple ID / 2FA sign-in dialog.

WHAT IS NEW IN 0.7.1
- Apple Music Home page with top-left Home button: personalized Listen Now
  shelves, #1 Top Chart hero card, Top Songs / Albums / Playlists (with See all
  chart screens), Recently Played, and Your Playlists.
- Floating Takt-style bottom mini-player with artwork mesh backdrop that hides
  smoothly while scrolling and springs back after scrolling stops (toggleable
  in Settings > Appearance & Player).
- Entire left menu (navigation + playlists) scrolls together while Settings
  stays fixed at the bottom.
- Takt-style SyncCoordinator + RefreshMerge reconciliation (stable artwork
  identities, memoized playlist track counts & cover backfill, live sync
  progress bar) with explicit Sync buttons showing the last sync date/time.
- Fixed multi-line button descriptions overflowing choice cards in Settings.

WHAT IS NEW IN 0.7.0
- Takt-inspired interface with unified Library menu (Songs, Albums, Artists,
  Playlists), download filter chips, Back/Forward history, and an ambient
  artwork-tinted bottom player bar.
- Full-screen Now Playing overlay (with F11 window fullscreen support), OKLab
  artwork mesh backdrop, expressive wavy/glow progress bar, slide-over Up Next
  queue, and animated switch to time-synced lyrics (Apple Music TTML + LRCLIB
  fallback + local .lrc) with progressive distance blur and automatic unblur
  while scrolling manually.
- Dedicated multi-section Settings page: Account & Region (Apple Music web
  session, storefront, subscription check, Native FairPlay status), Audio &
  Sound Quality (streaming + download quality, WASAPI output, bit-perfect,
  Classic & Aurora sound engines), Downloads & Storage, Appearance & Player,
  and About.
- Takt-style Album View (blurred artwork hero, audio trait pills, multi-disc
  tracks, Show complete album) and Artist View (circular hero, Top Songs,
  paginated All Songs, Albums grid/carousel toggle, expandable bio).
- Per-track and per-playlist/album download indicators with codec & sample rate
  badges, live circular download progress rings, Download All, and offline-first
  playback of downloaded ALAC files.
- Persistent multi-collection disk cache (cache\, artcache\, apple-library.json)
  so playlists, songs, albums, artists, lyrics, and cover thumbnails paint
  instantaneously across restarts without re-fetching every time.
- Downloads now save into your Windows Music folder under Music\Vellune\
  organized by Artist\Album\Title.m4a (customizable in Settings).
- Embedded Windows 10/11 application manifest (asInvoker, PerMonitorV2 DPI,
  longPathAware) and complete assembly metadata.

STARTUP AND WEBVIEW2 PROFILE
Vellune allows one running instance per Windows user. Launching Vellune again
activates the existing window instead of contending for the same WebView2
profile. If the main Web profile is locked, Vellune retries briefly and falls
back to WebFallback or WebTemporary-*.

App metadata, caches, settings, WebView2 profile and native Apple session live
under %LOCALAPPDATA%\SonoraWindows (or portable VelluneData / VELLUNE_DATA_DIR).
Offline downloaded music lives under %USERPROFILE%\Music\Vellune by default.

APPLE MUSIC SETUP & FAIRPLAY
Open Apple Music or Settings > Account & Region and connect your Apple Music
web session (tokens are stored via Windows DPAPI; passwords are never saved).
Sign in to Native FairPlay in Settings > Account & Region (2FA supported) to
enable on-device ALAC lossless streaming and offline downloads.

WINDOWS SMARTSCREEN / DEFENDER
Unsigned Windows executables downloaded from the internet trigger Windows
Defender SmartScreen ("Windows protected your PC") before the application runs.
Embedding an application manifest helps OS compatibility and DPI scaling, but
eliminating the SmartScreen warning requires signing Vellune.exe and
VelluneHelper.exe with a publicly trusted Authenticode certificate (Microsoft
Artifact Signing, SignPath Foundation for open-source projects, or an OV/EV
code-signing certificate) via src\sign.ps1 or .github\workflows\release.yml.
For a trusted ZIP downloaded directly, right-click the ZIP > Properties >
Unblock before extracting, or choose More info > Run anyway on first launch.

BUILD
From Windows PowerShell:

    .\src\restore.ps1
    .\src\build-helper.ps1
    .\src\build.ps1
    .\Vellune.exe

See README.md, RELEASING.md, and THIRD-PARTY-NOTICES.md for full build,
signing, and licensing details.
