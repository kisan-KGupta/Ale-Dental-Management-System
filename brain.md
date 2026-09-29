# Ale Dental — project brain

Last updated: 2026-09-29 (Asia/Kathmandu)

## Latest handoff — 29 September 2026

The user requests completion of the frontend and hero animation, followed by a clear explanation before any backend/database work. The proposed architecture is now explained in [docs/backend-plan-explained.md](docs/backend-plan-explained.md). It proposes Next.js server services, PostgreSQL, Prisma and Better Auth (an alternative to the original Auth.js suggestion), with hosting still a proposal. No backend/database packages, services or cloud resources have been created.

Completed since the older status below:

- Full-width hero waves behind both text and tooth; generated transparent molar, floating animation, cursor translation/rotation, pause/resume and explicit motion opt-in for reduced-motion users. Source: `src/components/brand/hero-visual.*`; asset provenance: `docs/hero-asset.md`.
- Patient-directory Add prescription and patient prescription history, validated patient/branch/doctor selection, medicine rows and a labelled sample print view. Four new prescription tests.
- Branch service prices, itemised invoices with price snapshots and discount reasons, partial/final payment forms, receipt references, same-request retry handling, invalid-money/overpayment rejection and printable sample invoice/receipt history. New files: `src/features/workspace/billing.*`, `src/lib/money.ts`, `tests/billing.test.ts`.
- Fixed the mock store snapshot publication so `useSyncExternalStore` rerenders after writes. Corrected inflated dashboard patient/doctor counts and removed static BS strings and unsupported public claims.
- Repaired initial clinical patient IDs and appointment doctor branch assignments. Some other older fixtures and clinical amount conventions still require review; do not claim the entire fixture set is reconciled.
- Manual coverage/gap review: `docs/manual-alignment-review.md`. The 27 September claim of complete manual implementation below is superseded by this review.

Verification: on 29 September `npm run check` passed strict TypeScript, ESLint without warnings and all 35 unit tests; `npm run build` completed successfully. Live browser verification remains incomplete: the browser tool's trusted process repeatedly failed to start. Earlier connection attempts returned a blocked browser error page despite a responding local server. Do not claim the latest hero, print output, mobile forms or whole workflow have passed visual checks.

Remaining frontend: administration/permissions behaviour, remaining scheduling and clinical validation, patient/doctor activity reports, full desktop/mobile/keyboard/print acceptance. An attempted activity-report patch was rejected before execution by the tool approval usage limit; it is not implemented. F8 is implemented in code and unit-tested, with browser acceptance outstanding. Backend starts only after the frontend gate and after explaining the proposed architecture to the user.

Git: initial frontend commit saved on `main`; private GitHub repository created at https://github.com/kisan-KGupta/Ale-Dental-Management-System on 29 September. Push verification is recorded in the task output. The `.git` directory was created by the sandbox account; elevated Git needs a command-scoped `-c safe.directory=D:/Dental-Management_System`. Do not change global Git trust. The local patient workbook, PDFs, environment files, screenshots and temporary scripts are ignored. Never stage real patient imports.

GitHub push completed: `main` tracks `origin/main` in the private repository. The production preview is served at http://127.0.0.1:3000 using `npm run start -- --port 3000`. Starting `next dev` encountered an internal Turbopack task-cache panic; production startup succeeded. Investigate the development cache before the next dev loop, without deleting source or user data.

Next action: restore browser verification, review remaining frontend gaps, and keep the older checklist below aligned with the actual implementation.

## Start here

This is the persistent project context for the developer and any coding assistant working in Codex, Antigravity, or VS Code. Read this before changing the project. Current user instructions take priority; update this file when a decision changes. Never treat a planned feature as implemented.

- Architecture: [docs/architecture.md](docs/architecture.md)
- Frontend, brand, and delivery loops: [docs/frontend-plan.md](docs/frontend-plan.md)
- Running the current application: [README.md](README.md)
- Verification evidence: [docs/qa-2026-09-26.md](docs/qa-2026-09-26.md)
- Brand source: [images.jpg](images.jpg), supplied by the user. Preserve the original.

## Objective and working agreement

Build a complete shared management system for Ale Dental's branches in Nepal, plus a public patient website. Every branch will use the application for daily work. The owner and an assistant need central oversight of patient activity, doctors, collections, and branch performance.

