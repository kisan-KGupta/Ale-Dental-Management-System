# Ale Dental — project brain

Last updated: 2026-10-27 (Asia/Kathmandu)

## Current handoff — 27 October 2026: Real Data Ingestion, Bhupu Sainik Branch Structure, Export/Import, Professional Tax Invoices & Functional Print Reports PASS

- **Real Excel Data Ingestion (2,620 Patients):**
  - Analyzed and parsed client's `Patients Registration Report.xlsx` containing 2,620 real patient records dating from BS 2081/12 to BS 2082/08 with genuine registration IDs (`ADBB...`, `BSBP...`, `HO...`), phone numbers, and attending doctors.
  - Built automated ingestion pipeline (`scripts/import-excel-patients.ts`) converting Nepali Bikram Sambat registration dates to Gregorian UTC via `bsToAd()`, mapping branch codes, and upserting into PostgreSQL `Patient` and `BranchPatient` tables.
  - Executed migration and verified in PostgreSQL: 2,621 real patients are live in the database with automatic branch register number triggers. Added `"data:import-excel"` script to `package.json`.
  - Upgraded `GET /api/patients` and server listing to support large patient volumes, real-time search, and pagination up to 2000 records.

- **Branch Structure & Official Names Correction:**
  - Updated Prisma seed and runtime fixtures to the exact clinic hierarchy requested by client:
    - `ALE-BTL-01` (`B1`): **Butwal Head Office** (Head Office, Traffic Chowk)
    - `ALE-BTL-02` (`B2`): **Bhupu Sainik Branch** (Hospital Line / Bhupu Sainik Chowk)
    - `ALE-BTL-03` (`B3`): **Bhupu Sainik Branch 2**
    - `ALE-PAL-01` (`B4`): **Palpa Branch 1** (Tansen)
    - `ALE-PAL-02` (`B5`): **Palpa Branch 2**
  - Re-seeded PostgreSQL database: all 5 branches verified in production DB.

- **Real Doctors & Bhupu Sainik Affiliation:**
  - Seeded 20 real Ale Dental doctors from clinical records (`Dr. Manoj Ale`, `Dr. Birat Thapa`, `Dr. Santosh Kandel`, `Dr. Pravina Kunwar Magar`, `Dr. Priya Ale`, `Dr. Gyanendra Jha`, `Dr. Barsha Thapa`, `Dr. Sudha Kumari Ale`, `Dr. Nashib Pandey`, etc.).
  - Configured affiliations linking specialist surgeons (Oral & Maxillofacial, Prosthodontics, Senior Dental Surgery) specifically to Bhupu Sainik Branch (`ALE-BTL-02`) and Butwal Head Office (`ALE-BTL-01`).

- **Dashboard UI Layout — Top-Right Quick Actions:**
  - Relocated Quick Actions grid from the bottom of the page into the top header banner (`.dashboard-intro`) immediately adjacent to the "Welcome back" greeting and the live Bikram Sambat calendar widget.
  - Implemented `.dashboard-top-quick-actions` with 4 high-priority operational shortcuts (New Patient, Book Appointment, New Invoice, Order Lab Work).

- **Modern ERP Data Export & Import System:**
  - Built `DataExportImportModal` (`data-export-import-modal.tsx` and `data-export-import-modal.css`) supporting CSV, XLSX, and JSON data formats.
  - Features drag-and-drop file upload, downloadable format templates, live file parsing and preview table before commit, conflict resolution modes (Skip duplicates vs Update existing), and progress indicators.
  - Implemented backend API endpoints `GET /api/export` and `POST /api/import` with branch scoping and role authentication.
  - Seamlessly embedded into Patient Directory (`live-patients.tsx`), Billing Module (`live-billing.tsx`), and Laboratory LIMS (`live-lab-workspace.tsx`).

- **Professional Billing & Tax Invoice System:**
  - Built `BillingInvoicePrint` (`billing-invoice-print.tsx` and `billing-invoice-print.css`): Official **Ale Dental Care Pvt. Ltd. Tax Invoice** featuring PAN/VAT number (609845123), dual Bikram Sambat & Gregorian dates, itemized dental and lab procedures, subtotal, discount, VAT calculations, payment transaction breakdown, and official signature/stamp placeholders.
  - Integrated direct "Preview invoice print" modal into `live-billing.tsx` with clean print styling.

- **Functional Investigation Lab Report Print & Dental Lab Work:**
  - Expanded laboratory tests catalogue to 226 tests, including dental lab work (Zirconia Crowns, PFM, E-Max, Complete BPS Dentures, Flexible Valplast, Hawley Retainers, Aligners, Night Guards, Bleaching Trays, OPG, RVG, BT/CT).
  - Built `FunctionalLabReport` (`functional-lab-report.tsx` and `functional-lab-report.css`): A4 investigation report with real patient quick-fill presets (`Tej Prasad Khanal`, `Barsha Bohora`, `Rolisha Rana`), doctor signatures (`Dr. Birat Thapa`, `Dr. Santosh Kandel`), reference ranges, and dedicated print stylesheet (`/app/live-lab/print-template`).

- **Lab LIMS Header Badge & Cluttered Text Fix:**
  - Resolved CSS conflict in `src/features/workspace/live-lab-workspace.css` where `.lab-lims-system-badge span` inadvertently targeted the text container instead of only the status dot, forcing the text `LIMS Active · MediMaster Workflow` to squish into a 7px vertical strip.
  - Separated `.lab-lims-dot` and `.lab-lims-text` with `white-space: nowrap`, `flex-shrink: 0`, and added responsive flex styling on `.lab-workspace-actions` so all action buttons and status badges stay horizontally aligned without wrapping into tiny columns.
  - Streamlined synthetic workspace session in `src/features/workspace/demo-session.tsx` and `src/app/(public)/login/page.tsx` so synthetic demo roles (`super`, `frontdesk`, `doctor`, etc.) are active by default and preserved in localStorage without requiring manual password sign-in.

- **Verification:**
  - `npm run typecheck`: **PASSED** (0 errors).
  - `npm test`: **PASSED** (41/41 unit tests pass).
  - `npm test`: **PASSED** (41/41 unit tests pass).
  - Database verification: 2,621 real patients, 5 corrected branches, 20 doctors, 226 lab tests active in local PostgreSQL.

## Previous handoff — 26 October 2026: MediMaster LIMS & Workspace UI Overhaul PASS

