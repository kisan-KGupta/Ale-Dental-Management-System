# Ale Dental VPS Deployment Guide

This guide covers deploying Ale Dental on an Ubuntu/Debian Linux VPS using either **Docker Compose** (recommended) or **Node.js + PM2**, fronted by **Nginx + Let's Encrypt SSL**.

## Automatic updates on the existing Docker VPS

Push to `feat/antigravity-erp-ui-completion`. The [VPS checks workflow](https://github.com/kisan-KGupta/Ale-Dental-Management-System/actions/workflows/ale-vps.yml) runs tests and builds the web application. The VPS polls GitHub every 90 seconds and deploys only a successful push for the current branch tip. A green workflow means the checks passed. The server journal records deployment and rollback results. Expo app store releases are separate.

Keep the repository private. For the existing root-owned HTTPS checkout, generate a fine-grained GitHub token limited to this repository with read-only Contents and Actions. Run this first block and paste the token only at the hidden prompt. Renew it before expiry.

```bash
cd /var/www/ale-dental
umask 077
install -d -m 700 /var/lib/ale-dental-deploy
read -rsp 'GitHub token (hidden): ' token && test -n "$token" && printf '%s\n' "$token" > /var/lib/ale-dental-deploy/github-token; unset token; echo
```

Configure this checkout once. Keep the token outside Git, Docker and the web root.

```bash
chmod 600 /var/lib/ale-dental-deploy/github-token
git config --local credential.https://github.com.username kisan-KGupta
git config --local --replace-all credential.https://github.com.helper ''
git config --local --add credential.https://github.com.helper '!f() { if test "$1" = get; then printf "password="; cat /var/lib/ale-dental-deploy/github-token; fi; }; f'
```

The deployment service reads the same token for workflow checks and release downloads. It verifies the APK against the tested commit's `src/lib/android-release.json` before including it in the public directory. For manual builds supply the matching verified APK in `public/ale-dental-VERSION.apk` or the download link will be unavailable.

### One-time setup

Use the existing checkout and Docker Compose project on Ubuntu or Debian with systemd, Python 3.9+, Git, tar and the Docker Compose plugin. Ensure the repository owner can fetch from GitHub and use Docker without interactive prompts. Restrict write access to this branch to trusted maintainers. A push to this branch can run application code on the production server.

After pushing the workflow and deployment files, run these commands on the VPS. Check that the current branch matches the one above and review any local changes first. Preserve the production `.env`, `private/`, and runtime JSON data.

```bash
cd /var/www/ale-dental
git status --short --branch
git pull --ff-only origin feat/antigravity-erp-ui-completion
sudo bash deploy/install-auto-deploy.sh
sudo journalctl -u ale-dental-deploy.service -f
```

Press Ctrl+C to exit the log viewer. The timer stays enabled after logout and reboot. Re-run the installer when the installed release script or systemd units change. No VPS SSH key or database password belongs in GitHub.

### Release behaviour

- The VPS builds from a Git archive of the checked commit. The old app stays up during the build. Changes to Compose or tracked runtime data require manual review. A new push supersedes an older build before switchover.
- The candidate image runs `prisma migrate status` and checks the configured Super Admin ID. Missing owner configuration or unapplied migrations block release. For the December upgrade, follow the login and patient visibility instructions below first. To review a pending migration in the candidate image use `sudo docker compose -f compose.prod.yaml -f /var/lib/ale-dental-deploy/image.yaml run --rm --no-deps -T app npx prisma migrate status`. Verify that the override selects `ale-dental-release:candidate`. After a verified backup and migration review, run the same command with `deploy` in place of `status`. The service never seeds, resets, migrates or restores your database.
- The service preserves the running app image before building a candidate. If Docker cannot find its image ID, it snapshots the running container for rollback. If commit also fails, it recovers the container filesystem using export/import and preserves the app startup settings. These snapshots stay on the VPS and can include its environment configuration. Keep Docker access restricted to server administrators.
- Before replacing the app, the service saves a PostgreSQL dump and archives `private/` and `src/data/`. It checks that the archives can be listed and keeps seven snapshots in `/var/lib/ale-dental-deploy/backups/`. Protect this directory as patient data. Keep independent off-server backups and test restores. Monitor free disk space and Docker build cache.
- Compose replaces only the app container. A short interruption is possible. The service checks the booking API on port 3000, then fast-forwards the VPS checkout. A failed switch or health check triggers a restart of the previous image. Database changes are never rolled back automatically.

### December booking and direct lab migration

For the root-owned checkout, wait until CI passes and the timer has built the candidate. Check the service journal for a stop at migration `202612190001_direct_lab_booking`. Run the following in the VPS console as root, substituting the full SHA from the successful workflow. This uses the reviewed helper from that commit without switching the running checkout.

```bash
cd /var/www/ale-dental
sha=FULL_REVIEWED_COMMIT_SHA
git fetch --no-tags origin refs/heads/feat/antigravity-erp-ui-completion &&
test "$(git rev-parse FETCH_HEAD)" = "$sha" &&
git show "$sha:deploy/release_booking_lab.py" | python3 -B - "$sha"
```

The helper checks the blocked revision, remote tip, workflow, image label, migration list and SQL checksum. It uses the installed service's verified backup routine before applying the migration. It then retries the normal service and checks its live revision. If the migration already succeeded, the helper skips the database write. Stop and review any unexpected status. The timer itself remains read-only during preflight.

### Check status or retry a failed release

```bash
sudo systemctl status ale-dental-deploy.timer
sudo journalctl -u ale-dental-deploy.service -n 60 --no-pager
sudo cat /var/lib/ale-dental-deploy/live
```

The live file is created after the first successful release. A failed VPS rollout is held until a newer push. To retry the same commit after fixing the cause, first ensure the deployment service is idle.

```bash
sudo truncate -s 0 /var/lib/ale-dental-deploy/blocked
sudo systemctl start ale-dental-deploy.service
```

To pause automatic deployments, run `sudo systemctl disable --now ale-dental-deploy.timer`. Let any in-progress release finish. Resume with `sudo systemctl enable --now ale-dental-deploy.timer`.

## Files included in this repository

| File | Purpose |
| --- | --- |
| `.env.production.example` | Production environment template (`DATABASE_URL`, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`). Copy to `.env` on the VPS. |
| `Dockerfile` & `.dockerignore` | Multi-stage production container for Next.js + Prisma. |
| `compose.prod.yaml` | Production PostgreSQL 17.6 + Next.js app stack with persistent volumes. |
| `deploy/ecosystem.config.cjs` | Single-instance PM2 config if running Node.js directly without Docker. |
| `deploy/nginx.conf` | Nginx reverse proxy with 15 MB upload limit and login/booking rate limits. |

## Important architecture notes before going live

1. **`BETTER_AUTH_URL` must match your exact HTTPS domain** (for example `https://aledental.com.np`). `src/proxy.ts` and API routes validate the browser `Origin` header against `BETTER_AUTH_URL` and reject mismatched `POST`/`PATCH`/`DELETE` requests with `403`.
2. **Run a single app instance (`instances: 1`)**: Settings (`private/system-settings.json`), dispensing (`private/prescriptions-dispense.json`), notifications (`private/patient-notifications.json`), notices (`src/data/notices.json`), operations (`src/data/operations.json`), and QR card-photo sessions are local-file/process-local.
3. **Never run `npm run demo:seed` or `npm run auth:bootstrap` in production**: Both are blocked when `NODE_ENV=production`. Run `npx prisma migrate deploy` for schema updates. On a new clinic database, run the foundation seed once to initialize roles, branches, the doctor directory and catalogues, then provision sign-in credentials separately. Rerunning the foundation seed can update existing directory and catalogue settings.

---

## Option A: Deploy with Docker Compose (Recommended)

### 1. Server prerequisites
- Ubuntu 22.04+ / Debian 12+ with Docker Engine + Docker Compose plugin, Nginx, and Certbot installed.
- Firewall (`ufw`) allowing only `22` (SSH), `80` (HTTP), and `443` (HTTPS). Keep PostgreSQL (`5432`) and Next.js (`3000`) bound to `127.0.0.1` only.

### 2. Clone and configure `.env`
```bash
sudo mkdir -p /var/www/ale-dental
sudo chown -R $USER:$USER /var/www/ale-dental
git clone <YOUR_REPO_URL> /var/www/ale-dental
cd /var/www/ale-dental

cp .env.production.example .env
# Generate a 32-byte secret:
openssl rand -base64 32
nano .env
```
In `.env`, set:
- `POSTGRES_PASSWORD` (strong random password)
- `DATABASE_URL` (matching `POSTGRES_USER`, `POSTGRES_PASSWORD`, host `postgres`, port `5432`, db `ale_dental`)
- `BETTER_AUTH_URL="https://YOUR_DOMAIN"`
- `BETTER_AUTH_SECRET="<output from openssl rand -base64 32>"`
- Set `ALE_OWNER_USER_ID` to the existing database user ID for Amit Kurmi. Verify his account email and Super Admin role before restarting the server. Without this setting, all-branch access is closed. Assign previous central assistants an appropriate branch role in **Manage staff**.
- Card ID sign-in works independently of SMS from Android 1.0.1. See mobile/README.md for in-person linking, expiry and revocation. No additional database migration is needed. Keep the existing mobile signing secret stable.
- For **Mobile No.** sign-in, obtain Sparrow SMS API access, credits and an approved sender. Add `SPARROW_SMS_TOKEN` privately to the VPS `.env`. Keep this value out of Git, Expo and chat. Recreate the app container after changing the environment. With the automatic deployer, let the next successful deployment recreate it, or use the running image as shown below when no rollout is in progress.

  ```bash
  cd /var/www/ale-dental
  sudo nano .env
  # Add SPARROW_SMS_TOKEN=... and save. Confirm the active release before recreating.
  test "$(cat /var/lib/ale-dental-deploy/live)" = "$(git rev-parse HEAD)" &&
    test ! -s /var/lib/ale-dental-deploy/blocked &&
    docker compose -f compose.prod.yaml -f /var/lib/ale-dental-deploy/image.yaml up -d --no-deps --no-build --pull never --force-recreate app
  docker compose -f compose.prod.yaml exec -T app sh -c 'test -n "$SPARROW_SMS_TOKEN" && echo "SMS token present" || echo "SMS token missing"'
  ```

  In **System Settings → Communications & Gateways**, choose Live delivery, enable individual SMS, set the exact approved sender ID and save. Test Mobile No. with a consenting, registered test number. The token presence indicator does not verify validity, sender approval or delivery. If sending fails, check the provider account, credits and any VPS outbound IP restrictions. See [Sparrow SMS API responses](https://docs.sparrowsms.com/sms/outgoing_sendsms/).

### December login, booking and patient visibility update

1. Back up PostgreSQL and the persistent clinic files. Run `scripts/check-patient-visibility.sql` in a read-only database session before and after the upgrade. Compare the totals with an independently restored backup. Review any registrations exclusive to the B1 or B2 test branches before applying `20261204_retire_synthetic_branches`. Retiring a branch can hide its patients from branch searches.
2. In the new application image, run `npx tsx prisma/resolve-owner.ts <confirmed-owner-email>` with the actual email in place of the placeholder. This checks for a unique active Super Admin with a password and prints the stable ID setting. Verify the identity and set `ALE_OWNER_USER_ID` on the server before switching traffic. A missing or mismatched account needs review by the clinic owner.
3. Review pending migrations with `npx prisma migrate status`. Apply reviewed migrations with `npx prisma migrate deploy` before using the new application. The required schema is `20261213_staff_patient_authenticator_booking`. Preserve `BETTER_AUTH_SECRET` and any separate `MOBILE_AUTH_SECRET` across releases. Changing these keys can make enrolled authenticators unusable.
4. For an existing installation, run `npx prisma db seed -- --doctor-roster-only` once. This reconciles the generated dentist copies while retaining historical appointments. New installations get the roster from the foundation seed. Confirm three dentists at ALE-PAL-01 and four at ALE-BTL-02. In Manage staff, link each dentist to their own verified email and share their private password setup link.
5. Authenticator verification is currently suspended at the clinic’s request. Staff use their email and password. Patients use their card ID or phone and SMS verification, including previously enrolled patients. The existing authenticator tables can stay in the database. Check a real device and SMS delivery before inviting patients.

For Compose commands inside the running application, prefix `npx` commands with `docker compose -f compose.prod.yaml exec app`.

In **Manage staff**, open a roster doctor and select **Invite doctor to sign in**. Enter the doctor's verified email and share the single-use setup link privately. The doctor sets their password and uses the same account on the web and in the mobile app.

Ensure persistent directories exist:
```bash
mkdir -p private src/data
```

### 3. Build, migrate, and seed
```bash
docker compose -f compose.prod.yaml up -d --build
docker compose -f compose.prod.yaml exec app npx prisma migrate deploy
# Initial setup of a new clinic database only
docker compose -f compose.prod.yaml exec app npx prisma db seed -- --foundation-only
```

---

## Option B: Deploy directly with Node.js + PM2

### 1. Prerequisites
- Node.js 22 LTS, PostgreSQL 17 (with `btree_gist` extension available), PM2 (`npm i -g pm2`), Nginx, and Certbot.

### 2. Database setup
Create the PostgreSQL user and database:
```sql
CREATE USER ale_prod WITH PASSWORD 'REPLACE_WITH_STRONG_DB_PASSWORD';
CREATE DATABASE ale_dental OWNER ale_prod;
```

### 3. Configure `.env`, build, and start
```bash
cd /var/www/ale-dental
cp .env.production.example .env
# Update DATABASE_URL to use 127.0.0.1:5432, set BETTER_AUTH_URL and BETTER_AUTH_SECRET
nano .env

npm ci
npx prisma migrate deploy
# Initial setup of a new clinic database only
npx prisma db seed -- --foundation-only
npm run build

pm2 start deploy/ecosystem.config.cjs
pm2 save
pm2 startup
```

---

## Step 4: Configure Nginx and HTTPS (Both Options)

```bash
sudo cp deploy/nginx.conf /etc/nginx/sites-available/ale-dental
sudo sed -i 's/YOUR_DOMAIN/aledental.com.np/g' /etc/nginx/sites-available/ale-dental
sudo ln -s /etc/nginx/sites-available/ale-dental /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx

sudo certbot --nginx -d aledental.com.np
```

## Step 5: First-time production verification

1. Open `https://YOUR_DOMAIN` and verify the public site loads over HTTPS.
2. Verify `/api/public/notices` returns `200` and `/app/live-patients` redirects to `/login` when unauthenticated.
3. Set up automated daily `pg_dump` backups for PostgreSQL plus backups of `/var/www/ale-dental/private` and `/var/www/ale-dental/src/data`.
4. Before entering real patient records, complete the remaining verification items in `docs/security-audit-2026-12-02.md` (TLS/cookie flags, backup restore test, and two-branch role access checks).
