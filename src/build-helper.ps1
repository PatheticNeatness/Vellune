$ErrorActionPreference = 'Stop'
$src = $PSScriptRoot
$output = Join-Path (Split-Path $src -Parent) 'VelluneHelper.exe'
$helperSource = Join-Path $src 'native\amcore-hiro-go\player'
$go = if ($env:VELLUNE_GO) { $env:VELLUNE_GO } else { 'go' }
$oldCgo = $env:CGO_ENABLED
$oldGoos = $env:GOOS
$oldGoarch = $env:GOARCH
$oldGowork = $env:GOWORK
$work = Join-Path $helperSource '.vellune-build-work.work'
try {
    $env:CGO_ENABLED = '0'
    $env:GOOS = 'windows'
    $env:GOARCH = 'amd64'
    [IO.File]::WriteAllText($work, "go 1.27.5`nuse (`n`t.`n`t..`n)`n", (New-Object Text.UTF8Encoding($false)))
    $env:GOWORK = $work
    Push-Location $helperSource
    try {
        Remove-Item -LiteralPath $output -Force -ErrorAction SilentlyContinue
        & $go build -trimpath -ldflags '-s -w' -o $output ./cmd/vellune-helper
        if ($LASTEXITCODE) { throw "Native helper compilation failed (exit $LASTEXITCODE). Go 1.27.5 or newer is required." }
    } finally {
        Pop-Location
    }
} finally {
    if ($null -eq $oldCgo) { Remove-Item Env:CGO_ENABLED -ErrorAction SilentlyContinue }
    else { $env:CGO_ENABLED = $oldCgo }
    if ($null -eq $oldGoos) { Remove-Item Env:GOOS -ErrorAction SilentlyContinue } else { $env:GOOS = $oldGoos }
    if ($null -eq $oldGoarch) { Remove-Item Env:GOARCH -ErrorAction SilentlyContinue } else { $env:GOARCH = $oldGoarch }
    if ($null -eq $oldGowork) { Remove-Item Env:GOWORK -ErrorAction SilentlyContinue } else { $env:GOWORK = $oldGowork }
    Remove-Item -LiteralPath $work -Force -ErrorAction SilentlyContinue
}
Write-Host "Built $output"
