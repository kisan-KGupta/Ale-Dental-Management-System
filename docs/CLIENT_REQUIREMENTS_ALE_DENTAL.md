# Ale Dental client requirements foundation

Updated: 16 October 2026. This branch extends the existing staff ERP; it does not create a mobile application. Verification results are recorded in `brain.md` after execution.

## Clinic information supplied after the foundation

- Butwal Head Office branch head: **Manoj Ale**. This is a contact/leadership designation; it does not grant Super Admin login.
- System Admin Assistant: **Amit Kumar Kurmi**. Create an individual ADMIN_ASSISTANT account only after confirming his email and privately issuing a setup link.
- **Bhupu Sainik Dental Pvt Ltd** is associated with **Butwal Branch 2 (ALE-BTL-02)**, as confirmed by the client. Its legal/trading/display-name classification remains unconfirmed; do not print it as a legal invoice name until confirmed.
- Twelve client-supplied doctor names are stored exactly in `DoctorDirectory`: Dr. Birat Thapa, Dr. Santosh Kandel, Dr. Barsha Thapa, Dr. Manju Gubhaju, Dr. Sudha Kumari Ale, Dr. Pravina Kunwar Magar, Dr. Bishnu Poudel, Dr. Nashib Pandey, Dr. Gyanendra Jha, Dr. Joseph Bista, Dr. Binek Neupane and Dr. Pratikshya Neupane. Their specialty, qualifications, license, contact, branches and schedules remain unconfirmed. No login accounts or appointment eligibility are created by the directory seed. An approved administrator can assign multiple directory branches and link an existing active dentist account; existing clinical booking still uses its separate branch-validated staff profile. A directory affiliation alone never authorizes clinical writes or bookings.
- The client deferred adding signage photos. No photo-derived professional detail or photograph was added.

## Staff login and training-data operations

Normal `/login` is real Better Auth email/password sign-in against PostgreSQL. It does not display the synthetic demo entry. The explicit `?demo=1` preview remains isolated for automated and development workflows. There is no public signup or shared staff password.

For a local database with no active Super Admin, run `npm run auth:configure-local-admin` at the developer terminal. The command refuses non-local/production databases and refuses to create a duplicate active Super Admin. The authorized operator enters their own name and email; a single-use 30-minute setup path lets them choose a password in the app. If an active Super Admin exists, use that account. Do not place a real password in command arguments, Git, seed scripts, or clinic handoff notes. First production-admin provisioning requires a separate controlled deployment procedure.

After sign-in, Manage staff provides account creation, role and branch assignment, profile editing, activation/deactivation, setup status, unused-link renewal and recent account audit history. Optional phone and a visible Training flag distinguish locally prepared staff accounts. An administrator privately shares each individual's setup link. Role/branch changes revoke sessions. A branch user cannot grant central access or another branch. Existing-account forgotten-password recovery is **not yet implemented**. The required recovery procedure is: verify the employee's identity through a clinic-approved channel; suspend access promptly if compromise is suspected; issue a dedicated, short-lived, single-use reset link with only its hash stored; let the employee choose a new password; revoke old sessions; audit issuance and completion. Implement and test that dedicated flow before live use. Renewing an unused-account setup link must not be treated as a password reset. Never email a password in plain text.

`npm run data:preview-local` produces counts only and deletes nothing. The latest local preview found two clearly synthetic patients, three `@example.invalid` staff records, one real-or-uncertain patient, seven branches (five public and two internal synthetic), 125 lab catalogue entries and twelve doctor-directory entries. These counts describe the local development database, not the production clinic. The uncertain patient and all clinical, financial and audit history remain untouched. Candidate deletion requires individual review, dependency analysis, a backup and explicit operator approval; prefer a separate disposable client demonstration database.

## Scope and implementation order