The user is the sole developer, assisted by the coding agent. Explain decisions in simple English. Keep the application understandable and maintainable by one developer. Work in this repository so it can later be opened in Antigravity or VS Code.

Requested sequence: architecture and project context first; then complete the frontend; then implement backend and database integration. Define data contracts during frontend work, but use synthetic mock data until the backend phase.

The previous wireframe's visual design was rejected on 2026-09-25. Do not reproduce its green palette or treat it as an approved design. Build a modern UI using the supplied logo's deep blue and orange.

## Confirmed business requirements

These came from the user's earlier task, "Plan Ale Dental system", and the current task.

1. This is the daily operating system for all branches, not just a reporting overlay on other software.
2. Expect approximately 4–5 branches; the final list, doctor count, and staff count are unknown. Administrators must be able to manage these records later.
3. One patient ID works across branches.
4. Ordinary staff can see only their own branch's records. Shared patient identity does not grant access to another branch's clinical or financial history.
5. Each dentist works at one branch. Do not implement multi-branch dentist assignments without a changed requirement.
6. Each branch sets its standard service prices. Issued invoices retain the price used when issued.
7. Partial payments are required. Follow-up visits can include tests and results.
8. There is a limited amount of existing data to migrate; format and quality are unknown.
9. Internet connectivity is good. An online-first application is suitable; offline synchronisation is not part of the initial scope.
10. Central reports must cover patients, doctors, work completed, and earnings. Report invoices, actual collections, and unpaid balances separately.
11. Super Admin and one Admin Assistant have full application access across all branches, with separate accounts and attributable actions.
12. A public landing page/simple website is required in addition to the staff workspace.

## Working technical decisions

The frontend stack is installed. Backend, database, authentication, storage, and hosting choices remain planned.

| Area                      | Direction                                                                                                                                              |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Structure                 | One Next.js application, with public, staff-auth, and workspace routes                                                                                 |
| Frontend                  | Next.js 16.3.6, React 19.3.0, strict TypeScript 5.9.3, Tailwind 4.3.3, custom shared components                                                        |
| Data during frontend work | Public booking uses typed contracts and an async in-memory adapter; workspace currently uses typed read-only fixtures; add its mutation contracts next |
| Backend later             | Next.js server code grouped by domain; server-enforced access rules                                                                                    |
| Database later            | One central PostgreSQL database, accessed through Prisma                                                                                               |
| Authentication later      | Established session/auth library; original plan names Auth.js; final library/version remains open                                                      |
| Documents later           | Private object storage with authorised access                                                                                                          |
| Reminders later           | Background worker/jobs when communications are implemented                                                                                             |
| Hosting later             | Managed application hosting + managed PostgreSQL + private storage; provider remains open                                                              |
| Nepal conventions         | NPR; integer paisa in contracts; Asia/Kathmandu; explicit date-only fields; planned BS/AD support                                                      |

Exact dependency versions are recorded in `package.json` and `package-lock.json`. Read this Next.js version's installed docs before framework changes, as directed by `AGENTS.md`. No cloud account, deployment, database, or paid service has been created.

## Build sequence

1. **Architecture/context:** this file, architecture, design direction, contracts, frontend checklist.
2. **Frontend foundation:** Next.js scaffold, design tokens, logo component, layouts, typed mock data boundary.
3. **Public website:** home, services, branch information, about/contact, and appointment-request flow.
4. **Staff entry and shell:** login UI, recovery UI, labelled demo roles, navigation, branch selector, responsive layouts.
5. **Daily operations:** dashboard, patients, patient record, appointment calendar/list, check-in, visit notes, treatment plans, follow-ups/tests.
6. **Finance and administration:** services/prices, invoices/payments, reports, doctors/staff, branches, settings/access, audit UI.
7. **Frontend acceptance:** complete the first-release screen matrix; inspect desktop/mobile; verify forms, empty/error/loading states and realistic end-to-end mock workflows.
8. **Backend and database:** schema/migrations, real auth/access, domain services, transactions, uploads, integration tests; replace mock adapters incrementally.
9. **Pilot and launch:** data import rehearsal, reconciliation, restore drill, staff testing at one branch, then expand.

The original 22-phase roadmap also includes advanced charting, insurance/corporate, inventory/pharmacy, lab/imaging, messaging, commissions, patient portal, and IRD integration. They remain in the expansion backlog; see the frontend plan. They are not silently removed or represented as complete. Public website work does not imply a patient portal is implemented.

## Loop engineering workflow

