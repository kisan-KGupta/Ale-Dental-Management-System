# Ale Dental VPS Deployment Guide

This guide covers deploying Ale Dental on an Ubuntu/Debian Linux VPS using either **Docker Compose** (recommended) or **Node.js + PM2**, fronted by **Nginx + Let's Encrypt SSL**.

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