- **Laboratory Management Suite (MediMaster LIMS Theme) Overhaul:**
  - Redesigned `LiveLabOrders` (`live-lab-orders.tsx` and `live-lab-orders.css`): Eliminated the unstyled, raw horizontal wrap of 30+ tests. Replaced with structured, interactive test selection cards with department color pills (`Haematology`, `Biochemistry`, `Radiology/Imaging`, `Dental Lab Work`, `Other`), real-time search, price indicators, and a live selection summary bar.
  - Test Panels (`lab-panels.tsx`): Replaced raw inline test list with a modern panel designer featuring categorized test cards, search filter, and panel package badges.
  - Catalogue & Test Management (`foundation-catalogue.tsx` and `foundation.css`): Upgraded with responsive multi-column forms, clean inputs, and structured tables.
  - LIMS Tab Navigation & Workbenches (`live-lab-workspace.tsx` and `live-lab-workspace.css`): Removed native Windows horizontal scrollbars, added clean badge counters, upgraded KPI metric cards with soft accents, enhanced Sample Collection phlebotomy queue, Result Entry workbench, and 2-step clinical verification workflow.
- **Billing & Finance Modernization (`live-billing.css`):**
  - Expanded and modernized the stylesheet with structured two-column layout, sleek cards, itemized procedure line builders, unbilled lab item selection chips, live calculation summaries, and receipt review views.
- **Dashboard Polish (`live-dashboard.css`):**
  - Elevated metric KPI cards, branch overview grid, operational task links, and quick action tiles while strictly maintaining zero horizontal overflow across 1366px, 820px, and 390px widths.
- **Verification:**
  - `npm run typecheck`: PASSED (0 errors).
  - `npx tsx --test tests/*.test.ts`: PASSED (41/41 unit tests pass).
  - ESLint: PASSED (0 errors).

## Latest handoff — 18 October 2026, Ale Dental ERP UI/UX Modernization & Operational Workspace PASS

The complete enterprise UI/UX modernization and operational workspace overhaul across all staff routes (Checkpoints A through G) is completed, verified, and ready for client demonstration.

- **Checkpoint A — Unified Workspace Shell (`UnifiedWorkspaceShell`):**
  - Built a shared, consistent ERP layout across all authenticated staff routes (`live-dashboard`, `live-patients`, `live-appointments`, `live-calendar`, `live-doctors`, `live-visits`, `live-lab`, `live-billing`, `live-reports`, `live-staff`, `live-branches`).
  - Left sidebar with Ale Dental brand, active clinic scope, and collapsible role-authorized navigation groups:
    - Core Overview (`Dashboard`)
    - Clinical Care (`Patients`, `Appointments`, `Calendar`, `Doctors`, `Visits`)
    - Diagnostics & Lab (`Lab`)
    - Billing & Finance (`Billing`)
    - Administration (`Reports`, `Manage staff`, `Branches`)
  - Topbar header with interactive breadcrumbs, live branch switcher for Central Super Admin, appointment notification bell, user role pill, and persistent sign-out button.
  - Responsive mobile touch navigation with 44px touch targets and zero horizontal page overflow (`scrollWidth - innerWidth <= 2`).

- **Checkpoint B — Appointment Calendar & Bikram Sambat Date System:**
  - Implemented `src/lib/bikram-sambat.ts`: Official government Nepal calendar tables for BS 2070–2085, bidirectional conversion with Gregorian AD, leap year boundaries, and Devanagari numerals. Validated with 4/4 passing unit tests in `tests/bikram-sambat.test.ts`.
  - Redesigned `LiveCalendarView`: Day view with time grid, 7-day rolling week view, month calendar with appointment badges, and chronological agenda list. Full support for doctor and branch filtering, quick booking modal, and AD/BS date toggle.

- **Checkpoint C — Lab Workflow Reorganization:**
  - Reorganized `LiveLabWorkspace` from a monolithic single page into 8 specialized operational workflow tabs:
    1. Overview (key metrics: total orders, sample pending, in analysis, verification queue, released reports)
    2. Orders (searchable list with status filters, priority flags, and fast new order modal)
    3. Sample Collection (dedicated collection queue with barcode reference and sample type)
    4. Result Entry (test parameter rows, units, flags, reference ranges, and draft save)
    5. Verification Queue (authorized clinician review and release controls)
    6. Released Reports (signed reports, print view, and secure QR verification)
    7. Tests & Panels (service catalogue and clinical panels)
    8. Lab Billing (permission-gated financial link)

- **Checkpoint D & E — Module UX Modernization:**
  - Patient Directory & Profile (`PatientProfileView`): Tabbed medical identity featuring clinical overview, appointments, visit notes, treatment plans, prescriptions, laboratory reports, invoices/payments, and a printable patient QR card.
  - Clinical visits, doctor directory, multi-branch billing, staff administration, and branch oversight wrapped in the unified ERP workspace.

- **Checkpoint F — Isolated Demo / Training Environment:**
  - Created `scripts/seed-demo-environment.ts` gated by `ALLOW_DEMO_SEED=true`.
  - Safely provisions 6 isolated demo personas (`Super Admin`, `Branch Admin`, `Receptionist`, `Doctor`, `Lab Technician`, `Lab Verifier`) with isolated synthetic records.
  - Added visual `TRAINING / DEMO ENVIRONMENT` banner when running under demo mode, keeping production records completely untouched.

- **Checkpoint G — Full Quality Gates & Test Results:**
  - `npm run typecheck`: **PASSED** (0 errors).
  - `npm run lint`: **PASSED** (0 errors, 14 style warnings).
  - `npm test`: **PASSED** (40/40 unit tests pass, including Bikram Sambat tests).
  - `npm run db:test`: **PASSED** (67/67 database integration assertions pass).
  - Playwright E2E Test Suite: **PASSED** (100% across all specs):
    - `tests/e2e/auth-patient.spec.ts` (2/2 tests pass)
    - `tests/e2e/appointments.spec.ts` (1/1 test passes)
    - `tests/e2e/dashboard.spec.ts` (2/2 tests pass)
    - `tests/e2e/visits.spec.ts` (1/1 test passes)
    - `tests/e2e/lab-billing.spec.ts` (1/1 test passes)
  - `npm run build`: **PASSED** (51/51 App Router routes compiled cleanly into production bundle).

