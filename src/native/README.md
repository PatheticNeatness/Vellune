# Vellune native helper

`VelluneHelper.exe` is built from the bundled `amcore-hiro-go` source in
`amcore-hiro-go/`. The project is AGPL-3.0; see
`amcore-hiro-go/LICENSE`. The release ZIP includes the compiled helper so an
end user does not need Go.

## Build

From Windows PowerShell in the Vellune root, with Go 1.27.5 or newer:

```powershell
.\src\build-helper.ps1
```

`build-helper.ps1` runs:

```text
go build -trimpath -ldflags "-s -w" -o VelluneHelper.exe ./cmd/vellune-helper
```

from `src/native/amcore-hiro-go/player`, with `CGO_ENABLED=0`. The build script
creates a temporary Go workspace tying the bundled player module to the bundled
parent module, then removes it. The helper is a separate executable; it does not
replace Vellune.exe.

## Vellune-specific command

`amcore-hiro-go/player/cmd/vellune-helper` is based on Takt's native helper
command. It adds:

- `login`, `accounts` and the Takt download/account protocol used by Vellune;
- `webget`: an internal proxy for the Apple Music web-player API. Vellune sends
  the `media-user-token` from its Apple web sign-in over stdin; the helper
  discovers and refreshes the public web-player developer JWT through
  `ampapi` and returns the JSON response. Only `/v1/me/` and `/v1/catalog/`
  GET paths are accepted;
- `play`: an authenticated, long-running JSON-lines player controlled through
  stdin (`play`, `pause`, `resume`, `seek`, `volume`, `stop`, `quit`);
- `playfile`: local ALAC playback for offline downloads through the same native
  decoder and WASAPI output;
- Vellune sound processing: a `VELLUNE_DSP` snapshot for startup and a live
  `dsp` command. Classic uses the engine equalizer; Aurora adds portable stereo
  width, linked dynamics and a soft limiter. Bit-perfect output bypasses DSP;
- `devices`: enumerate shared/system and exclusive WASAPI outputs;
- sanitized JSON errors and per-track quality signal-path events;
- Windows-safe DNS behavior that keeps the OS resolver unless an explicit
  `VELLUNE_DNS` list is supplied.

The Playback engine and FairPlay/HLS/ALAC packages are otherwise the bundled
`amcore-hiro-go` code shared with Takt.

## Runtime files

The helper is started by Vellune with a private state directory under the
active Vellune data folder's `native` directory. Downloads are written under its
`downloads` directory. The active data folder is normally
`%LOCALAPPDATA%\SonoraWindows`, with a portable `VelluneData` fallback selected
by Vellune. The helper receives the Apple ID and password for native FairPlay
sign-in through environment variables for the short-lived login process; the
password is not stored by Vellune. Native session files are stored on disk by
the helper under the state directory and should be treated as sensitive.
