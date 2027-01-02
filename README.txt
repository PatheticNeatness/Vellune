VELLUNE FOR WINDOWS    |    Desktop 0.6.1    |    Windows x64

Extract the entire ZIP to a writable folder and open Vellune.exe. Keep
VelluneHelper.exe and the DLLs next to it. This build uses .NET Framework
4.8 and Microsoft Edge WebView2 Runtime. If the WebView2 runtime is missing,
install it from Microsoft:
https://developer.microsoft.com/microsoft-edge/webview2/

STARTUP AND WEBVIEW2 PROFILE
Vellune allows one running instance per Windows user. Launching Vellune again
activates the existing window instead of contending for the same WebView2
profile. If the main Web profile is still in use by the older Sonora app, an
old Vellune build or a lingering WebView2 process, Vellune retries it briefly
and then uses WebFallback or a temporary WebTemporary-* profile so the app can
start. For every attempt Vellune forces the Windows process environment
variable WEBVIEW2_USER_DATA_FOLDER to that exact folder. This prevents an
inherited WebView2 environment override from forcing every fallback back onto
the same locked profile. If you see the "fallback profile" notice, reconnect
Apple Music if needed. The main Web profile, local library, downloads
and native FairPlay session are preserved. Close the older app to return to the
normal profile.
Vellune normally stores its library, settings, WebView2 profile and native Apple
session under %LOCALAPPDATA%\SonoraWindows. If that folder is not writable (for
example a portable or sandboxed launch), Vellune uses the VelluneData folder
beside Vellune.exe; %TEMP%\VelluneData is the final fallback. You can set
VELLUNE_DATA_DIR to force a specific data folder. Startup failures are recorded
in crash.log inside the active data folder, and the error dialog shows its exact
path.
If startup still fails, close other Vellune or Sonora windows, then repair or
reinstall Microsoft Edge WebView2 Runtime and check that log. It records the
installed runtime version, any inherited WEBVIEW2_USER_DATA_FOLDER, and the
profile WebView2 actually used.

APPLE MUSIC SETUP
Open Apple Music > Connect Apple Music. Apple's own music.apple.com login page
opens inside Vellune. Sign in with your Apple Music account, including
two-factor authentication when Apple asks for it. Vellune never asks for an
Apple Developer account or for a developer token. Your password is entered on
Apple's page; Vellune does not read or save it.

After sign-in, Vellune captures the web player's media-user-token and asks the
bundled helper to discover the public developer JWT that music.apple.com ships
to every web player. The helper refreshes that JWT as needed. Vellune saves the
web session, including these two tokens, in apple-web.bin using Windows DPAPI
for the current Windows user. The WebView2 profile also keeps Apple's sign-in
cookies. Sign in with the same Apple Music subscription that owns your library.
Connect and Reconnect validate a saved session before using it, and Vellune
tries to resume a saved session at startup. Disconnect forgets the saved web
session, clears the Web profile's Apple cookies, and removes the web library
rows; downloaded audio is kept.

APPLE PLAYLISTS, QUEUE AND NOW PLAYING
Apple Music playlists appear under Playlists in the left sidebar as well as in
the Apple Music page. Local playlists and Apple Music playlists share that
sidebar list; use Apple Music > Sync library to refresh the Apple list.

Vellune caches the synced Apple library metadata in apple-library.json in the
active data folder. At startup the cached songs, playlists, queue and last track
are restored immediately; Vellune then validates the web session and refreshes
the library in the background. Queue and library metadata contain no audio.
Disconnect removes the cached Apple metadata as well as the web session.

The bottom music player always shows the current track and stays visible while
you browse. Click the track pane at bottom left or the Now Playing button beside
the queue to open the dedicated player screen with large artwork, title, artist,
album, seek and transport controls, the delivered quality and the active sound
engine. Starting a track does not take over the library. Automatic next-track
changes update the bottom player and any open Now Playing screen. Apple tracks
that are not downloaded still need the web session and native FairPlay sign-in
to play.

The window uses a fixed app shell. The header, sidebar navigation and bottom
music player stay visible. Only the main page/playlist song list and the
Playlists list on the left scroll independently.

FAIRPLAY SIGN-IN
Lossless playback and downloads need a separate native FairPlay sign-in. On the
Apple Music page open Native FairPlay and choose Sign in. Vellune uses your Apple
ID and supports two-factor authentication. Your password is passed only to the
helper process and Apple over TLS; it is not saved. Verification codes are used
for that sign-in only. The helper also needs a current native Apple session for
playback and downloads. The Apple Music web connection alone is not enough for
ALAC.

The native Apple session files live under native\ in the active data folder
(normally %LOCALAPPDATA%\SonoraWindows\native). They are not encrypted at rest;
keep this folder private. Sign out from Native FairPlay to remove them.
Downloaded audio lives under downloads\ in that active data folder. Disconnect
removes web library metadata and library rows, but keeps native downloads.