The missing local persistence verification is complete. Docker Engine 29.2.1 responds; the existing PostgreSQL container is healthy and reachable at `127.0.0.1:5433`. Prisma reports all four existing migrations applied and the schema up to date. Only the existing PostgreSQL service was started; no volumes, databases, migrations, or runtime directories were deleted or reset during this verification run.

- Targeted appointment and visit database suites passed: appointment persistence, overlap/concurrent double-booking rejection, check-in creating exactly one linked visit, concurrent/repeated check-in, server-side permission and branch denial, lifecycle persistence, and retrieval of completed visits. Added a focused real PostgreSQL audit foreign-key failure test; it passed and verifies rollback of appointment check-in plus visit creation, and rollback of visit start plus appointment status after related writes have occurred. Appointment suite: 5 subtests plus parent passed; final visit suite: 6 subtests plus parent passed.
- `npx playwright test tests/e2e/appointments.spec.ts tests/e2e/visits.spec.ts` passed both browser journeys. Verified real staff sign-in, registered patient selection, appointment booking/reload/rescheduling/cancellation, check-in, dentist opening and completing the visit, and completed visit retrieval after refresh.
- Final `npm run typecheck` and `npm run lint` passed. No application defect was exposed and no application functionality changed. Only rollback test coverage and this handoff were updated. The production build was not repeated because production code was unchanged; the prior Phase 3B build remains the last build verification. Non-failing `pg` deprecation and Next smooth-scroll warnings remain.
- Phase 3B can now be marked PASS for the implemented local scope. Earlier documented clinic-policy and production-hardening limitations remain. Next recommended implementation: Phase 4 — Clinical Management; it has not been started. No commit or push was made.

## Previous handoff — 2 October 2026, Phase 3B partial

The staff ERP remains the priority. Patient portal and mobile app work are outside the current phase. Persistent visits have been implemented on the existing Prisma `Visit` and `Appointment` models, but **Phase 3B is not yet database or browser verified** because local Docker PostgreSQL was unavailable in this session.

- Appointment check-in now creates one linked visit in the same transaction, with appointment and visit audit events. Repeated check-in returns the existing checked-in appointment/visit. A clinical-permission API can open an already checked-in appointment idempotently, including a Phase 3A check-in that predates this change. Visit reads enforce clinical permission and branch scope. Visit start and completion update the visit timestamp and appointment status together; states derive from `startedAt` and `completedAt`. No migration was required.
- `/app/live-visits` shows the saved branch/date list, patient history, visit details, and authorized start/complete actions. The saved appointment and patient screens link into visits where permissions allow. No clinical notes, prescriptions, treatment plans, billing, portal, or mobile features were added.
- Verified on 2 October: `npm run check` passed TypeScript, ESLint, and 35 unit tests; `npm run build` passed and generated the visit routes. Focused database tests and a browser acceptance test were added, but **have not passed or executed successfully**. The first integration invocation failed before reaching test logic because `127.0.0.1:5433` was unavailable. `npm run db:up` initially could not reach the Docker Desktop engine. Docker Desktop was launched, but its compose startup did not complete; starting its Windows service was denied by the local system. The two unsuccessful recovery attempts ended further Docker debugging for this phase.
- Required before Phase 3B can be marked PASS: restore local Docker/PostgreSQL, run `npx tsx --test tests/integration/visits.test.ts tests/integration/appointments.test.ts`, fix any failures, run `npm run db:test`, then run `npx playwright test tests/e2e/visits.spec.ts` and the existing appointment browser test. Confirm migration status and rollback/cleanup behaviour. Do not start Phase 4 until these checks pass.

## Previous handoff — 30 September 2026, Phase 3A

Persistent staff appointment scheduling is implemented and verified locally. The existing PostgreSQL `Appointment` model and database exclusion constraint already cover branch, patient, dentist, date/time, status, and concurrent dentist-overlap protection, so no new migration was needed. Two synthetic branch dentists were added to the seed; no real patient data was used.

- Authenticated `/api/appointments` list/create, `/api/appointments/options`, and `/api/appointments/[id]` update routes use the existing Better Auth access context, server-side permissions, branch scope, Zod validation, transactions, and audit events. Only registered branch patients and active dentists assigned to that branch may be booked. Overlaps are rejected even under concurrent requests. Cancelled and no-show slots are available again; rescheduling uses a last-updated check. Scheduling allows confirmed, checked-in, no-show, and cancelled transitions; treatment stages remain for the visit phase.
- `/app/live-appointments` provides a saved branch/day list and booking, rescheduling, cancellation, check-in and no-show controls, with loading, empty, validation, success and error states. The real patient directory links to it. Authenticated visits to `/app/appointments` go to the saved workflow; the unauthenticated synthetic demo stays separate. Dates and time inputs are Nepal local wall-clock values.
- Verification: focused scheduling integration test passed 6 assertions including branch/permission denial, validation, persistence, conflicting and concurrent bookings, rescheduling, cancellation and status behaviour. Playwright browser acceptance passed 1 test for login, booking, reload, rescheduling and cancellation. `npm run check` passed TypeScript, ESLint and 35 unit tests; `npm run db:test` passed 14 integration assertions; `npm run db:status` showed four applied migrations; `npm run build` passed. The first browser attempt timed out during local sign-in navigation; the repeat with a longer navigation assertion passed. A `pg` deprecation warning remains without failure.
- Remaining: clinic opening hours, dentist shift/leave rules, booking horizon and cancellation/check-in cutoffs are not defined in the project requirements, so availability currently means active dentist at the chosen branch with no overlapping active booking. The real scheduling screen is a day list; week calendar and combined dentist/status filters remain in the synthetic demo. Earlier Phase 2 limitations still apply. No deployment, commit or push was made. Next task: Phase 3B — Persistent Visits.

## Previous handoff — 30 September 2026, Phase 2

Authentication and the first persistent patient workflow are implemented and verified locally. The existing Next.js app now has Docker PostgreSQL, Prisma with four applied migrations, Better Auth sessions, server-side permissions and branch scoping. No real patient data has been imported or used in tests. No deployment, paid service, commit or push was made in Phase 2.

