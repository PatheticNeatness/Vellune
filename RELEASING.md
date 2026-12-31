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

### Let's Encrypt is not a code-signing CA

Let's Encrypt issues free TLS server certificates for websites. Those
certificates carry the server-authentication EKU, not the Code Signing EKU, and
are not accepted by Authenticode or SmartScreen as application signatures. They
cannot replace a code-signing certificate. For open-source projects, the free
alternative is SignPath Foundation; the certificate is issued to SignPath
Foundation, requires an OSI-approved project license and a published code-signing
policy, and each release is approved through SignPath. A paid OV/EV certificate
is issued to your validated identity. Microsoft Artifact Signing (formerly
Trusted Signing) is another paid route with its own Azure and identity-validation
requirements.

## Automated signed releases

`.github/workflows/release.yml` builds, signs, verifies, packages, and publishes
a GitHub Release when a `v<version>` tag is pushed. It validates that the tag
matches `src/Version.cs` and fails before publishing if either secret is missing
or if either signature is not `Valid` with a timestamp.

Configure these GitHub repository secrets:

| Secret | Value |
| --- | --- |
| `WINDOWS_CODESIGN_PFX_BASE64` | Base64 encoding of the code-signing PFX (certificate and private key) |
| `WINDOWS_CODESIGN_PFX_PASSWORD` | Password for that PFX |

Create the base64 text locally without putting the password in repository files:

```powershell
[Convert]::ToBase64String(
    [IO.File]::ReadAllBytes('C:\secure\vellune-codesign.pfx')
) | Set-Clipboard
```

Paste it into GitHub Settings -> Secrets and variables -> Actions, then add the
password as a separate secret. The certificate must be publicly trusted, have the
Code Signing EKU, include a private key, and be PFX-exportable. Certificates that
only exist on a USB hardware token or a provider-specific HSM need that provider's
signing integration instead of the workflow's "Import code-signing certificate"
step.

After the secrets are configured:

```powershell
git tag v0.4.3
git push origin v0.4.3
```

The workflow uploads `Vellune-<version>-Windows-x64.zip` and its `.sha256` file.
The signing certificate is removed from the ephemeral Windows runner when the job
finishes. SignPath Foundation and Microsoft Artifact Signing do not expose a
portable PFX in the same way, so using either of them requires replacing the
import step with that provider's official signing action.

## Tagging and publishing

Push a `v<version>` tag only after the version bump is merged and the signing
secrets are installed. The release workflow validates the tag, signs both
executables, verifies both signatures are `Valid` with timestamps, and publishes
the ZIP and checksum. If the workflow is not used, upload the ZIP and its SHA-256
manually and publish only after checking `Get-AuthenticodeSignature`.
