# Local PostgreSQL backup and restore

These commands are for the Docker Compose PostgreSQL service on `127.0.0.1:5433` only. They use `pg_dump` and `pg_restore` inside the PostgreSQL 17 container. Run them from the repository root in Windows PowerShell with Docker Desktop running. They do not require a password in either script.

## Back up

```powershell
npm run db:backup
```

The command writes a UTC-timestamped custom-format `.dump` under `backups/` and prints its path. The folder is Git-ignored, but the files contain sensitive database contents: restrict access, never commit or send them in chat, and move approved backups to encrypted storage. Use `powershell -NoProfile -File scripts/backup-db.ps1 -Database <local_database>` only for an isolated local database.

## Restore

Stop the app and other clients using the target database. In an interactive PowerShell session, run:

```powershell
powershell -NoProfile -File scripts/restore-db.ps1 -BackupFile .\backups\<backup-name>.dump
```

The script validates the file and its source database, warns about replacing local data, and requires you to type `RESTORE ale_dental`. It restores the archived schema and data in a single transaction. A failed restore should roll back, but verify counts and application access before resuming work. To rehearse against a separate, disposable local database, add `-Database <local_database>` to both commands; the confirmation text changes to that database name. This process is **not** a production restore procedure. Do not run it against clinic data without an approved maintenance window and a separate, verified backup.

The dump protects PostgreSQL schema and records at the time it was taken. It does not include `.env` secrets, application code, images or documents held in external storage, or changes made after the dump. A restore replaces objects included in the archive; it does not remove unrelated objects added later. Keep Prisma migrations and application version aligned with the backup.

For a clinic deployment, propose at least daily automated backups and an extra backup before migrations or imports, with retention and recovery targets approved by Ale Dental. Store encrypted copies off the database server, restrict access, monitor failures, and rehearse restoration regularly. A backup is not usable evidence of recovery until a restore and application checks have passed.