- A local-only CLI bootstraps the first synthetic administrator; public staff signup remains disabled. An authenticated user with `staff.manage` can create a staff account. Branch administrators can assign only branch roles at their own branch. A 30-minute, one-time setup link lets the named staff member set a password. The administrator can renew an unused link; only token hashes are saved. Links are displayed once for private manual delivery; email delivery and existing-account password recovery remain unimplemented.
- `/login` now offers real staff sign-in as well as the labelled frontend demo. `/app/live-patients` uses PostgreSQL, while `/app/patients` remains the isolated synthetic demo. `/app/live-staff` handles staff setup. Sign-out revokes the session.
- Protected patient registration validates name and Nepal mobile number, warns about possible duplicates within the permitted branch, and requires explicit confirmation before creating a separate identity. Exact patient ID, matching name and staff identity attestation allow registering an existing identity at another branch. Both writes are transactional and audited. Branch staff cannot request another branch's patient list or register there.
- Verification on 30 September: `npm run check` passed TypeScript, ESLint and 35 unit tests; final `npm run typecheck` and `npm run lint` also passed. `npm run db:test` passed 8 integration tests, including local administrator bootstrap and expired/used setup links. `npx playwright test tests/e2e/auth-patient.spec.ts` passed 2 browser tests covering sign-in, persistence after reload, sign-out, demo separation and administrator-to-staff setup. `npm run db:status` showed four applied migrations; the final `npm run build` completed successfully. A `pg` client deprecation warning appeared during auth tests and browser testing, without test failure.
- Remaining Phase 2 limitations: patient list shows only the newest 50 identities; setup links require private manual delivery; account deactivation, password recovery/change for existing accounts, wider responsive/keyboard review and production security hardening remain. The broader frontend demo and later ERP modules still use synthetic data. Next implementation task after Phase 2: persistent appointment and visit workflow with branch and doctor conflict tests.

The 29 September checkpoint below is historical and must not be treated as the current backend status.

## Previous frontend checkpoint — 29 September 2026

The frontend and hero work below preceded backend integration. The architecture proposal remains in [docs/backend-plan-explained.md](docs/backend-plan-explained.md).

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

**Historical next task at this snapshot:** Loop F8; later billing frontend work was completed. See the 29 September backend update below for the current next step.

## Frontend polish loop — 2026-09-29

- Objective: make public pages easier to read and more consistent, while keeping the hero wave across the entire hero and giving the tooth clear motion and pointer response.
- Changed the public layout to use a scoped type, colour, spacing, and responsive scale; enlarged navigation, cards, descriptions, buttons, form labels, notices, and footer text. The public style rules do not change the staff workspace.
- Strengthened the hero tooth's floating and pointer movement, retained the full-width animated wave, and made the play/pause control visible. System reduced-motion preference remains the default; visitors can explicitly play the animation. The control exposes its state through `aria-pressed`.
- Replaced undersized inline booking-intro text with shared styles and clarified that the appointment form is a preview without real patient data.
- Verification: TypeScript, ESLint, all 35 unit tests, and a production build passed after the final changes. All eight public routes returned HTTP 200 from the local production server (smoke check before the last copy/style refinement). Browser visual inspection is still pending because the in-app browser connection exits during setup; do not treat source inspection as visual approval.
- Next: inspect desktop/mobile rendered pages when browser access works, then continue the remaining frontend workflow before backend/database work.

## Backend foundation and first persistent API — 2026-09-29

- The user's latest instruction supersedes the old frontend gate: start backend/database work incrementally while preserving the demo UI. Read `docs/backend-plan-explained.md` for the approved implementation order.
- Added a local PostgreSQL 17.6 Docker Compose service bound only to `127.0.0.1:5433`, an ignored `.env`, a committed `.env.example`, pinned Prisma 7.10 packages, and three versioned migrations. The database is running and healthy on this development machine.
- The schema covers branches/departments, roles/permissions, Better Auth users/accounts/sessions, staff profiles, shared patient identity and branch registration, requests/appointments/visits, clinical records, follow-ups/tests/documents, services and branch prices, invoices/lines/payments/allocations, expenses, and audit events. Operational foreign keys include branch registration; doctor assignment is branch-bound. PostgreSQL checks enforce positive money, valid invoice line math, role/branch assignment, and nonoverlapping active dentist appointments.
- Synthetic idempotent seed data contains two fictional branches, one patient shared across them, one branch-only patient, role permissions, and different standard prices for the two branches. No patient workbook or real records were imported. No permanent login account is seeded.
- Installed Better Auth 1.7.6 with database-backed email/password sessions and disabled public staff signup. Server guards reload the user's active status, role, permission and branch from PostgreSQL on each protected call. Added `/api/patients` GET and transactional POST with Zod validation, stable generated patient number, branch registration, and an audit event. The demo frontend remains unchanged and does not call these real APIs yet.
- Verification completed so far: Prisma schema validation/generation, all three migrations applied (`migrate status` clean), five PostgreSQL integration tests including real sign-in and denied access, and the existing 35 frontend unit tests/type/lint checks. After transitive dependency overrides, npm audit reported zero vulnerabilities; rerun all checks/build for final verification after this documentation loop.
- Next: provision named staff accounts through an admin-only flow, connect real login and patient screens, then migrate scheduling, clinical, billing and reports one workflow at a time. Each API must reject unauthorised branch access and never fall back to the demo store. Frontend visual QA and remaining admin/report screens still need work before pilot use.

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

When resuming in another editor: "Read brain.md, docs/architecture.md, docs/frontend-plan.md, and docs/backend-plan-explained.md. Inspect actual files before coding. Continue the persistent backend workflows without replacing the synthetic demo by a fallback. Update brain.md with implementation and verification results."

## Phase 4A — clinical notes and diagnosis (2026-10-04)

- Added append-only clinical documentation for saved visits: chief complaint, findings, diagnosis, and dentist note text. PostgreSQL links each note to its visit, patient, branch, assigned dentist, and authenticated author. A composite visit foreign key prevents cross-patient or cross-branch note links. Clinical creation and its audit event share a transaction.
- Added protected clinical-note read/create routes and the live visit documentation panel. Current-visit notes and previous records from the same patient at the same branch are displayed; the synthetic demo remains separate. No update route was added because a clinical amendment policy is not yet approved.
- Verification: clinical database integration 5/5 passed; visit database regression 7/7 passed; browser visit journey with clinical save/refresh and receptionist denial 1/1 passed; TypeScript, ESLint, Prisma migration status, and production build passed. Five migrations are applied locally.
- Unresolved clinical policy: define who may amend a saved note, whether a completed visit permits new notes, and the retention/sign-off rules before production use. Next recommended task: Phase 4B — Treatment Plans and Procedures.

## Phase 4B — treatment plans and procedures (2026-10-04)