| Area | Foundation in this branch | Follow-up / clinic decision |
| --- | --- | --- |
| Branches | Five public branches; central create/edit/deactivate controls; existing internal synthetic branches preserved | Confirm street addresses, phone numbers and opening hours; no destructive branch deletion |
| Patient registration | Retain the existing short name/optional-phone form, global patient ID and verified cross-branch attachment; add branch register numbers | Pagination and broader optional demographic entry |
| Staff | Existing account creation, one-time password setup, role assignment and deactivation; receptionist billing access; head-office affiliation | Confirm assistant's actual email; approved recovery policy |
| Lab | Branch-scoped test catalogue, five department choices, optional unit/range/method and editable prices | Structured orders, sample tracking, result values/flags, verification authority and amendments |
| Calendar | Saved appointments in a seven-day AD view, branch filtering and day-schedule links; Nepal local time | Reliable BS conversion with boundary tests, doctor shifts and collection/report dates |
| Billing | Additive DENTAL/LAB/COMBINED category field; preserve existing DENTAL invoice calculations and payment flow | Link approved lab order snapshots to invoice lines, separate receipts and combined statements; category alone does not implement lab billing |
| Print | Existing prescription/invoice/receipt views; protected, clearly labelled lab layout sample | Supplied report/invoice samples are not available in this attachment; approve logo/legal entity, numbering, signatures and page layout before real lab printing |
| Demo | Normal login shows real staff sign-in; explicit `/login?demo=1` remains an internal testing entry | Remove public demo routes entirely only after test migration if required |
| Patient QR | Random per-patient lookup token, authenticated scan route, patient summary, QR download/print and scan audit | Camera capture inside ERP and token rotation controls can follow |
| Report QR | Unique opaque tokens reserved on tests, prescriptions, invoices and payments; lab template reserves QR area | Authenticated report-specific lookup/printing; no public verification or public report endpoint enabled |

## Branch and numbering rules

Public branch codes are `ALE-BTL-01` (Butwal Head Branch), `ALE-BTL-02`, `ALE-BTL-03`, `ALE-PAL-01`, and `ALE-PAL-02`. Exact addresses and contact information remain unset rather than invented. Database-backed public cards reflect administrative edits. Existing B1/B2 synthetic branches are kept for development and regression tests, separate from the public directory.

Global patient numbers stay unchanged. Each BranchPatient registration receives an immutable-style number such as `ALE-BTL-01-P-000001`. A database trigger increments the branch counter under a row lock, so concurrent registrations cannot receive the same number. Existing branch registrations receive deterministic numbers ordered by registration time and patient ID. Branch codes cannot be edited through administration after creation. One patient visiting two branches keeps the same global ID and has two local register numbers.

## Roles and head-office control

- SUPER_ADMIN and ADMIN_ASSISTANT keep CENTRAL authorization. A separate `homeBranchId` associates them with Butwal Head Branch without changing the existing rule that a central account has no branch-scoped assignment. The existing ADMIN_ASSISTANT code represents the requested System Admin Assistant role; no duplicate role is introduced.
- BRANCH_ADMIN retains existing branch staff administration. Central settings permission controls branch management.
- RECEPTIONIST registers patients, books appointments, creates invoices and records payments/receipts. No new cashier account is needed. Legacy CASHIER accounts/fixtures remain compatible; new account setup no longer offers or accepts CASHIER.
- DENTIST keeps clinical and prescription permissions. LAB_TECH receives patient lookup and branch lab catalogue permissions, with no clinical signing or financial authority implied.
- Amit Kumar Kurmi is the designated assistant according to the client. No account/password is silently created without a confirmed email. A Super Admin should create the account using ADMIN_ASSISTANT and privately provide its one-time setup link.

## Lab and print direction

The initial catalogue uses only the test names provided by the client: CBC and differential counts, haemoglobin/RBC/platelets, renal/electrolyte/liver/lipid tests and fasting blood sugar. No patient results, prices, reference intervals or methods are copied or invented. Staff-entered prices are stored as integer paisa; blank means not configured, not free.

The older TestRequest/TestResult clinical workflow remains alongside the new catalogue-linked lab orders. New orders snapshot test names and configured units, methods and reference ranges; missing clinical values remain blank. Catalogue edits do not rewrite verified results. Verification and clinical review have distinct permissions and audit records. The clinic still needs to approve a released-result correction policy.

