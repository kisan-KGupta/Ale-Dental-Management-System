# Backend and database plan, explained

Status: implementation started 29 September 2026 at the user's request. Local PostgreSQL, Prisma migrations, synthetic seeds, Better Auth session endpoints, server permission checks, and the first persistent patient API are implemented. The existing demo UI remains separate while each workflow is integrated. No hosting or paid service has been created.

## 1. What each part does

| Part              | Proposed tool                                          | Purpose in this project                                                                                                   |
| ----------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| Frontend          | Existing Next.js, React and TypeScript                 | Pages, forms, tables, calendar and dashboard that staff use.                                                              |
| Backend           | Next.js Route Handlers and server-only domain services | Check access, validate inputs, apply clinic rules and save records. Keep it in this same repository.                      |
| Database          | PostgreSQL                                             | One central, permanent source of truth for all branches. Each operational record belongs to a branch.                     |
| Database access   | Prisma                                                 | Typed database queries and versioned migrations. Migrations describe database changes that can be applied consistently.   |
| Login             | Better Auth, proposed                                  | Email/password login, hashed passwords and database-backed sessions. Clinic permissions remain our own server-side rules. |
| Input validation  | Zod, proposed                                          | Check request fields on the server, even if the browser already checked them.                                             |
| File storage      | Private S3-compatible object storage                   | Store X-rays and documents outside the database; keep ownership and storage keys in PostgreSQL.                           |
| Local development | Docker Compose with PostgreSQL                         | Run a local database for development and integration tests. Use synthetic patients.                                       |
| Hosting           | Render Node web service + managed PostgreSQL, proposed | Run the Next.js server and database with separate development/staging/production configuration.                           |
| Source and checks | Private GitHub repository + GitHub Actions             | Keep code history, run tests and build before changes reach staging.                                                      |

The initial roadmap named Auth.js. Better Auth is now installed at a pinned version for clinic-managed email/password sessions. Staff sign-up is disabled, and permanent account provisioning and the real login screen are the next step. The existing Next.js version remains unchanged. Hosting and file-storage providers remain proposals; choosing them does not create accounts or incur charges.

## 2. How a request moves through the application

```mermaid
flowchart TD
    Browser[Staff browser: form or dashboard] --> API[Next.js server endpoint]
    API --> Session[Verify login session]
    Session --> Access[Check permission and allowed branch]
    Access --> Validation[Validate request fields]
    Validation --> Domain[Apply clinic business rules]
    Domain --> Prisma[Prisma database queries]
    Prisma --> DB[(Central PostgreSQL)]
    DB --> Response[Return only permitted fields]
    Response --> Browser
    Domain --> Audit[Save an audit event]
    Domain --> Files[Authorise access to private files]
```

The browser never connects directly to PostgreSQL and never receives the database password. Hiding a button is only a UI choice: the server checks the action again.

Example: reception opens a patient at Butwal. The server verifies the user's session, reads the account's assigned branch, checks permission to view patients and loads only the permitted record. If someone changes the URL to request a Tansen clinical note, the server refuses it.

## 3. One patient, separate branch records

`Patient` holds one shared identity and stable patient ID. `BranchPatient` records where the patient is registered. Appointments, visits, prescriptions, treatment items, tests, invoices and receipts each have a patient ID and a branch ID.

Example: ALE-00101 first attends Butwal, then Tansen. Both branches use ALE-00101. Butwal staff see Butwal clinical and financial records; Tansen staff see Tansen records. Central administrators can see both. Shared identity is not permission to read another branch's clinical history.

For a new branch visit, use exact patient-ID lookup and identity confirmation, then explicitly attach the existing identity to the branch. Do not automatically combine patients because their names or phone numbers match. The precise minimum identity fields disclosed during cross-branch lookup still need to be settled.

## 4. Accounts and permissions

- Super Admin and Admin Assistant have equivalent central access, with separate named accounts. Every significant action records the actual actor.
- Branch staff have one assigned branch. A dentist also belongs to exactly one branch.
- Roles govern actions such as viewing patients, adding notes, issuing invoices, collecting payments and changing prices.
- Admin-created accounts replace the demo role picker. There is no public staff signup. Use invitations/password setup, account deactivation, session expiry and password recovery.
- Read role/branch access from trusted server data, not from values the browser sends. Apply the same rule to exports and file downloads.
- Require stronger login protection for central administrators, rate-limit login attempts, use secure cookies and revoke sessions when an account is disabled.

Better Auth will handle login/session mechanics; it will not automatically understand clinic roles, branch boundaries or clinical rules. Those checks belong to our application.

## 5. Main database records