APPLE PLAYBACK AND QUALITY
Open Sound & quality from the sidebar or the Apple Music page. Available choices:
High efficiency (HE-AAC), High quality (AAC 256), Lossless (ALAC up to 24/48)
and Hi-Res Lossless (ALAC up to 24/192). Lossless choices need native FairPlay.
All Apple Music playback and downloads now use the native FairPlay engine. If
FairPlay is not signed in when you play an Apple track, Vellune opens the
FairPlay sign-in instead of falling back to another player. Apple chooses the
actual stream; a Hi-Res request can fall back to Lossless or to High. Sound &
quality shows the delivered codec, sample rate, bit depth, decoder and output
details when native playback starts.

CLASSIC AND AURORA SOUND
The Sound & quality dialog contains two sound-engine tabs:
  - Classic: EQ presets (Flat, Clarity, Vocals, Bass boost, Old recordings),
    effect strength, signed Bass boost and Clarity boost controls, and a
    five-band graphic EQ.
  - Aurora: Aurora 1.0, Adaptive, Reference, Immersive, Studio, Restore, Impact
    and Custom styles; Intensity, Fullness/bass, Vocal presence, Stereo width
    and Detail controls; and a 10-band graphic EQ. Aurora also applies linked
    stereo dynamics and a soft limiter.

Compare dry bypasses processing for A/B listening. Sound processing can be
switched off independently. These are Vellune's Windows implementations
inspired by Takt's Classic and Aurora engines; they use the same broad controls
but not Takt's full spectral analysis. Local files are processed in Web Audio.
Apple Music and downloaded ALAC are processed by the native helper. Sound and
engine changes take effect live in an active native player. Bit-perfect output
bypasses all sound processing; use a shared output when you want Classic or
Aurora.

Native playback can use the default shared Windows output or a named exclusive
WASAPI endpoint. With Bit-perfect exclusive enabled, the helper opens the named
device at the exact ALAC source rate and bit depth, with unity gain and no DSP.
Vellune fixes the digital volume at 100% while bit-perfect is active. Use the
volume control on your DAC, speakers or headphones. Bit-perfect requires a named
exclusive device, stereo ALAC at 16 or 24 bits, and a device that accepts the
source rate. If the track or device cannot satisfy it, playback reports an error
instead of silently falling back to shared mode.

Shared WASAPI can resample to the Windows mix format. Quality, output and
bit-perfect changes apply to the next native track; sound-engine changes apply
live where a native player is active. Actual output still depends on Windows,
the device driver and any external processing after the selected WASAPI
endpoint.

OFFLINE DOWNLOADS
Right-click an Apple Music track and choose Download Lossless or Download
Hi-Res Lossless. Downloads run in the background one at a time and report
progress on the Downloads page and in Sound & quality. Only ALAC downloads are
kept; if Apple delivers AAC instead, Vellune reports an error and removes the
partial download. Completed tracks are decrypted ALAC .m4a files and appear in
Downloads and the local library. They play offline through Vellune's native
player even when the Apple Music web session is disconnected; Sound & quality
shows the actual source format. Downloaded tracks can use bit-perfect output
when it is enabled.

These files remain Apple content for your own offline listening under Apple's
terms. They are not a license to redistribute music. Native downloads are
separate from your web library rows. Vellune keeps re-downloaded files under
a timestamped name if an older file is still open.

LOCAL PLAYER
Use Add music to import files or a folder including subfolders. The player
references your originals. Re-import after adding tracks or changing tags.
Missing tracks can be removed with the three-dot menu. Removing a song from the
library leaves the original audio file alone. Playback format support for
imported files depends on WebView2 and Windows codecs; use unprotected files.
Downloaded Apple ALAC tracks use the native path described above instead.

Click a song to play. Right-click for playlist, queue, and Apple download
actions. Use the plus next to Playlists to create a list. Click the track pane at
bottom left or the Now Playing button beside the queue for the full player.
Lyrics and playback details are available inside that screen. Put a matching
UTF-8 LRC file beside the track before import (for example Track.lrc beside
Track.flac). Embedded plain lyrics are also read. Click the sliders at top right
(or Sound & quality in the sidebar) for streaming quality, output and the
Classic/Aurora sound engines. The queue icon is by the volume control. Minimize
to keep playing. Closing the window stops Vellune and its audio helpers.

Space toggles playback. Ctrl + Left / Right skips tracks. Ctrl + K searches.
Settings, file references, artwork and web profile are under the active data
folder (normally %LOCALAPPDATA%\SonoraWindows). This legacy folder preserves
Sonora settings. Use one instance at a time. Downloaded audio is under downloads
and the native Apple profile is under native. Native session tokens are
sensitive.