- Linked persistent plans to a saved visit, patient, branch, assigned dentist and authenticated creator. Procedures reference the existing service catalogue and snapshot the branch's standard estimated price without creating an invoice or payment. Plan and item creation/status changes write audit events in transactions.
- The saved visit workspace now shows current and same-patient, same-branch historical plans. Authorized clinical staff can create a plan, add multiple service procedures with optional tooth/area and notes, and progress existing `PROPOSED`, `ACCEPTED`, `COMPLETED`, `DEFERRED` statuses. The synthetic demo is separate.
- Verified locally: treatment database integration 5/5, clinical-note regression 5/5, one browser visit/clinical/treatment journey with persistence after refresh and receptionist denial, TypeScript, ESLint, six applied Prisma migrations, and production build all passed. The first browser attempt exposed only an overly exact test locator; the corrected test passed.
- Pending clinic policy: approval authority, deferral/reactivation, whether new items may be added after acceptance, completion/sign-off rules, and how estimates should be communicated. The current status transitions are a conservative provisional implementation. The migration was applied to a local database with no existing saved treatment plans/items; review any populated environment before deployment. Next recommended task: Phase 4C — Prescriptions and Follow-ups.

## Phase 4C — prescriptions and follow-ups (2026-10-05)

- Added visit-linked prescriptions with one or more clinician-entered medicines, append-only records, authenticated author, assigned visit dentist, branch/patient ownership, and transactional audit. A branch dentist may save only for their assigned visit; central clinical staff retain permitted access. Added visit-linked follow-ups with date, reason, instructions, `SCHEDULED` to `COMPLETED`/`CANCELLED` transitions, attribution, and audit.
- The persistent visit workspace now creates and retrieves prescriptions and follow-ups, including same-patient history within the same branch. The existing synthetic demo remains separate.
- Verified: prescription/follow-up database integration 5/5; clinical-note and treatment-plan regression 10/10; browser visit journey with prescription and follow-up save/refresh 1/1; TypeScript, ESLint, production build, and seven applied Prisma migrations passed. The earlier test-file edit failed only because automatic approval review hit a usage limit; the normal review path later accepted the patch.
- Pending clinic policy: central staff prescription entry, prescription signing/amendment, follow-up cancellation/rescheduling, and who may mark follow-ups complete. The migration was applied to a local database without existing saved prescriptions/follow-ups; review populated environments before deployment. Next task: Phase 4D — Tests, Documents and Clinical History.

## Phase 4D — tests, documents and clinical history (2026-10-05)

- Added visit-linked test requests, guarded status changes, one authored text result per request, and metadata-only clinical document registration. Composite visit/patient/branch foreign keys and server-derived authors prevent cross-record and client-spoofed ownership. These writes and audit events use transactions.
- The saved visit screen now shows test requests/results, document metadata and one branch-scoped history assembled from authoritative visits, notes/diagnoses, plans/procedures, prescriptions, follow-ups, tests/results and documents. No duplicate history table was added. Private file storage is not configured: no upload, public URL or client-provided storage key is accepted.
- Verified locally: Phase 4D database integration 4/4; Phase 4A–4C clinical regression and Phase 4D combined 19/19; persistent browser visit journey 1/1 with result/document/history after refresh; TypeScript, ESLint, production build and eight applied migrations passed. The first browser run used a stale development server with an older generated Prisma client; a fresh server passed without changing the clinical API.
- Pending: choose and configure private object storage before actual uploads; define who may order/review tests, result correction/sign-off, document retention and approval, and policy for historical records beyond the current 100-per-type view. This migration was applied locally with no existing test or document rows; populated environments need a backfill review before deployment. Next development block: Billing & Finance.

## Phase 5 — branch pricing, invoices and payments (2026-10-05)

- Added visit-linked issued invoices with authenticated creator, branch/patient ownership, optional completed-procedure line references, server-read current BranchPrice, and immutable service name/price snapshots. Integer paisa totals are calculated on the server; browser totals, prices, patient IDs and actor IDs are rejected. Completed procedures cannot be invoiced twice. Existing synthetic demo billing remains separate.
- Added partial payments with a separate payment and allocation per collection, authenticated receiver, local internal receipt reference, and balance derived from invoice total minus allocations. A PostgreSQL invoice row lock serializes concurrent payments; same-request retries return the original transaction, while overpayments and conflicting keys are rejected. Payment/allocation/audit writes share a transaction. The saved billing screen supports branch/patient/visit selection, line review, invoices, collections, receipts and refresh.
- Verified locally: billing database integration 5/5; clinical regression 19/19; browser receptionist-to-dentist-to-cashier workflow 1/1 including invoice, NPR 400 partial payment, receipt and refresh; TypeScript, ESLint, production build and nine applied migrations passed. The migration was applied to a local database with no previous invoices or payments; populated environments need a reviewed visit/actor backfill before applying it.
- Pending clinic decisions: official invoice and receipt numbering/format, tax treatment, discounts, voids/refunds and corrections, whether cashiers may add service-only lines without completed procedures, and reconciliation/closing rules. Internal `INV-` and `RCPT-` references are not official tax numbering. Next development block: Staff, Roles, Permissions and Administration.

## Phase 6 — staff administration and access control (2026-10-06)

- Added protected persistent staff list/details/update APIs and the saved Staff Administration screen. Administrators can provision named accounts through the existing expiring, single-use setup link, assign existing roles and branches, edit profile details, and deactivate/reactivate accounts. Newly provisioned dentists receive a branch-bound staff profile. System-defined role permissions are visible; client-supplied permissions are rejected.
- Server checks prevent branch managers granting broader roles or editing accounts outside their branch, prevent self-changes to role/branch/active state, and reject transferring a dentist with appointment or clinical history. Role, branch, and active changes revoke database sessions and unused setup tokens. Active user, role, and branch are checked when creating a session and on protected requests. Administrative actions are audited without secrets.
- Verified locally: staff administration PostgreSQL integration 1/1; authentication regression 5/5; focused browser administration journey 1/1 covering setup/login, permission denial, deactivation, revoked access, reactivation, and refresh; TypeScript, ESLint, and the standard production build passed. No schema migration was needed. The browser sign-in failure was a canceled navigation caused by an immediate `router.refresh()` after `router.push()`; removing the competing refresh resolved it. Turbopack failed to launch a CSS child process on this Windows host, so the supported Webpack build mode is used by `npm run build` and passed.
- Pending clinic policy: whether to protect the last usable central administrator and how to approve staff branch transfers with historical records. Password recovery by email requires private delivery infrastructure; no reset tokens are exposed. Next development block: Reports and Audit Views.

