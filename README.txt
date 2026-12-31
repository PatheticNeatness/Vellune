VELLUNE FOR WINDOWS    |    Desktop preview 0.3    |    Windows x64

Extract the entire ZIP to a writable folder and open Vellune.exe. Keep the DLLs
next to it. This unsigned preview uses .NET Framework 4.8 and Microsoft Edge
WebView2 Runtime. If the runtime is missing, install it from Microsoft:
https://developer.microsoft.com/microsoft-edge/webview2/

APPLE MUSIC SETUP
Open Apple Music > Connect Apple Music. This preview requires a developer
token issued for Apple Music API / MusicKit, plus a subscriber account.
The token is a signed JWT. Generate it in your own developer environment.
https://developer.apple.com/documentation/applemusicapi/generating-developer-tokens
Never paste a private signing key, Apple password or Music User Token into
the developer token field. The SDK runs at https://kit.sonora.invalid
inside WebView2. Check any token origin restrictions against this origin.
The app saves your developer token via Windows DPAPI for your Windows user.
Sign in through Apple and authorize MusicKit. Use Reconnect on later launches.
Use Replace developer token after expiry. Disconnect forgets the developer
token and requests MusicKit sign-out. WebView2 may retain Apple login cookies.

The C# client reads songs and playlists through the Apple Music API. Open
a playlist to retrieve its songs. Sync library refreshes both lists. Songs,
Albums and Artists combine local music with your Apple library. Enter in
the search box runs a catalog song search (first 25); typing filters the
current view. Queue controls are shared. Cloud metadata is loaded per session.
Favorites and playlist edits are local only. Apple IDs in local lists may be
unavailable until the source library or playlist is loaded again.

PROTECTED AUDIO
Playback uses MusicKit JS in its own WebView2 component, without embedding
the Apple Music website. It requests MusicKit HIGH (256 kbps in the SDK
tested). Actual bitrate and playback eligibility depend on Apple and the
runtime. No native Windows FairPlay, Apple lossless, offline Apple downloads,
or Aurora processing. Local EQ cannot process protected tracks. Songs without
a matching Apple catalog ID may be unavailable.
Tested SDK loading, local playback, and simulated library/transport events.
Subscriber authorization, live sync and protected playback remain unverified.

LOCAL PLAYER
Use Add music to import files or a folder including subfolders. The player
references your originals. Re-import after adding tracks or changing tags.
Missing tracks can be removed with the three-dot menu. Removing a song from
the library leaves the original audio file alone. Playback format support
depends on WebView2 and Windows codecs. Use unprotected audio files.

Click a song to play. Right-click for playlist and queue actions. Use the
plus next to Playlists to create a list. Click the title at bottom left for
lyrics. Put a matching UTF-8 LRC file beside the track before import (for
example Track.lrc beside Track.flac). Embedded plain lyrics are also read.
Click the sliders at top right for local EQ. The queue icon is by the volume
control. Minimize to keep playing. Closing the window stops the app.

Space toggles playback. Ctrl + Left / Right skips tracks. Ctrl + K searches.
Settings, file references, artwork and web profile are under
%LOCALAPPDATA%\SonoraWindows. This legacy folder preserves Sonora settings. Use one instance at a time.

BUILD
The src directory contains the desktop source and icon. From a Windows
PowerShell prompt run .\src\restore.ps1 and then .\src\build.ps1 with the app closed. The build uses
the installed .NET Framework compiler and the adjacent redistributables.
This is an independent desktop implementation inspired by
https://github.com/PatheticNeatness/Takt

Microsoft.Web.WebView2 1.0.2903.40 (net462, win-x64 loader) is distributed
under the included WebView2 license and notices.
TagLibSharp 2.3.0 (net462) is an unmodified, replaceable LGPL 2.1 library.
See TagLib-LICENSE.txt. Source and build instructions:
https://github.com/mono/taglib-sharp
https://www.nuget.org/packages/TagLibSharp/2.3.0
No audio files, account information or test profiles are distributed.