Concept references reviewed: [MediMaster](https://medimastererp.com/site/about-us) describes departments working from one patient record; [DentalPro](https://www.dentalproapp.com/) describes shared clinical, scheduling and financial workflows across branches. These support reusing Ale Dental's existing identity and access layers. No proprietary code or screen design was copied. Several products use the DentalPro name; confirm the intended product before a detailed comparison.

## QR security and doctor workflow

QR images are generated locally using [node-qrcode](https://github.com/soldair/node-qrcode); no lookup tokens or patient data are sent to a QR service. The URL contains a random token, never a name, phone, diagnosis or report content. It is a lookup identifier, **not authorization**.

1. Doctor/reception scans with the device camera or opens the QR link.
2. `/patients/scan/<token>` checks the current staff session. Without a session it redirects to login with a strictly allowlisted return route; external redirect URLs are rejected.
3. The server requires `patients.read`, an active patient and an active permitted branch registration. Unauthorized/missing patients return an unavailable response.
4. Successful lookup records `patient.qr_scanned` with actor and patient ID, never the token, then opens the patient summary.
5. The summary independently repeats authorization. Clinical visit/history links appear only with clinical permission; their destination APIs repeat branch/permission checks. A receptionist QR scan does not grant access to prescriptions or clinical reports.

Patient summaries show permitted branch registrations and recent appointments/visits. Existing visit pages provide prescriptions, tests and treatment history, and existing write permissions control additions. Report tokens currently have no public resolver. A photograph of any QR does not bypass staff login or branch isolation. Deployment must redact token paths from access logs and keep HTTPS/no-referrer/no-store behavior. Printed QR URLs must use the approved production application origin, not a development localhost URL.

## Future patient portal/app boundary — design only

Keep staff identity and patient identity separate. A future verified patient principal must map server-side to exactly one Patient record (or explicitly consented dependants under a later policy). Do not grant a Patient principal a staff role or access to staff dashboard APIs. Patient endpoints must derive their owner ID from the session rather than trusting a URL/body patient ID.

Future read-only features: own appointments, prescriptions, lab reports/report detail, approved invoices/receipts, and authorized QR resolution. Appointment requests may be offered if clinic policy permits. Patients cannot edit clinical reports or prescriptions. Staff and patient routes may share internal services only with explicit principal/ownership policies and separate tests.

Deferred: patient login/OTP, account matching/recovery, public report verification, QR self-service, mobile/React Native/Expo development, push notifications and automatic SMS/email. None is implied by the presence of a QR token. Confirm consent, report release, minor/dependant access, retention, and device/account recovery before implementation.

## Lab management and integrated billing implementation verified locally

The `feat/lab-management-billing` branch adds structured, persistent branch lab orders beside the older narrative `TestRequest/TestResult` visit records. Staff choose an existing branch patient, an active branch dentist and configured tests/panels. The order records collection, processing, result revisions, verification and release events. `LAB_VERIFIER` is the dedicated branch-scoped clinical verification role; Super Admin can oversee lab operations but does not inherit `lab.verify`. Results cannot be silently edited after verification. A correction policy for released results still requires clinic approval.

Configured branch test prices are captured on invoice lines when billed. An unconfigured price blocks billing; it is not treated as free. The existing Invoice/Payment records now support separate dental invoices, separate lab invoices and a single combined dental/lab invoice for an eligible visit. A read-only combined statement lists existing invoices and their payments without creating another receivable. Existing partial-payment, receipt and branch controls remain in use. `INV-` and `RCPT-` remain internal references until the clinic approves legal numbering, tax and correction policies.

Only released lab reports can open the official A4 print page. The report QR contains an opaque report-specific lookup token, and its route requires staff sign-in, `lab.read`, branch access and an audit event. There is no anonymous report access or patient portal in this branch. Branch address/phone fields print only when configured; reference ranges, clinical signatures and unapproved prices are not invented. The original client report sample was not available in this checkout, so visual comparison against it remains open.

Local verification on 2026-10-18 passed: all 16 migrations were applied; focused auth, client-foundation, billing and lab database tests passed 21/21; the patient QR regression and full lab-to-billing browser journeys passed; TypeScript, ESLint and the Webpack production build passed. The browser journey checked role and branch restrictions, invoice totals, payment allocation and duplicate-lab-billing rejection. These results establish local workflow verification, not pilot approval. Released-result correction, legal numbering/tax, and comparison with the unavailable sample report remain clinic decisions.
