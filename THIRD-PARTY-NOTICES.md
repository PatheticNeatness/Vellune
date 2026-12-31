# Third-party notices

Vellune's Windows package includes `VelluneHelper.exe`, built from the bundled
[SyngUp/amcore-hiro-go](https://github.com/SyngUp/amcore-hiro-go) source under
the GNU Affero General Public License version 3. The full license is at
[src/native/amcore-hiro-go/LICENSE](src/native/amcore-hiro-go/LICENSE), and the
corresponding source, including the Vellune-specific commands, is bundled in
that directory. Keep that source and license with redistributed builds.

The native helper command is based on Takt's `cmd/takt-helper` additions to
`amcore-hiro-go`, adapted for Vellune's Windows account relay, downloads,
interactive playback, and offline ALAC playback. The helper is the process that
handles Apple ID sign-in, FairPlay keys, ALAC decoding, and WASAPI output.

Vellune also includes:

- **Microsoft Edge WebView2 SDK 1.0.2903.40** — see `WebView2-LICENSE.txt` and
  `WebView2-NOTICE.txt`.
- **TagLibSharp 2.3.0** — LGPL 2.1; see `TagLib-LICENSE.txt`. Source:
  https://github.com/mono/taglib-sharp.
- Go module dependencies used by the helper retain their upstream licenses in
  `src/native/amcore-hiro-go` and its module metadata (`go.mod`, `go.sum`).

The helper runs as a separate process and communicates with Vellune through
stdin/stdout JSON-lines and authenticated local state files. It contains no
Apple account credentials supplied by the repository.