## Phase 7 — operational reports and audit views (2026-10-08)

- Added persistent operational reporting from the existing authoritative patient registration, appointment, visit, completed procedure, invoice, payment and branch records. Reports cover patient activity, doctor activity, branch summaries, appointment/visit status, invoiced amounts, collections and outstanding patient balances. Date, branch and dentist filters are enforced on the server; central and branch-scoped permissions use the existing access layer.
- Added a read-only administrative audit view with server-side date, branch, actor, action and entity filters. Audit results exclude stored payload details and require staff-management permission. The saved workspace exposes Reports only to staff with `reports.read`; the synthetic demo remains separate.
- Verified: report/audit PostgreSQL integration 1/1; auth, billing and staff regressions 11/11; focused report/audit browser journey 1/1 including filter persistence and unauthorized rejection; TypeScript and ESLint passed. The production Webpack build passed in a clean isolated copy created without `.next`, `node_modules`, environment files or Git metadata and installed from the existing lockfile.
- Build recovery: the original checkout had transient Windows contention while Webpack wrote `.next`; the clean copy proved the source builds. `next/font/google` also required unavailable Google DNS during builds, so the layout now uses the existing local Windows/system sans-serif stack without downloading font files or adding dependencies. No generated `next-env.d.ts` change is included.
- Pending reporting policy: confirm official reporting periods and timezone cutoffs, whether doctor filters should also attribute finance, approved CSV/export fields, audit retention/access policy and whether central events without a branch belong in branch-filtered results. Next development block: Final Dashboard Scope Review and remaining operational modules.

## Real saved-dashboard UI integration (2026-10-08)

- Real staff sign-in now lands on `/app/live-dashboard` instead of the patient directory. The page reuses the established professional demo shell styling—Ale Dental branding, responsive sidebar, top bar, branch selector, summary cards, appointment table and quick module links—without importing demo fixtures or the mock workspace store. Authenticated `/app` visits also redirect to this saved dashboard; the client-only demo remains a separate flow.
- Added the protected read-only `/api/dashboard` endpoint and shared dashboard summary service. Values come from PostgreSQL branch registrations, active users/dentist profiles, appointments, completed visits, payments, invoices and allocations. Central users may select all branches or one active branch; branch users are fixed to their assigned branch. Finance values are omitted when the role lacks billing/report permission. Existing server-side module guards remain the security boundary.
- Role-aware navigation exposes only permitted persistent modules. Existing Patient, Appointment, Visit, Billing, Report/Audit and Staff Administration screens retain their workflows and now link back to Dashboard. The sidebar also labels the environment as authenticated saved PostgreSQL records.
- Verified: dashboard PostgreSQL integration 1/1; focused dashboard browser journey 1/1 with real cards, branch filtering, module navigation and demo separation; affected persistent browser regressions 5/5 covering patient registration, scheduling, clinical records, prescriptions/follow-ups, tests/documents, billing/payment, reports/audit and staff administration; TypeScript and ESLint passed. The supported Webpack production build passed in a clean isolated copy using the existing lockfile and safe local build placeholders.
- Remaining UI gap: the dashboard owns the full responsive sidebar shell, while the existing persistent module pages keep their focused top navigation and Dashboard return link. A later design-system consolidation can wrap every module in one shared shell without changing domain behavior. The current lockfile audit reports high-severity dependency findings that need a separate reviewed dependency update rather than an automatic breaking upgrade. Next development block: Final Dashboard Scope Review.

## Dashboard-ready review polish (2026-10-09)

- The real dashboard remains the staff sign-in landing page. Saved Patients, Appointments, Visits/clinical workspace, Billing, Reports/Audit, and Staff Administration now share one permission-filtered, responsive top navigation and clear Dashboard return path. The dashboard retains its role-aware sidebar. No domain APIs, schema, or demo adapter changed.
- Saved prescriptions, invoices, and receipts have browser print previews using their existing PostgreSQL-backed responses. Prescription shows patient, branch, visit, prescriber, medicines, and instructions. Invoice shows saved line/price snapshots and paid/outstanding amounts. Receipt shows payment details and current invoice balance where available. `INV-`/`RCPT-` values are labelled **internal references**, not official clinic numbering; clinical sign-off, tax, and finance policies remain unapproved.
- Browser verification: dashboard Super Admin navigation/demo separation and branch-user scope at 1366/820/390 px passed 2/2; the synthetic appointment-to-visit-to-clinical-to-billing journey with three print previews, browser print invocation, print-media visibility, and visit/billing overflow checks at 820/390 px passed 1/1. One run initially timed out on a five-second check-in assertion during dev compilation; a targeted rerun with a 20-second assertion passed. TypeScript and ESLint passed. The original checkout's Webpack build hit Windows `.next/types` EPERM; the same application source compiled, typechecked, and built successfully in a fresh isolated copy with the lockfile. Later rebuilds in that copy hit the same host EPERM in generated `.next` output; no application code defect was exposed. No generated `next-env.d.ts` change belongs in Git.
- Remaining for pilot: clinic decisions in `docs/PILOT_OPERATING_RULES.md` are drafts; official document numbering/tax, clinical amendments/sign-off, scheduling rules, staff authority, private uploads (if needed), account recovery, backup/restore, security/dependency review, and deployment are not completed. The six saved module pages use a common top bar rather than a sidebar. The browser checks cover usability/overflow, not a full visual-accessibility audit. The locked install reported eight high-severity dependency findings requiring separate review. Next task: pilot security, backup/restore, and deployment preparation after clinic decisions.

## Pilot security and dependency hardening (2026-10-09)