Working interpretation of the user's phrase: repeat a small, evidence-based implementation cycle. No special automation framework is assumed.

1. Read this file and inspect current code/status.
2. Select one coherent user flow and write its acceptance criteria.
3. Build it using shared components and the agreed data contracts.
4. Run relevant checks and inspect the rendered UI at desktop and mobile sizes.
5. Fix the issues found, then repeat the failed checks.
6. Record actual results, limitations, decisions, and the next step here.

Continue routine implementation and corrections within the authorised scope. Ask only when missing information materially blocks the work. Do not create a confirmation gate for every loop. Do not declare visual QA complete from code checks alone.

## Current state — 2026-09-26

| Item                                | Actual state                                                                                                                                                               |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Architecture and persistent context | Written and updated to distinguish implementation from the target architecture                                                                                             |
| Brand                               | Supplied JPEG preserved; unchanged copy at `public/brand/ale-dental-logo.jpg`; deep blue/orange UI built                                                                   |
| Active app                          | Next.js App Router frontend under `src/`, started with `npm run dev`                                                                                                       |
| Legacy prototype                    | Preserved under `legacy/` and in its original root files; not the active or approved UI                                                                                    |
| Public website                      | Built: home, services, branches, about, contact, data notice, and three-step demo appointment request                                                                      |
| Staff entry and shell               | Six demo roles, client-side session, scoped navigation, central branch picker, sign-out, mobile drawer                                                                     |
| Staff views                         | Dashboard, searchable patients, appointment day list, invoices/payment history, finance reports/CSV, settings/access; detail dialogs                                       |
| Data                                | Reactive in-memory workspace adapter (`workspaceStore`); patient registration, profile editing, duplicate warnings, multi-branch attachment, interactive appointment scheduling, dentist conflict checks, rescheduling, status progression, clinical visit notes, treatment planning (proposed vs completed items), diagnostic test/imaging tracking, and public booking review queue are active |
| Dates and finance                   | Fixed staff sample day 2026-09-26; live Nepal date for public form validation; integer paisa; payment-date collections distinct from invoice-date totals                   |
| Remaining frontend                  | Invoice line item builder/price catalog/payment entry (Loop F8), staff/branch admin views (Loop F9), report polish (Loop F10)             |
| Real auth, API, database, uploads   | Not built                                                                                                                                                                  |
| Deployment                          | Not performed                                                                                                                                                              |
| Verification                        | Type/lint/build clean and 24 unit checks passing (validation, duplicate detection, cross-branch linkage, review queue bridge, conflict detection, rescheduling, lifecycle status progression, clinical notes, treatment plan transitions, documents, finance reconciliation) |
| User visual approval                | Pending user feedback; no new approval gate is required to continue authorised frontend work                                                                               |

Current routes: `/`, `/services`, `/branches`, `/about`, `/contact`, `/privacy`, `/book`, `/login`, `/app`, `/app/patients`, `/app/appointments`, `/app/billing`, `/app/reports`, `/app/settings`. Workspace routing uses a validated optional catch-all; unknown sections return not-found. Selecting a demo account grants no real authentication. A full reload clears the demo session.

**Next task:** Loop F8 — Services & pricing catalog, interactive invoice line items, receipt generation, and partial/full payment recording (integer-paisa calculations).

## Frontend polish loop — 2026-09-29

- Objective: make public pages easier to read and more consistent, while keeping the hero wave across the entire hero and giving the tooth clear motion and pointer response.
- Changed the public layout to use a scoped type, colour, spacing, and responsive scale; enlarged navigation, cards, descriptions, buttons, form labels, notices, and footer text. The public style rules do not change the staff workspace.
- Strengthened the hero tooth's floating and pointer movement, retained the full-width animated wave, and made the play/pause control visible. System reduced-motion preference remains the default; visitors can explicitly play the animation. The control exposes its state through `aria-pressed`.
- Replaced undersized inline booking-intro text with shared styles and clarified that the appointment form is a preview without real patient data.
- Verification: TypeScript, ESLint, all 35 unit tests, and a production build passed after the final changes. All eight public routes returned HTTP 200 from the local production server (smoke check before the last copy/style refinement). Browser visual inspection is still pending because the in-app browser connection exits during setup; do not treat source inspection as visual approval.
- Next: inspect desktop/mobile rendered pages when browser access works, then continue the remaining frontend workflow before backend/database work.