WINDOWS SMARTSCREEN / DEFENDER
Both executables are unsigned unless a code-signing step was run. New unsigned
executables can trigger Windows SmartScreen's "Windows protected your PC" or
"Unknown publisher" warning. This is a reputation warning, not proof of malware.
If you trust the source, choose More info > Run anyway. For a downloaded ZIP
with Mark-of-the-Web, Properties > Unblock on the ZIP before extraction may also
avoid an Explorer-launch warning. Do not disable Defender or add broad folder
exclusions to hide the warning.

The durable fix is to sign Vellune.exe and VelluneHelper.exe with a publicly
trusted Authenticode code-signing certificate and timestamp both signatures.
Builds can use a certificate in Cert:\CurrentUser\My by setting
VELLUNE_SIGN_THUMBPRINT, or a PFX with VELLUNE_SIGN_PFX (the password comes from
VELLUNE_SIGN_PFX_PASSWORD or a prompt). build.ps1 calls src\sign.ps1
automatically when one of those variables is set. A separate signing run is:

    .\src\sign.ps1 -Thumbprint <certificate-thumbprint>

The script checks that both files have a signer and timestamp and that the
signature validates as Valid. See RELEASING.md for details and verification
commands. Never commit a PFX or its password. A new certificate can still need
time to earn SmartScreen reputation; EV code-signing certificates generally
provide the best first-run experience.

If Defender names a specific malware detection rather than showing the
SmartScreen dialog, save the detection name and file SHA-256 and submit the file
to Microsoft Security Intelligence as a possible false positive:
https://www.microsoft.com/en-us/wdsi/filesubmission

BUILD
The src directory contains the desktop source and icons. From Windows PowerShell
run:

    .\src\restore.ps1
    .\src\build-helper.ps1
    .\src\build.ps1
    .\Vellune.exe

Release/signing workflow:

    .\src\restore.ps1
    .\src\build-helper.ps1
    .\src\build.ps1
    .\src\sign.ps1 -PfxPath C:\secure\vellune-codesign.pfx

The app build uses the installed .NET Framework compiler and adjacent
redistributables. build-helper.ps1 needs Go 1.27.5 or newer (or set VELLUNE_GO to
the Go executable) and builds VelluneHelper.exe from the bundled
src\native\amcore-hiro-go\player\cmd\vellune-helper. The helper is CGO-free and
targets Windows amd64. The release ZIP includes the compiled helper, so only
the app build is needed when restoring that ZIP. If your PowerShell policy blocks
scripts, run them through:

    powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\src\build-helper.ps1

Native helper source and license
The helper is built from SyngUp/amcore-hiro-go (AGPL-3.0), with Vellune-specific
commands derived from Takt's native helper. The complete corresponding source,
including the AGPL license, is bundled in src/native/amcore-hiro-go. The new
command is player/cmd/vellune-helper. The helper uses the same core FairPlay,
ALAC, HLS and player packages as Takt. Vellune-specific changes are:
  - account/login/download/device commands and an interactive JSON-lines player;
  - webget: a private helper command that proxies Apple web-player library and
    catalog requests using the signed-in web session and the public web-player
    developer JWT, which the helper discovers and refreshes itself;
  - Vellune sound processing: Classic uses the native equalizer and Aurora adds
    stereo width, linked dynamics and a soft limiter; the active DSP snapshot is
    supplied over VELLUNE_DSP and can be updated live through the dsp command;
  - native local-file playback for offline downloads;
  - Windows DNS handling that keeps the operating system resolver when no
    explicit DNS server is configured;
  - VELLUNE_APPLE_USERNAME and VELLUNE_APPLE_PASSWORD environment names;
  - a temporary Go workspace created by build-helper.ps1 so the bundled player
    builds against the bundled helper source.
Keep the bundled source and license with any redistributed Vellune build. See
THIRD-PARTY-NOTICES.md for details.

Other included components
Microsoft.Web.WebView2 1.0.2903.40 (net462, win-x64 loader) is distributed
under the included WebView2 license and notices, as restored by restore.ps1.
TagLibSharp 2.3.0 (net462) is an unmodified, replaceable LGPL 2.1 library.
See TagLib-LICENSE.txt. Source and build instructions:
https://github.com/mono/taglib-sharp
https://www.nuget.org/packages/TagLibSharp/2.3.0
No audio files, account information or test profiles are distributed.

VERIFICATION
The Authenticode pipeline was exercised with a temporary PFX and timestamp; the
temporary certificate chain was self-signed, so it was not expected to validate
as publicly trusted. A fully trusted signed build requires your code-signing
certificate.

The helper's local path was exercised with generated ALAC files, including a
24-bit / 192 kHz file, through shared and exclusive WASAPI. The exclusive path
reported 192 kHz, 24-bit s32le output and bit-perfect status on the test machine.
The FairPlay sign-in/2FA relay and download persistence code were exercised with
controlled mock helpers. Live Apple Music login, streaming and downloads depend
on a subscriber account, storefront and catalog availability; use them only with
your own account and follow Apple's terms.