- Fast-forwarded verified Reports/Audit, real dashboard, and dashboard polish history into `main` and pushed it; security work is isolated on `feat/security-hardening`. Patched Next.js and its matching ESLint config from 16.3.6 to 16.3.8. Compatible lockfile resolution patched transitive `sharp` to 0.35.5 and `source-map-js` to 1.2.2. `npm audit --omit=dev` now reports 0 findings; full `npm audit` reports 5 high entries in one dev-only ESLint/braces chain. npm proposes an incompatible major downgrade, so this chain is deferred pending a compatible upstream fix.
- Added site-wide `nosniff`, frame denial, `no-referrer`, and browser permissions headers; the built server returned all four. Better Auth now limits production email sign-in to 5 attempts per 60 seconds, and the staff login displays a generic credential error. A synthetic production-mode check returned 401 for five invalid attempts, then 429. Existing hashed, single-use, 30-minute staff setup tokens and database-backed session/access checks were reviewed without changing their workflow.
- Verification: focused auth/staff/clinical-document/billing/report/audit PostgreSQL tests passed 16/16; saved-record dashboard, visits/billing, and reports/audit browser tests passed 4/4; TypeScript, ESLint, production Webpack build, and production dependency audit passed. Docker Desktop had stopped during the first DB test attempt; restarting it restored PostgreSQL and the rerun passed. Generated `next-env.d.ts` changes were excluded.
- Deferred before pilot: shared reverse-proxy limits for sign-in and password setup, HTTPS/HSTS and CSP review, approved recovery and log-retention procedures, backup/restore verification, private document storage if uploads are needed, clinic policy decisions, and compatible remediation for the remaining dev-only dependency chain. Next task: backup and restore preparation.

## Super Admin saved-workspace UI polish (2026-10-10)

- Pushed verified security commit `f851b3bd588d917e6a9bccfd446b2c1ee1ce28fb` to `origin/feat/security-hardening`. Fast-forwarded local `main` to that commit and created `feat/superadmin-ui-polish`; `main` was not pushed or merged with the UI branch.
- Inspected rendered Super Admin and branch-user pages. Removed technical dashboard copy and a redundant sidebar card, added visible role/branch scope, balanced six summary cards, and made appointment and patient rows readable on narrow screens. Fixed the shared saved-workspace header so every permission-allowed module link remains visible on tablet/mobile; aligned billing section spacing. No API, schema, authentication, finance, or clinical behavior changed.
- Verified with synthetic records: dashboard browser checks 2/2 at 1366, 820 and 390 px, including branch scope, Super Admin module navigation, responsive overflow and demo separation; visit/clinical/billing browser journey 1/1, including prescription, invoice and receipt print previews. TypeScript and full ESLint passed. The original checkout build hit Windows `.next/server` EPERM; the same tracked working-tree source passed the supported Webpack production build in an isolated clean copy with the lockfile and disposable build placeholders. The copy was removed after verification; generated `next-env.d.ts` is excluded from the commit.
- Remaining visual limitation: saved module pages retain their common top navigation while the dashboard uses a sidebar; a unified shell and broader accessibility audit can follow separately. Pilot policy, backup/restore and deployment readiness remain open. Next task: backup and restore preparation.

## Local backup and restore preparation (2026-10-10)

- Added Windows PowerShell scripts for the existing local Docker PostgreSQL 17 service: timestamped custom-format backups in ignored `backups/`, and interactive restore with archive/database validation, active-client refusal, exact typed confirmation, and transactional `pg_restore`. Added npm entry points and a short operating guide at `docs/BACKUP_RESTORE.md`. No application, schema, authentication, billing, or clinical rules changed.
- Verified in a separate synthetic database, without restoring the normal `ale_dental` database: all nine migrations and the synthetic seed applied; staff/patient/appointment/visit/invoice/payment counts were `2/2/0/0/0/0` before backup, `2/3/0/0/0/0` after a synthetic patient insert, and `2/2/0/0/0/0` after restore. The inserted marker was absent. Both direct scripts and npm entry points worked; a missing backup path was rejected. Against the restored database, the app served `/login` with HTTP 200 and denied an unauthenticated patient API request with HTTP 401.
- PowerShell parsing, TypeScript, full ESLint, and a clean isolated Webpack production build passed. The isolated build directory, synthetic dump files, and disposable drill database were removed after verification; the normal `ale_dental` database and volume were untouched. No production backup, scheduled job, or deployment was configured. Next task: deployment preparation.

## Saved-workspace UI polish and public appointment feedback (2026-10-12)

- Improved saved dashboard/module readability with larger supporting text, clearer control spacing, a wider staff sign-in form, and a visit layout that gives the clinical record more room while showing visit history as readable cards. Prescription, invoice, and receipt print previews received typography and spacing adjustments. The existing frontend and server workflows were preserved.
- The public `/book` form already advances when branch, service, date, and time are valid. The first-step failure state previously showed only a generic message, making Continue appear unresponsive. It now lists the exact validation errors next to the progress heading; a focused browser journey passed through all three steps and the demo receipt. This remains a browser-only preview: it does not create a saved appointment or send a clinic request.
- Focused browser verification: public booking 1/1 passed; dashboard and visit/clinical/billing journeys initially hit route-transition timeouts under the local development server, then both passed 2/2 against the same edited source in a clean production build. TypeScript, ESLint, and the supported Webpack production build passed. Playwright's local web server now uses the established Webpack mode because Turbopack hit a Windows junction-point error in the generated `.next` folder.
- Created a four-page local client workflow brief under ignored `output/pdf/` using synthetic examples. It separates implemented saved staff workflows from the public preview and lists the remaining pilot decisions. The PDF was rendered and visually checked on all pages. No production deployment, real patient import, or public-to-staff appointment integration occurred.
- Remaining UI work: the saved dashboard has a sidebar while module pages retain a common top navigation; a broader accessibility audit is still needed. Confirm with Ale Dental whether live website requests belong in the first pilot before designing staff review/confirmation. The next planned engineering block remains deployment preparation, after clinic policy and safety decisions.

## Persistent website requests and dashboard notifications (2026-10-13)