| Records                                                                    | What they represent                                             |
| -------------------------------------------------------------------------- | --------------------------------------------------------------- |
| User, Session, Role, Permission, StaffProfile                              | Login identity, access and branch assignment                    |
| Branch, Department                                                         | Clinic locations and departments                                |
| Patient, BranchPatient                                                     | Shared identity and branch registration                         |
| AppointmentRequest, Appointment, Visit                                     | Public requests, confirmed schedules and actual visits          |
| ClinicalNote, TreatmentPlan, TreatmentItem, Prescription, PrescriptionItem | Clinical work and medicine entries                              |
| FollowUp, TestRequest, TestResult, Document                                | Future visits, diagnostics and private file references          |
| Service, BranchPrice                                                       | Shared service definitions with branch-specific standard prices |
| Invoice, InvoiceLine, Payment, PaymentAllocation                           | Historical bills, receipts and partial payments                 |
| AuditEvent                                                                 | Who changed what, in which branch and when                      |

Use foreign keys, unique IDs and database constraints, alongside server validation. Keep date-only values distinct from timestamps. Display timestamps in Asia/Kathmandu. Introduce BS/AD conversion only with verified test cases.

## 6. Billing example

Suppose a branch's procedure price is NPR 10,000 and the patient pays NPR 4,000.

1. The server reads that branch's current standard price.
2. It copies the service name and price into an invoice line, keeping a historical snapshot.
3. It stores money as integer paisa: 1,000,000 paisa invoiced and 400,000 paid.
4. It saves the invoice, payment/allocation and audit entry in a database transaction. Either all required writes succeed or none do.
5. The remaining balance is calculated as NPR 6,000.
6. A later payment is a new receipt; it is not an edit to the first payment.
7. Retrying the same submission returns the existing result instead of charging twice. Concurrent payments must recheck the outstanding balance under a database lock/appropriate transaction isolation.

A later branch-price change cannot alter an existing invoice. Reports show invoiced amounts by invoice date, collections by payment date and outstanding balances as of the selected end date. Tax, official numbering, refund and void rules must be confirmed before production billing; the current receipts are samples.

## 7. Replace the mock data gradually

Today: page → mock operation → browser-memory records. Refreshing clears demo changes.

Later: page → typed API operation → authenticated server service → PostgreSQL. Refreshing reads the saved records again.

Keep the page layouts, typed input/result contracts, validation messages and workflow concepts. Some state and loading code will change; this is an incremental integration, not a promise of zero frontend changes. Server code must never import the demo singleton or fall back to sample data after a failed database request.

Proposed server layout:

```text
src/app/api/                  HTTP endpoints
src/server/auth/              Session configuration and account lifecycle
src/server/access/            Permission and branch checks
src/server/patients/           Patient services
src/server/scheduling/         Booking and visit services
src/server/clinical/           Notes, prescriptions and tests
src/server/billing/            Prices, invoices and payments
src/server/reports/            Scoped aggregate queries
src/server/audit/              Attributable event recording
src/data/adapters/http/        Frontend calls to the real API
prisma/                       Database model and versioned migrations
```

## 8. Implementation order and the frontend gate

The user has now authorised backend work before the remaining frontend acceptance work. The unfinished administration, reporting, and browser checks remain tracked; they are not assumed complete. Integrate each persistent workflow with the existing UI after its server-side tests pass.

Then build the backend in this order:

1. Local PostgreSQL, migration tooling and synthetic seed data.
2. Staff login, database sessions, permissions and branch isolation tests.
3. Shared patients and branch registration.
4. Appointments, conflict prevention and visits.
5. Clinical notes, prescriptions, follow-ups/tests and private files.
6. Branch pricing, transactional invoicing and payment receipts.
7. Patient/doctor/branch reports and audit queries.
8. Staging deployment, migration rehearsal, restore test and a one-branch pilot.

For each step: implement → test allowed and forbidden cases → connect the corresponding UI → verify the workflow. PostgreSQL integration tests must cover two branches, two simultaneous payments and double-booking attempts. Never use real patient data in automated tests.

## 9. Hosting and operation

Deploy the Next.js app as a server, not a static export, because it needs login and database endpoints. Keep the app and database near each other. Assess latency from Nepal, service terms, data-location requirements and costs before choosing a production region/provider. Use managed backups plus a tested recovery procedure; a backup without a successful restore test is insufficient.

Keep uploaded files private, validate uploads and issue short-lived authorised download links. Add a background worker for messages when communications are in scope, using an outbox/retry mechanism so a failed SMS does not undo a saved appointment. Do not add a Redis cluster or separate microservices until a measured need appears.

## Official references checked for the proposal

- [Better Auth installation and supported authentication](https://better-auth.com/docs/installation)
- [Better Auth database adapters](https://better-auth.com/docs/concepts/database)
- [Better Auth sessions](https://better-auth.com/docs/concepts/session-management)
- [Prisma migration concepts](https://docs.prisma.io/docs/orm/migrations/how-migrations-work)
- [Deploying Next.js on Render](https://render.com/docs/deploy-nextjs-app)
- [Render PostgreSQL backups and recovery](https://render.com/docs/postgresql-backups)
