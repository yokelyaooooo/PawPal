$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
npm.cmd ci --no-fund --no-audit --registry=https://registry.npmjs.org
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npm.cmd test
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npm.cmd run dist:win
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
node.exe tests/installer.cjs
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
node.exe tests/packages.cjs
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot 'release') -Filter '*.exe'
