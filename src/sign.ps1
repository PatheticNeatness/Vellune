param(
    [string]$Thumbprint,
    [string]$PfxPath,
    [string]$TimestampServer,
    [switch]$AllowUntrusted
)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
if (!$Thumbprint) { $Thumbprint = $env:VELLUNE_SIGN_THUMBPRINT }
if (!$PfxPath) { $PfxPath = $env:VELLUNE_SIGN_PFX }
if (!$TimestampServer) {
    $TimestampServer = if ($env:VELLUNE_TIMESTAMP_URL) { $env:VELLUNE_TIMESTAMP_URL } else { 'http://timestamp.digicert.com' }
}
if ($Thumbprint -and $PfxPath) { throw 'Choose either -Thumbprint or -PfxPath, not both.' }

$certificate = $null
$password = $null
if ($PfxPath) {
    $resolved = (Resolve-Path -LiteralPath $PfxPath).Path
    if ($env:VELLUNE_SIGN_PFX_PASSWORD) {
        $password = ConvertTo-SecureString -String $env:VELLUNE_SIGN_PFX_PASSWORD -AsPlainText -Force
    } else {
        $password = Read-Host -Prompt 'Code-signing PFX password' -AsSecureString
    }
    try {
        $certificate = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2(
            $resolved,
            $password,
            [System.Security.Cryptography.X509Certificates.X509KeyStorageFlags]::EphemeralKeySet)
    } finally {
        if ($password) { $password.Dispose() }
    }
} elseif ($Thumbprint) {
    $normalized = $Thumbprint.Replace(' ', '').Replace(':', '').ToUpperInvariant()
    $certificate = Get-ChildItem 'Cert:\CurrentUser\My' |
        Where-Object { $_.Thumbprint -eq $normalized } |
        Select-Object -First 1
} else {
    throw 'Provide a code-signing certificate with -Thumbprint / VELLUNE_SIGN_THUMBPRINT or -PfxPath / VELLUNE_SIGN_PFX.'
}

if (!$certificate) { throw 'The code-signing certificate was not found in Cert:\CurrentUser\My.' }
if (!$certificate.HasPrivateKey) { throw 'The code-signing certificate has no private key.' }

$codeSigningOid = '1.3.6.1.5.5.7.3.3'
$hasCodeSigningEku = $false
foreach ($extension in $certificate.Extensions) {
    if ($extension.Oid.Value -eq '2.5.29.37') {
        $eku = [System.Security.Cryptography.X509Certificates.X509EnhancedKeyUsageExtension]$extension
        foreach ($oid in $eku.EnhancedKeyUsages) {
            if ($oid.Value -eq $codeSigningOid) { $hasCodeSigningEku = $true }
        }
    }
}
if (!$hasCodeSigningEku) { throw 'The certificate does not contain the Code Signing extended key usage.' }

$targets = @('Vellune.exe', 'VelluneHelper.exe')
foreach ($name in $targets) {
    $file = Join-Path $root $name
    if (!(Test-Path -LiteralPath $file)) { throw "Missing build output: $file" }
    $parameters = @{
        FilePath = $file
        Certificate = $certificate
        HashAlgorithm = 'SHA256'
    }
    if ($TimestampServer) { $parameters.TimestampServer = $TimestampServer }
    Set-AuthenticodeSignature @parameters | Out-Null
    $result = Get-AuthenticodeSignature -FilePath $file
    Write-Host ("{0}: {1} - {2}" -f $name, $result.Status, $result.SignerCertificate.Subject)
    if (!$result.SignerCertificate) { throw "Authenticode signing did not produce a signer for $name." }
    if ($TimestampServer -and !$result.TimeStamperCertificate) { throw "Authenticode signing produced no timestamp for $name." }
    if ($result.Status -ne 'Valid' -and !$AllowUntrusted) {
        throw "$name is signed but not trusted: $($result.Status) - $($result.StatusMessage) Use a publicly trusted code-signing certificate, or pass -AllowUntrusted only for local testing."
    }
}
Write-Host 'Authenticode signing complete.'
