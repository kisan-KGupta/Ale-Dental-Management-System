# Ale Dental system architecture

Status updated 30 September 2026: the synthetic workspace remains separate from the first persistent patient workflow. Local PostgreSQL, Prisma migrations, Better Auth sessions, protected patient and staff Route Handlers, and database-enforced branch/finance/scheduling constraints are in place. Authorised administrators provision staff accounts with a hashed, single-use, 30-minute password setup token; public staff signup is disabled. Real staff use `/app/live-patients`, while `/app/patients` remains a labelled demo. Hosting remains planned. See `manual-alignment-review.md` for incomplete business rules. The earlier vanilla prototype is preserved under `legacy/`.

## One application, two main experiences

The public website helps patients learn about the clinic and request a visit. The private workspace will help staff run the clinics. Both belong to one codebase and share the same brand components. In production, public visitors must never receive staff-only records. The current frontend contains fictional fixtures and offers demo roles; it has no private data or security boundary.

```mermaid
flowchart TD
    Patient[Patient browser] --> Public[Public website]
    Staff[Staff browser] --> Workspace[Staff login and workspace]
    Public --> Contracts[Typed data contracts]
    Workspace --> Contracts
    Contracts --> Mock[Frontend phase: synthetic mock adapter]
    Contracts -. Later integration .-> Server[Next.js server boundary]
    Server --> Guard[Session, permission and branch checks]
    Guard --> Services[Patient, scheduling, clinical and billing services]
    Services --> Prisma[Prisma data access]
    Prisma --> DB[(Central PostgreSQL database)]
    Services --> Storage[Private document storage]
    Services --> Jobs[Background jobs]
    Jobs --> Providers[Email and SMS providers]
```

The mock adapter and the future server implementation are alternative data paths. Production must never fall back silently to demo records.

## Application layers

| Layer                  | Responsibility                            | Example                                         |
| ---------------------- | ----------------------------------------- | ----------------------------------------------- |
| Routes/layouts         | URLs and public/staff navigation          | `/`, `/services`, `/login`, `/app/patients`     |
| UI components          | Accessible rendering and interaction      | Button, field, table, modal, calendar           |
| Feature modules        | Screen-specific workflows                 | Register patient, book visit, record payment    |
| Contracts/adapters     | Typed inputs, results, errors, pagination | `listPatients`, `requestAppointment`            |
| Server services, later | Access checks and business rules          | Ensure invoice belongs to the authorised branch |
| Persistence, later     | Transactional records and private files   | Invoice, payment, audit event, X-ray            |

Use Next.js route groups to give public and staff areas separate layouts. Keep server-only code out of client imports. A modular application is sufficient for this sole-developer project; separate microservices are unnecessary at this stage.

## Current implementation

The installed stack is Next.js 16.3.6, React 19.3.0, TypeScript 5.9.3, and Tailwind 4.3.3, with versions locked in `package-lock.json`. Custom CSS defines the brand and workspace components. No cloud services are configured.

Public pages live in `src/app/(public)`, including `/login` for the demo account picker. Workspace routes are currently handled by `src/app/(workspace)/app/[[...section]]/page.tsx`, which validates the route and renders an allowed section. A root demo-session provider preserves the selected role and branch during client navigation and resets on a full reload. The workspace components live in `src/features/workspace`.

Public booking uses `src/data/contracts/public.ts` and an asynchronous in-memory adapter. Workspace views use typed contracts, the reactive `workspaceStore`, and scope/finance functions in `src/lib/workspace.ts`. Keep changes in the shared mock store so records and reports update consistently; do not mutate imported fixture arrays.

Real API routes now cover Better Auth, scoped patient listing/registration, existing-ID branch attachment, and authorised staff provisioning. Protected calls check a database-backed session, active account, role permissions, and branch scope on the server. Patient and branch registration and audit writes use transactions. The public booking and original demo workspace still use synthetic in-memory adapters; they are not used as a backend fallback. No private uploads or production deployment exist.

## Planned expanded folder structure

