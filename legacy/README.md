# Ale Dental UI wireframe

> **Project direction updated 25 September 2026:** Start with [brain.md](brain.md) for persistent context, [the architecture](docs/architecture.md), and [the frontend plan](docs/frontend-plan.md). The user rejected this prototype's visual design. A new blue/orange frontend using the supplied logo, plus a public patient website, is planned. The instructions below still describe the existing runnable prototype; the Next.js frontend and backend are not yet implemented.

A local, interactive, frontend-only prototype for reviewing the clinic workflow before building the production application.

## Run

With Node.js installed:

```sh
npm run dev
```

Open http://127.0.0.1:3000. No dependency installation is needed.

## Explore

- Choose a sample account on the login page, then select **Enter demo workspace**.
- Super Admin and Admin Assistant have equivalent central views with separate sample identities.
- Branch accounts are fixed to Butwal; sample navigation varies by role.
- Switch branches as a central user to compare patients, appointments, balances, and reports.
- Register a patient, book an appointment, change its status, create an invoice, and record a partial payment.
- Open a patient to review branch-scoped notes, billing, and document placeholders.
- Open **Login & access guide** for the planned real authentication flow.
- Sign out to compare roles. Refresh the page to reset all sample records.

## Boundaries

This is not a secure application. Login, branch filtering, and role navigation are browser-side simulations. There is no backend business logic, database, authentication, real upload, email, SMS, or durable storage. Do not enter real credentials or patient data. The small Node server only serves the three public prototype files on localhost.

All names, counts, prices, financial amounts, and clinical notes are illustrative. Butwal and Tansen are reference locations; branches 03–05 are placeholders. The sample date is 23 September 2026. Shared patient identity lookup is a proposed workflow still requiring agreement.

The fonts use Google Fonts with local sans-serif fallbacks. The rest of the prototype needs no external services.

## Structure

- `index.html`: page entry point and accessible modal container.
- `styles.css`: responsive layout, typography, and visual components.
- `app.js`: sample data, views, and in-memory interactions.
- `server.mjs`: allowlisted localhost static server.

## Production handoff

Use the approved screens as a reference for a Next.js/TypeScript implementation. Move permissions, branch ownership checks, validation, scheduling conflicts, invoice calculations, and payment transactions to the backend. Use integer paisa for production money. Add database constraints, persistent audit logs, secure authentication, private storage, backup recovery, and automated access tests before handling real data.