## Open decisions — not blockers for initial frontend work

- Official public name: the project discussion says hospital; the supplied logo says "The Ale Dental Clinic". Use "Ale Dental" until official wording is confirmed.
- Final branch names, addresses, opening hours, phone numbers, real doctor profiles, services, approved photography, and public copy.
- The logo's address text differs from earlier branch references. Do not infer the branch list from the logo or publish old demo locations as confirmed.
- Safe cross-branch identity matching: propose exact patient-ID lookup with identity verification; broad cross-branch search is not approved.
- Detailed permissions for Branch Admin, Receptionist, Dentist, and Cashier. These are existing demo roles, not a fully approved production permission matrix.
- Whether public appointments remain requests requiring staff confirmation. This is the proposed first-release behaviour.
- Final auth library, host, email/SMS provider, import formats, invoice/tax/refund rules, and applicable IRD obligations.
- Which expansion modules the pilot branch actually needs before launch.

Use labelled synthetic data where these details are missing. Do not invent public claims, qualifications, testimonials, awards, opening hours, or treatment outcomes.

## Handoff instruction

When resuming in another editor: "Read brain.md, docs/architecture.md, and docs/frontend-plan.md. Inspect actual files before coding. Continue the next unfinished frontend loop. Keep backend and database implementation for the later phase. Use the supplied logo and record completed work and verification in brain.md."

## Decision log

| Date       | Decision / evidence                                                                                                                                                                                     |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-09-25 | Recovered prior confirmed branch, patient, dentist, pricing, payment, and admin rules from the earlier task                                                                                             |
| 2026-09-25 | User added public website, rejected old UI, supplied logo, requested architecture then brain.md, and specified frontend before backend/DB                                                               |
| 2026-09-25 | Proposed one application, separate route layouts, mock/real data adapters, and repeatable build–inspect–test–refine loops                                                                               |
| 2026-09-26 | Built the logo-based public site, validated demo booking, and a modern read-only workspace with six roles and branch-scoped views                                                                       |
| 2026-09-26 | Added unit and Playwright browser checks. Browser review found and fixed mobile table overflow and a development Strict Mode dialog lifecycle issue; added keyboard focus handling to the mobile drawer |
| 2026-09-26 | Preserved frontend-first scope. Workspace write flows and the complete operational journey are explicitly unfinished; README now describes the active Next.js app                                       |
| 2026-09-26 | Built Loop F5 (typed workspace contracts, reactive store, patient registration with Nepal mobile validation, live duplicate warnings, multi-branch assignment) and connected public booking to staff review queue. 16 unit tests and `next build` pass with 0 errors. |
| 2026-09-26 | Built Loop F6 (appointment scheduling with doctor conflict warning / override, rescheduling dialog, doctor filter, patient "Book visit" action, and live appointment status progression: Confirmed -> Checked in -> In treatment -> Completed). 20 unit tests, ESLint, TypeScript and `next build` pass with 0 errors. |
| 2026-09-26 | Built Loop F7 (clinical encounter notes, diagnosis/examination/prescriptions, treatment planning with tooth numbers, fees, and status transitions: Proposed -> Accepted -> Completed, diagnostic tests & imaging logs, and appointment encounter quick-actions). 24 unit tests, ESLint, TypeScript and `next build` pass with 0 errors. |
| 2026-09-27 | Implemented complete PDF Admin Manual architecture across all roles and enhanced hero section UI/UX: added Nepal accreditation badge (`नेपाल सरकारद्वारा स्वीकृत नेपालमै पहिलो मान्यता प्राप्त`), bilingual booking labels (`बिरामी अनलाइन दर्ता फारम`), 3D tilt & glowing sweep hover micro-interactions in hero, top bar red `+ Add New Registrations` button, Doctor Dashboard with Dr. Saandeep Aaryal greeting banner and doctor patient table (PDF Page 12), Pending Appointments approval queue (`View & Approve`), Organizational Units (Departments/Branches/Company), System & Security (Roles & Assign Permissions matrix), User Management (Employees, Employment Groups, Employment Types), Patients FollowUp Registration, Clinical Prescriptions, Patients Services Billing (Amount, Discount, Paid, Due), and Dental Services Category. All 24 unit tests and strict TypeScript typechecking pass with 0 errors. |


For each later loop append: objective, changed files, checks actually run, result, remaining issues, and next action. Keep this current-state section concise; move lengthy history into a separate log when necessary.

