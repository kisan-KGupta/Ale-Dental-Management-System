param(
  [ValidatePattern('^[a-z][a-z0-9_]*$')]
  [string]$Database = 'ale_dental'
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$backupDir = Join-Path $projectRoot 'backups'
$stamp = [DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss')
$nonce = [guid]::NewGuid().ToString('N').Substring(0, 8)
$backupPath = Join-Path $backupDir "ale-dental-$Database-$stamp-$nonce.dump"
$containerPath = "/tmp/ale-dental-backup-$nonce.dump"
$dumpCreated = $false
$complete = $false

Push-Location $projectRoot
try {
  $port = & docker compose port postgres 5432 2>$null
  if ($LASTEXITCODE -ne 0 -or $port.Trim() -ne '127.0.0.1:5433') {
    throw 'The local PostgreSQL service is unavailable at 127.0.0.1:5433. Start Docker Desktop and run npm run db:up.'
  }
  $connectedDatabase = & docker compose exec -T postgres psql -X -q -t -A -v ON_ERROR_STOP=1 -U ale_local -d $Database -c 'SELECT current_database()' 2>$null
  if ($LASTEXITCODE -ne 0 -or $connectedDatabase.Trim() -ne $Database) {
    throw "Database '$Database' is not reachable in the local PostgreSQL container."
  }

  New-Item -ItemType Directory -Path $backupDir -Force | Out-Null
  $dumpCreated = $true
  & docker compose exec -T postgres pg_dump --format=custom --no-owner --no-acl --username=ale_local --dbname=$Database --file=$containerPath
  if ($LASTEXITCODE -ne 0) { throw 'pg_dump failed; no backup was kept.' }

  & docker compose cp "postgres:$containerPath" $backupPath
  if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $backupPath -PathType Leaf)) {
    throw 'The database dump could not be copied from the container.'
  }
  if ((Get-Item -LiteralPath $backupPath).Length -eq 0) { throw 'The backup file is empty.' }
  $complete = $true
  Write-Output "Backup saved: $backupPath"
}
finally {
  if ($dumpCreated) {
    & docker compose exec -T postgres rm -f -- $containerPath 2>$null
    if ($LASTEXITCODE -ne 0) { Write-Warning "Could not remove temporary container file $containerPath." }
  }
  if (-not $complete -and (Test-Path -LiteralPath $backupPath -PathType Leaf)) {
    Remove-Item -LiteralPath $backupPath -Force
  }
  Pop-Location
}