```text
brain.md
docs/
  architecture.md
  frontend-plan.md
public/
  brand/ale-dental-logo.jpg
src/
  app/
    (public)/
      page.tsx
      services/page.tsx
      branches/page.tsx
      about/page.tsx
      contact/page.tsx
      book/page.tsx
    (auth)/login/page.tsx
    (auth)/forgot-password/page.tsx
    (workspace)/app/
      layout.tsx
      page.tsx
      patients/[patientId]/page.tsx
      appointments/page.tsx
      billing/page.tsx
      reports/page.tsx
      ...other workspace routes
    api/                       # introduced during backend work
  components/
    ui/
    brand/
    layouts/
  features/
    public-booking/
    patients/
    appointments/
    clinical/
    billing/
    reports/
    administration/
  data/
    contracts/
    adapters/mock/
    adapters/http/             # introduced during backend integration
    fixtures/
  lib/
    money.ts
    dates.ts
    validation.ts
  server/                      # later: auth, access, services, repositories
  styles/
prisma/                        # later: schema and migrations
tests/
```

This tree is a destination, not an assertion that these files exist. Create domain modules as flows are implemented. The supplied logo has already been copied unchanged to `public/brand/ale-dental-logo.jpg`.

## Public website and staff entry

Public routes contain only publishable information. Start with home, services, branches, about, contact, and an appointment request. A patient account is not required for the proposed initial request flow.

Proposed booking flow: choose branch → service → preferred date/time → contact details → review → request receipt. A preferred time is not a confirmed appointment. Staff review requests in their branch workspace and resolve availability before confirming.

Frontend mode labels submissions as demonstrations and sends no email/SMS. Later, the backend validates and stores requests, limits abuse, and exposes no private patient search to the public endpoint. Link a request to a verified patient during staff review; do not automatically merge identities by phone number.

Staff sign in through `/login`. Production role and branch come from the authenticated account. Demo role switching is only a clearly marked frontend testing tool. Recovery and invitation screens must not claim to send messages before integration exists.

## Identity, branch boundaries, and permissions

An organisation has many branches. A patient has one organisation-wide identity. Branch registration, visits, notes, appointments, invoices, payments, and documents belong to a branch.

| Actor           | Scope             | Planned access                                                   |
| --------------- | ----------------- | ---------------------------------------------------------------- |
| Public visitor  | Published content | Read site, submit own appointment request                        |
| Super Admin     | All branches      | Full application access; confirmed requirement                   |
| Admin Assistant | All branches      | Same application access, separate account; confirmed requirement |
| Branch Admin    | Assigned branch   | Proposed branch operations and administration                    |
| Receptionist    | Assigned branch   | Proposed registration, scheduling, check-in                      |
| Dentist         | Assigned branch   | Proposed own schedule and permitted clinical workflows           |
| Cashier         | Assigned branch   | Proposed billing and payments                                    |

Granular permissions for branch roles require confirmation. The backend checks authentication, action permission, and branch ownership on every read, write, export, file access, and report. It never trusts a branch ID sent by the browser. Central users may select all branches or one; ordinary users are restricted to their assigned branch.

Shared identity lookup needs a deliberately limited policy. Initial proposal: exact patient-ID lookup and identity verification, then register that patient with the new branch. Do not expose other branches' clinical notes, financial data, or broad patient lists during this lookup.

## Conceptual data model, implemented later

| Entity                            | Key relationships / rule                                                     |
| --------------------------------- | ---------------------------------------------------------------------------- |
| Organisation, Branch              | One organisation, configurable branch list                                   |
| User, Session, Role/Permission    | Individual account; central scope or one assigned branch                     |
| Dentist                           | One branch; linked staff account where applicable                            |
| Patient                           | Stable organisation-wide patient ID; phone is not unique                     |
| BranchPatient                     | Patient registration at a branch; unique patient/branch pair                 |
| AppointmentRequest                | Public request owned by selected branch; separate from confirmed appointment |
| Appointment                       | Patient, branch, dentist, optional chair, time interval and status           |
| Visit, ClinicalNote, Consent      | Branch-owned encounter and attributable clinical history                     |
| TreatmentPlan, TreatmentItem      | Linked patient/branch; proposed and performed work distinguished             |
| Service, BranchPrice              | Shared service definition with branch-specific standard prices               |
| Invoice, InvoiceLine              | Visit/branch/patient ownership, creator, historical service price snapshots   |
| Payment, PaymentAllocation        | Branch/patient receipt, receiver, invoice allocation and partial settlement   |
| FollowUp, TestRequest, TestResult | Linked to the originating visit and patient                                  |
| Document                          | Visit/patient/branch ownership, actor, and nullable private storage reference |
| AuditEvent                        | Actor, action, record, branch, time; limited sensitive payload               |

