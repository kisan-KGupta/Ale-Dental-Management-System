param(
  [Parameter(Mandatory = $true)]
  [string]$BackupFile,

  [ValidatePattern('^[a-z][a-z0-9_]*$')]
  [string]$Database = 'ale_dental'
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$backupPath = [IO.Path]::GetFullPath($BackupFile)
if (-not (Test-Path -LiteralPath $backupPath -PathType Leaf)) { throw "Backup file does not exist: $backupPath" }
if ([IO.Path]::GetExtension($backupPath) -ne '.dump' -or (Get-Item -LiteralPath $backupPath).Length -eq 0) {
  throw 'Expected a nonempty .dump file created by the local backup script.'
}

$nonce = [guid]::NewGuid().ToString('N')
$containerPath = "/tmp/ale-dental-restore-$nonce.dump"
$copied = $false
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

  & docker compose cp $backupPath "postgres:$containerPath"
  if ($LASTEXITCODE -ne 0) { throw 'Could not copy the backup into the local PostgreSQL container.' }
  $copied = $true
  $archiveList = & docker compose exec -T postgres pg_restore --list $containerPath 2>$null
  if ($LASTEXITCODE -ne 0) { throw 'The backup is not a valid PostgreSQL custom-format archive.' }
  $archiveHeader = ($archiveList -join "`n")
  if ($archiveHeader -notmatch '(?m)^;\s+dbname:\s+([^\r\n]+)$' -or $Matches[1].Trim() -ne $Database) {
    throw "The backup belongs to a different database; refusing to restore into '$Database'."
  }
  $otherConnections = & docker compose exec -T postgres psql -X -q -t -A -v ON_ERROR_STOP=1 -U ale_local -d $Database -c 'SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND pid <> pg_backend_pid()' 2>$null
  if ($LASTEXITCODE -ne 0 -or [int]$otherConnections.Trim() -gt 0) {
    throw "Other clients are connected to '$Database'. Stop the application and retry; no data was changed."
  }

  Write-Warning "RESTORE WILL REPLACE archived schema objects and data in the LOCAL '$Database' database. Stop the app and other database clients first."
  $answer = Read-Host "Type RESTORE $Database to continue"
  if ($answer -cne "RESTORE $Database") { throw 'Restore canceled; the database was not changed.' }

  & docker compose exec -T postgres pg_restore --clean --if-exists --no-owner --no-acl --single-transaction --exit-on-error --username=ale_local --dbname=$Database $containerPath
  if ($LASTEXITCODE -ne 0) { throw 'Restore failed. PostgreSQL rolled back the restore transaction; inspect the error before retrying.' }
  Write-Output "Restore completed for local database '$Database' from $backupPath"
}
finally {
  if ($copied) {
    & docker compose exec -T postgres rm -f -- $containerPath 2>$null
    if ($LASTEXITCODE -ne 0) { Write-Warning "Could not remove temporary container file $containerPath." }
  }
  Pop-Location
}