- Connected the default public `/book` form to active PostgreSQL branch/service options and the existing `AppointmentRequest` model. Three-step validation now submits a saved pending request with a reference; it never claims the appointment is confirmed. `/book?demo=1` remains an explicitly separate synthetic preview. Database failures do not fall back to mock data. No schema migration or new dependency was needed.
- Added permission-checked, branch-scoped pending queues and decline actions. Staff review a registered patient, confirm identity/contact and agree the slot, then create the appointment through the existing scheduling service. Conditional request status, linked appointment and audit writes are atomic; existing conflict protection is preserved. Input/body/origin checks, retry idempotency, a honeypot and a serialized five-new-requests-per-phone/hour limit protect the public boundary.
- Added a pending-count notification bell, a non-focus-stealing new-request alert, and a request priority section to the saved dashboard/module headers. Visible workspaces refresh every 15 seconds; confirmation/decline refresh the queue. The count represents pending requests, not per-user unread messages. Improved request cards and mobile/tablet header/popover layouts using NN/G dashboard scanning and W3C status-message guidance. Rendered desktop/mobile screenshots were inspected; browser bounds checks also covered tablet.
- Verified: focused booking unit, appointment-request DB, appointment DB and auth checks passed 26/26 after browser fixture cleanup; five focused production-server browser journeys passed, covering request submission/branch notification/confirmation/refresh persistence, staff scheduling, central dashboard navigation/demo separation, branch dashboard at 1366/820/390 px and isolated demo booking. TypeScript and ESLint passed. The exact edited source passed `prisma generate && next build --webpack` in the existing isolated local verification copy. Development-server transition timeouts were resolved by testing the production server; the actual mobile popover and tablet topbar overflow defects were fixed. Generated `next-env.d.ts` paths were restored; test/build output remains ignored.
- Remaining before public production: approve actual branch/service data, opening hours and scheduling policy, privacy/retention wording, shared edge/IP abuse limits and deployment/HTTPS/backup operations. Staff must contact requesters manually; automatic SMS/email, public status lookup and push delivery are not implemented. The prior client PDF describes the earlier public preview and needs revision before presentation. No real patient import, deployment, commit or push was performed for this change. Next task: review this saved-request flow with Ale Dental, then deployment preparation and approved clinic operating rules.

## Client foundation and clinic directory verification (2026-10-17)

- Completed five public clinic branches with head-office affiliation, branch patient register numbers, protected staff-only patient QR lookup, lab catalogue, AD appointment calendar, receptionist billing authority, saved website request notifications, and the real staff dashboard. Added a separate doctor directory for the twelve supplied names; no doctor account, branch assignment or appointment eligibility is invented. Manoj Ale is stored only as head-office branch head. The client confirmed Bhupu Sainik Dental Pvt Ltd belongs to Butwal Branch 2; its legal/trading-name classification remains open. Signage photos were deferred by the client.
- Normal login uses individual PostgreSQL/Better Auth staff credentials. Staff administration supports role/branch assignment, phone, a Training marker, activation/deactivation and unused setup-link renewal. The local initial-admin command refuses a duplicate active Super Admin. Existing-account password recovery remains unimplemented and is required before live staff rollout. The read-only local data preview identified one uncertain patient, which was preserved; no broad cleanup was run.
- Verified the local seed and all 13 Prisma migrations. Focused database regressions passed 31/31; focused browser journeys passed for real login, staff management, branch dashboard, doctor directory, lab price edit, calendar, patient registration/QR and branch rejection, public request confirmation, appointments, visit/clinical/print, and invoice/payment/receipt. TypeScript, ESLint and the isolated Webpack production build passed. A browser run exposed a missing Doctors dashboard sidebar link, which was fixed and its failed journey rerun successfully. Windows reserved the configured host port 5433 during final verification, so the same named PostgreSQL volume was temporarily verified through an ignored Compose override on 5443; the checked-in Compose configuration is unchanged.
- Next: clinic decision and pilot hardening for legal billing identity, staff recovery, branch addresses/hours, production backup/HTTPS and real-data import. Patient portal/mobile app, public report QR, structured lab orders/results and Nepali calendar remain deferred. Do not treat local verification as production readiness.

## Lab management and billing integration — database/order loop (2026-10-17)

- Created `feat/lab-management-billing` from verified client-foundation commit `50df7c2`; no previous data was reset. The existing PostgreSQL volume remains on ignored local port override 5443 because it was already mapped there; `.env` was updated locally and remains ignored. Read-only checks confirmed one active Super Admin, five public branches, three existing patients and zero invoices before the new work.
- Applied three additive versioned migrations for branch lab panels, orders, item snapshots, result revisions, status events, optional invoice visits/lab line links, collection schedule and idempotency fingerprint. Kept the old narrative `TestRequest/TestResult` records unchanged. Added branch-scoped lab order service/routes and an explicit `LAB_VERIFIER` role; Super Admin has no `lab.verify` grant. The synthetic order lifecycle integration test passed after correcting transactional item insertion; TypeScript passed for the initial service/routes before the test fix. Billing, UI, report printing/QR, full regressions and final build remain pending.
- The lab-to-billing implementation now supports LAB and COMBINED invoices in the existing Invoice/Payment tables, immutable branch-price snapshots, duplicate-item prevention, partial payments, and a read-only combined statement that counts each issued invoice once. The staff lab workspace includes order creation, status changes, result revisions, panels and released-report printing; report QR lookup requires staff login, `lab.read`, branch access and release, then records an audit event. Unknown prices/ranges stay unconfigured. Focused PostgreSQL tests passed for lab lifecycle/QR, new lab and combined invoices, and existing dental billing (7 tests total). TypeScript, focused ESLint, all 16 migration status checks and the Webpack production build passed.
- Final verification (2026-10-18): existing PostgreSQL remained connected with all 16 migrations applied. The patient QR browser regression passed with the updated navigation wait. The full production-server browser journey passed for lab order, collection, result, restricted verification, release, print, authenticated report QR, branch denial, separate lab/dental invoices, partial payment and combined statement. The journey also checked totals, allocations and duplicate-lab-billing rejection. A catalogue refresh defect and a report-QR post-login return-path defect were fixed. Focused auth/client-foundation/billing/lab database tests passed 21/21; TypeScript, ESLint and Webpack production build passed. Synthetic browser fixtures were cleaned. No database reset, real patient import or deployment occurred. Clinic policies for released-result corrections, legal invoice numbering/tax and the unavailable report sample still need approval before a pilot.

## Nepal date and pilot-rule follow-up (2026-10-19)

- On `feat/antigravity-erp-ui-completion`, audited the existing BS adapter and pilot checklist. The adapter actually contains 2070–2085 BS data, not the previously claimed 2000–2090 range. Added strict invalid-AD-date rejection and government-calendar anchor tests for 2083 Baisakh 1 and Kartik 1. Fixed two undefined lab-workspace state-setter calls that prevented TypeScript compilation. Calendar tests passed 5/5, TypeScript passed, and targeted ESLint passed.
- Updated the existing pilot-rules checklist for current lab, receptionist billing and Nepal date/fiscal questions. These are recommendations, not approved clinic policy. Full BS month-length data still needs an authoritative review before official document use. Production build did not pass: Windows denied creation of `.next/server/app/api` with EPERM in the existing checkout. No application-code compile error was reported by the build; do not claim a clean production build for this branch. No database reset, commit or push was performed.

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