Store monetary values as integer paisa. Calculate balances from invoice and payment records; do not let the UI write a balance directly. Model timestamps as instants displayed in Asia/Kathmandu; model birth dates and other calendar-only dates separately. BS/AD conversion must use a validated implementation, never an approximate offset.

Saved billing reads the current branch price when issuing a visit invoice and writes service name and paisa price into each line. A completed treatment item may be referenced by only one line. The payment API locks the invoice row in PostgreSQL, recomputes outstanding inside the transaction, and creates the payment, allocation and audit events atomically. Unique request keys prevent duplicate invoices and payments. Receipts are views of immutable payment records with internal references; official numbering, tax, adjustments and refunds await clinic policy.

Clinical test requests, one text result per request, and document metadata now belong to a saved visit through composite visit/patient/branch keys. The clinical history endpoint reads existing authoritative records for one permitted patient and branch; it stores no copy. Document registration currently stores metadata only with a null storage key. The private storage boundary is disabled until a provider, upload authorization and download authorization are implemented; clients cannot supply storage keys or receive public file URLs.

Later transaction guarantees include prevention of overlapping dentist/chair bookings, duplicate payment retries, invalid overpayments, and concurrent updates losing data. Money changes and important clinical changes need an audit trail. Invoice numbering, tax, adjustments/refunds, signed-note amendments, and retention rules must be settled before production billing/clinical finalisation.

## Frontend contracts prevent a rewrite

The target design is for components to call typed feature operations rather than fixture arrays directly. The public booking flow already follows this boundary. Workspace read views are an initial fixture-backed implementation; introduce their operation contracts before adding mutations. The mock adapter should implement the same asynchronous contracts that the real integration will implement later. Use deterministic synthetic fixtures and a reset action; no real patient data.

Example operations: `listPatients(scope, filters, page)`, `getPatientRecord(id, scope)`, `createPatient(input)`, `listAppointments(scope, range)`, `requestAppointment(input)`, `createInvoice(input)`, `recordPayment(input)`.

All list contracts support empty results and pagination. Mutations return structured field errors and general errors. Include loading, not-found, forbidden, conflict, and retry states as appropriate. Mock permissions simulate the intended experience but provide no security guarantee.

Use a mock clock for reproducible appointment fixtures. Preserve one source of truth so payments update invoice balances and reports consistently. API DTOs are not database rows; a server should return only fields the caller may see.

## Reporting definitions

- Appointments: bookings by scheduled date and status; not automatically counted as visits.
- Visits: attended encounters according to the agreed completion/check-in definition.
- Unique patients: deduplicated patient identities within the selected scope and period.
- Work completed: performed treatment items, with the responsible dentist and branch.
- Invoiced amount: issued invoice amounts in the selected invoice-date range.
- Collections: actual payments received in the selected payment-date range.
- Outstanding: remaining amount due, with an explicit as-of date.

All reports show the branch scope and period. Reconcile displayed totals with their source records; do not present made-up percentage trends or dashboard values.

## Hosting and release shape

Local frontend development runs on Node.js with standard npm scripts. The eventual hosted system needs the Next.js app, managed PostgreSQL, private file storage, and a worker when background work is introduced. Keep development, staging, and production separate; use migrations and environment-specific configuration. No hosting provider is committed yet.

Before pilot: enforce access boundaries on the server, protect sessions, rate-limit login/public requests, verify file authorisation, reconcile finance, test backups by restoring them, and rehearse the small legacy import. Run operational testing with one branch before broader rollout.

## Sources and scope of research

Reviewed 2026-09-25. These inform patterns, not copied code, branding, or claims about Ale Dental.

- [CareStack scheduling](https://carestack.com/dental-software/features/scheduling): reference for location/provider filtering and acting on daily appointments.
- [Dentally](https://www.dentally.com/en-gb/): reference for bringing diary, patient management, and practice operations into one product.
- [Next.js project structure](https://nextjs.org/docs/app/getting-started/project-structure): framework reference for route groups and organising routes.
- [Ale Dental existing site](https://aledental.com.np/): search identified the clinic site, but direct retrieval failed in this pass. Its public content is not treated as a verified branch directory.
