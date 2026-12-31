# Releasing Vellune

## Versioning and commit titles

Vellune uses the visible version as `major.minor.patch` in `src/Version.cs`,
`src/kit.html`, the READMEs, and the release ZIP name. Use the real, current
version in every release commit:

```text
Release 0.4.1: Add Authenticode signing support
```

Routine fixes and maintenance releases increment only the last component:

- `0.4.0` → `0.4.1`
- `0.4.1` → `0.4.2`

A larger feature or compatibility change increments the middle component and
resets the last component to zero:

- `0.4.2` → `0.5.0`
- `0.5.0` → `0.6.0`

The first component is reserved for a new generation of the app. Do not use a
placeholder version in the commit title. Update the version on the same commit
that makes the release; do not add a separate "bump version" commit.

Before committing a release:

1. Update `src/Version.cs`, `src/kit.html`, `README.md`, `README.txt`, and the
   release ZIP name.
2. Build both executables and run the checks in this repository.
3. Sign both executables with a publicly trusted code-signing certificate.
4. Name the archive `Vellune-<version>-Windows-x64.zip`.
5. Use the subject `Release <version>: <short summary>`.

## Windows code signing

Windows SmartScreen and Defender reputation checks are not satisfied by an
unsigned executable. Vellune's build can sign both `Vellune.exe` and
`VelluneHelper.exe` with Authenticode, SHA-256, and an RFC 3161 timestamp.
The certificate must be a publicly trusted code-signing certificate with the
Code Signing EKU and a private key. Do not commit a PFX file or its password.

### Certificate in the current user's store

Import the certificate into `Cert:\CurrentUser\My` using your normal
certificate-management process, then run:

```powershell
$env:VELLUNE_SIGN_THUMBPRINT = '<certificate thumbprint>'
.\src\build-helper.ps1
.\src\build.ps1
Remove-Item Env:VELLUNE_SIGN_THUMBPRINT
```

`build.ps1` compiles `Vellune.exe` and then calls `sign.ps1` automatically when
`VELLUNE_SIGN_THUMBPRINT` or `VELLUNE_SIGN_PFX` is set.

### PFX file

Point `VELLUNE_SIGN_PFX` at the PFX. The password is read from
`VELLUNE_SIGN_PFX_PASSWORD` when set; otherwise the script prompts without
echoing it. Use your terminal history and CI secret store carefully.

```powershell
$env:VELLUNE_SIGN_PFX = 'C:\secure\vellune-codesign.pfx'
.\src\build-helper.ps1
.\src\build.ps1
Remove-Item Env:VELLUNE_SIGN_PFX
```

To sign already-built binaries separately:

```powershell
.\src\sign.ps1 -Thumbprint '<certificate thumbprint>'
# or: .\src\sign.ps1 -PfxPath 'C:\secure\vellune-codesign.pfx'
```

The default timestamp server is `http://timestamp.digicert.com`. Override it
with `-TimestampServer` or `VELLUNE_TIMESTAMP_URL` if your certificate provider
requires another server. The signing script fails unless both files have a
signer and a timestamp, and unless both signatures validate as `Valid` (use
`-AllowUntrusted` only for a controlled local signing test).

Verify the result before packaging:

```powershell
Get-AuthenticodeSignature .\Vellune.exe, .\VelluneHelper.exe |
    Format-List Path, Status, SignerCertificate, TimeStamperCertificate
```

Both files must report `Valid`. An unsigned or untrusted build should not be
published as the final release.

### SmartScreen and Defender notes

- SmartScreen reputation is separate from a valid signature. A newly issued
  certificate can still receive a warning for a short time until reputation
  builds; an EV code-signing certificate generally gives the best first-run
  experience.
- Do not disable Defender or add broad folder exclusions to suppress a warning.
- If Defender shows a named malware detection instead of the SmartScreen
  "unrecognized app" dialog, capture the detection name, file hash, and log
  entry, and submit the file to Microsoft Security Intelligence as a possible
  false positive.
- Users who trust an unsigned local build can choose **More info → Run anyway**.
  For a downloaded archive with Mark-of-the-Web, **Properties → Unblock** on the
  zip before extraction may also help with Explorer-launch warnings. This is a
  workaround, not a substitute for signing.

## Tagging and publishing

After signing and final checks, upload the ZIP and its SHA-256 in the GitHub
Release notes. If you create a git tag, use `v<version>` and point it at the
release commit. Publish the release only after the signature of both
executables reports `Valid`.
