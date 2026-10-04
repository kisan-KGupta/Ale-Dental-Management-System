# Ale Dental

A public clinic website and a modern staff workspace built with Next.js, React, and TypeScript. The supplied logo sets the deep blue and orange palette.

**Start with [brain.md](brain.md)** for project context, [the architecture](docs/architecture.md), [the backend plan](docs/backend-plan-explained.md), and [the frontend plan](docs/frontend-plan.md).

## Run locally

Use Node.js 22 or newer and npm. Open this folder in VS Code or Antigravity, then run:

```sh
npm ci
npm run dev
```

Open [the website](http://127.0.0.1:3000) or [staff demo access](http://127.0.0.1:3000/login). The frontend demo still uses synthetic in-memory data. The real API requires the local database setup below.

## Local PostgreSQL and Prisma

Install Docker Desktop, start its engine, then copy `.env.example` to `.env`. Replace `BETTER_AUTH_SECRET` with a random 32-byte or longer value. Keep `.env` private. The example database password is for local development only.

```sh
npm run db:up
npm run db:migrate
npm run db:generate
npm run db:seed
npm run db:status
npm run db:test
```

PostgreSQL listens on `127.0.0.1:5433` and stores its data in a Docker volume. `db:down` stops the container without removing that volume. The seed contains only clearly labelled synthetic branches, patients, roles, and prices; it does not create a permanent staff login. For a local synthetic administrator, set `BOOTSTRAP_STAFF_EMAIL` to an `@example.invalid` address, `BOOTSTRAP_STAFF_NAME`, `BOOTSTRAP_STAFF_PASSWORD` (12+ characters), and `BOOTSTRAP_STAFF_ROLE=SUPER_ADMIN` in your private terminal, then run `npm run auth:bootstrap`. Never commit the password. The migration files in `prisma/migrations/` are the schema history. Use `db:migrate` for local changes and review generated SQL before committing it.

For a production-mode local preview, stop the development server first:

```sh
npm run build
npm start
```

## What works

- Public home, services, branches, about, contact, and preview data notice.
- Three-step appointment request with validation, editable review, and a printable demo receipt. It sends no appointment to the clinic.
- Six sample staff roles; central branch switching; branch staff fixed to their sample branch; sign-out and a session reset on refresh.
- Dashboard with figures calculated from the sample records, appointments, and weekly collections chart.
- Searchable patient directory, daily appointment list with date/status filters, and billing list with payment history and balance/status filters.
- Patient, appointment, and invoice detail dialogs.
- Finance reports with period selection, branch comparison, and CSV export of the displayed figures.
- Responsive public pages, workspace navigation, contained scrolling tables, and keyboard-accessible dialogs.

The staff workspace includes **interactive, in-memory sample workflows**: patient registration/editing, scheduling and visit status changes, clinical notes, treatment plans, tests, prescriptions and payment entry. Public demo requests appear in a staff review queue. Administration and reporting screens remain incomplete; see the [manual alignment review](docs/manual-alignment-review.md) for verified gaps. Refreshing the demo resets changes.

The backend foundation now has PostgreSQL, Prisma migrations, Better Auth email/password sessions, and server-side permission/branch checks. Public staff signup is disabled. `/login` offers real staff sign-in alongside the labelled demo. `/app/live-patients` reads and registers saved PostgreSQL patients; `/app/live-staff` lets authorised administrators create a staff account and issue a one-time password setup link. The original `/app` screens remain a separate synthetic frontend demo. No real patient data should be entered yet.

The home hero has waves across its entire background, a floating tooth and cursor movement. Use Pause/Resume animation; when your system requests reduced motion, use Enable animation to opt in. Asset details are in [hero-asset.md](docs/hero-asset.md).

## Explore the preview

At `/login`, choose **Super Admin**, then **Enter demo workspace**. Switch to Tansen to see branch-scoped patients and invoices. Search for `ALE-00101`, open a patient or invoice, and press Escape to close the dialog. Open Reports to compare a full week with the sample day and export CSV.

Sign out to try a branch role. Super Admin and Admin Assistant have equivalent central views with separate identities. Dentist uses their own schedule. These controls demonstrate the intended interface; all access checks are client-side simulations.

The fixture date is **26 September 2026**. All names, amounts, and patient records are fictional. Butwal and Tansen are illustrative locations; branches 03–05 are placeholders. Real branch details, service copy, and staff permissions still need confirmation.

## Checks

```sh
npm run typecheck
npm run lint
npm test
npm run db:test
npm run test:e2e
npm run build
```

`npm run check` combines types, lint, and unit tests. Browser tests use a separate headless Microsoft Edge instance by default. They start a local development server if port 3000 is free, or reuse the running preview.

On a machine without Edge, install Playwright Chromium and select its channel:

```sh
npx playwright install chromium
```

PowerShell:

```powershell
$env:PLAYWRIGHT_CHANNEL = "chromium"
npm run test:e2e
```

macOS/Linux:

```sh
PLAYWRIGHT_CHANNEL=chromium npm run test:e2e
```

Browser screenshots and failure traces are generated in `test-results/`, which is ignored by Git. See [the QA record](docs/qa-2026-09-26.md) for scope and results.

## Structure

```text
src/app/(public)/                 Public pages and demo staff entry
src/app/(workspace)/app/          Workspace routes and loading state
src/components/                  Brand, layout, icons, shared public sections
src/features/public-booking/      Interactive request form
src/features/workspace/           Session, shell, record views, dialogs, styles
src/data/contracts/              Typed public booking boundary
src/data/adapters/mock/           Asynchronous in-memory booking adapter
src/data/fixtures/                Synthetic public and workspace content
src/lib/                         Validation, Nepal dates, scope, finance calculations
src/server/                      Real database, session, access and patient services
src/app/api/                     Better Auth and protected patient Route Handlers
prisma/                          Schema, versioned migrations and synthetic seed
compose.yaml                      Local PostgreSQL
public/brand/                    Original supplied logo copy
tests/                           Unit and browser checks
docs/                            Architecture, frontend plan, QA
legacy/                          Preserved previous vanilla prototype
```

The earlier root `app.js`, `index.html`, `styles.css`, and `server.mjs` are retained for reference. The active `npm run dev` command runs Next.js. `npm run legacy` serves the old prototype; stop other servers on its port first. Its styling is not the approved direction.

## Next development loop

Read `brain.md` and the backend plan. Next, add admin-controlled staff provisioning and connect a real login and patient screen to the protected API. Then move appointment, clinical, billing and reporting flows one at a time. Keep the demo UI clearly labelled until each real path is complete; never fall back to mock data from a failed backend request. Private uploads, messaging, and deployment are later work. Do not enter real patient data in this preview.
