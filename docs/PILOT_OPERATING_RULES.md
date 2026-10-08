# Ale Dental ERP — pilot operating rules checklist

**Status:** Draft for Ale Dental approval. Every default below is a **recommendation**, not an approved clinic policy or a claim that the software already enforces it. Record the clinic's decision, owner, and approval date before real use. “Required before pilot” means the rule and any needed workflow must be approved and verified before that activity starts.

The saved staff ERP currently supports branch-scoped patients, scheduling, visits, clinical records, invoices, partial payments, staff administration, reports, and audit events. Its `INV-` and `RCPT-` references are internal; saved billing has zero discount and no refund/correction flow. Clinical document records contain metadata only. The separate public/demo workflows use synthetic data.

## Billing

| Rule                        | Priority              | Recommended default — subject to clinic approval                                                                                                                                                             |
| --------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Invoice number format       | REQUIRED BEFORE PILOT | Choose a unique, sequential format for each branch and fiscal period, including the clinic's required identity fields. Do not treat current `INV-` IDs as official numbers.                                  |
| Receipt number format       | REQUIRED BEFORE PILOT | Choose a unique, sequential receipt format; each recorded payment gets one attributable receipt. Do not treat current `RCPT-` IDs as official numbers.                                                       |
| Tax, PAN, and VAT treatment | REQUIRED BEFORE PILOT | Have the clinic's accountant confirm registration details, tax applicability, display fields, rounding, and recordkeeping before issuing live invoices. Do not assume a tax rate or exemption.               |
| Discounts                   | REQUIRED BEFORE PILOT | Start with no discounts, as the saved billing flow does today; approve any later discount limit, reason, and authorizer before enabling one.                                                                 |
| Refunds                     | REQUIRED BEFORE PILOT | Do not issue an unrecorded refund. Agree on approver, method, reference to original payment, reason, and audit/reconciliation steps before taking refundable payments.                                       |
| Invoice corrections         | REQUIRED BEFORE PILOT | Preserve the issued original; use an attributable reversal/credit and replacement procedure approved by finance. Never silently edit an issued invoice.                                                      |
| Daily cash reconciliation   | REQUIRED BEFORE PILOT | Cashier counts collections against saved receipts at closing; a second authorized person reviews differences and signs off. Define cutoff, cash/card/bank handling, and discrepancy escalation.              |
| Invoice creator             | REQUIRED BEFORE PILOT | Assign `billing.write` only to named trained staff; suggest Cashier and Branch Admin at their branch, with central administrators for exceptions. Confirm whether service-only lines are allowed.            |
| Payment recorder            | REQUIRED BEFORE PILOT | Assign `billing.write` only to named trained collectors; suggest Cashier at the assigned branch, with an attributable central exception route. Separate collection and closing review where staffing allows. |

## Clinical

| Rule                          | Priority              | Recommended default — subject to clinic approval                                                                                                                                                                                                  |
| ----------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Clinical note amendments      | REQUIRED BEFORE PILOT | Keep the original and add a dated, authored amendment with a reason; agree who may amend and whether another clinician must review. Current saved notes are append-only.                                                                          |
| Clinical sign-off             | REQUIRED BEFORE PILOT | Assigned dentist reviews and signs clinical notes, diagnoses, treatment completion, prescriptions, and results before they are treated as final. Define any central clinical exception. Current records do not provide a full signature workflow. |
| Notes after visit completion  | REQUIRED BEFORE PILOT | Permit only a clearly marked late entry or amendment with author, timestamp, reason, and review; decide whether a completed visit may receive a new note.                                                                                         |
| Test result review/correction | REQUIRED BEFORE PILOT | Assign a clinician to review each result; retain the original, record a reasoned correction, and alert the treating dentist to a material change. Current flow stores one authored text result per request.                                       |
| Prescription correction       | REQUIRED BEFORE PILOT | Do not overwrite a saved prescription. Define cancellation/replacement, prescriber approval, patient communication, and audit steps before live prescribing.                                                                                      |
| Document retention            | REQUIRED BEFORE PILOT | Approve retention, access, export, and deletion/hold rules with clinic counsel or the responsible compliance adviser. Current document records are metadata only; no private upload or download is available.                                     |

## Scheduling

| Rule                           | Priority                | Recommended default — subject to clinic approval                                                                                                                                                                        |
| ------------------------------ | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Clinic hours                   | REQUIRED BEFORE PILOT   | Approve opening hours, holidays, and bookable hours separately for each branch; reject or manually review bookings outside them. Current conflict checks do not enforce hours.                                          |
| Doctor shifts and leave        | REQUIRED BEFORE PILOT   | Keep an approved schedule and leave record for each single-branch dentist; confirm availability before booking. Current checks cover active assignment and overlapping appointments, not shifts.                        |
| Booking horizon                | REQUIRED BEFORE PILOT   | Choose the earliest and latest bookable dates per branch; suggest limiting advance bookings until staffing calendars are reliable.                                                                                      |
| Cancellation cutoff            | REQUIRED BEFORE PILOT   | Define when staff may cancel/reschedule, who approves late changes, and how to inform the patient. Avoid assuming a penalty.                                                                                            |
| No-show policy                 | CAN DECIDE DURING PILOT | Record a no-show only after staff verify the patient did not attend; agree on contact attempts and rebooking during the supervised pilot.                                                                               |
| Emergency and walk-in handling | REQUIRED BEFORE PILOT   | Name the staff member who triages a walk-in; register the patient and create an attributable same-day appointment/visit without bypassing dentist availability or branch scope. Define urgent escalation outside hours. |

## Staff authority

Current seeded permissions are a starting point, not clinic approval. Super Admin and Admin Assistant currently have central scope and the same permissions. Branch Admin currently has broad branch permissions except central settings; Receptionist has patient/scheduling access; Dentist has clinical access; Cashier has billing and reports access. Review least privilege with the clinic before pilot.

| Rule                   | Priority              | Recommended default — subject to clinic approval                                                                                                                                                                                       |
| ---------------------- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Super Admin            | REQUIRED BEFORE PILOT | Own central configuration, all-branch oversight, exceptional access changes, and final approval of pilot setup; use a separate named account.                                                                                          |
| Admin Assistant        | REQUIRED BEFORE PILOT | Confirm the requested all-branch access, separate account, delegated approval limits, and who reviews this person's actions.                                                                                                           |
| Branch Admin           | REQUIRED BEFORE PILOT | Manage the assigned branch only; require central approval for exceptional finance/clinical powers and branch transfers. Review the current broad branch permission set.                                                                |
| Receptionist           | REQUIRED BEFORE PILOT | Register patients, schedule, check in, and manage branch appointments; no routine clinical or payment authority.                                                                                                                       |
| Dentist                | REQUIRED BEFORE PILOT | Work at one assigned branch; enter/review only permitted clinical records and prescriptions, with access to the needed patient and schedule context.                                                                                   |
| Cashier                | REQUIRED BEFORE PILOT | Create approved invoices, record payments, issue receipts, and reconcile branch collections; no clinical editing. Confirm whether reports access is needed.                                                                            |
| Staff deactivation     | REQUIRED BEFORE PILOT | Allow Super Admin/Admin Assistant, and Branch Admin only for approved accounts in their branch. Require a reason and review of open work; protect the last usable central administrator. Deactivation must revoke sessions.            |
| Role or branch changes | REQUIRED BEFORE PILOT | Require central approval for central roles, cross-branch moves, and dentists with history. Keep prior clinical/financial records at their original branch; do not relabel history. Confirm who may make routine within-branch changes. |

## Pilot data

| Rule                           | Priority              | Recommended default — subject to clinic approval                                                                                                                                        |
| ------------------------------ | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Synthetic test first           | REQUIRED BEFORE PILOT | Complete staff rehearsal with clearly labelled fictional patients, appointments, clinical entries, invoices, payments, and reports in a separate test environment.                      |
| Limited real-data import       | REQUIRED BEFORE PILOT | Import only approved fields after a verified backup and restore drill; test a small sample, reconcile patient IDs and balances, and obtain a clinic sign-off before importing the rest. |
| Git and tests                  | REQUIRED BEFORE PILOT | Never place real patient data, exports, credentials, or documents in Git, fixtures, automated tests, screenshots, or logs.                                                              |
| Data correction responsibility | REQUIRED BEFORE PILOT | Name a clinic owner for identity merges, appointment corrections, clinical amendments, and finance adjustments; require an attributable reason and review for each.                     |

## Open questions for Ale Dental

Enter the actual clinic answer in the last column; a recommendation above does **not** fill it in.

| Question                                                                                      | Why it matters                                               | Suggested default                                                            | Clinic decision |
| --------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------- | --------------- |
| What are the official invoice/receipt sequences and tax identity fields for each branch?      | Live documents must be accurate and reconcilable.            | Accountant-approved per-branch sequence; no assumed tax treatment.           | Pending         |
| Who may authorize discounts, refunds, and invoice corrections?                                | Saved billing has no such live workflow yet.                 | No discount; recorded reversal/credit only after approval.                   | Pending         |
| Who closes and independently checks daily collections, and at what cutoff?                    | Prevents unexplained cash and payment differences.           | Cashier closes; Branch Admin reviews.                                        | Pending         |
| Who signs, amends, and corrects notes, prescriptions, and test results?                       | Clinical records need accountable finalization.              | Assigned dentist signs; retain original and reasoned correction.             | Pending         |
| May staff add a note after a completed visit?                                                 | Prevents an unmarked change to historical care.              | Mark and review late entries.                                                | Pending         |
| How long are clinical records, audit logs, and document metadata kept?                        | Controls access, deletion, and recovery obligations.         | Set a written schedule with the clinic's adviser.                            | Pending         |
| What are each branch's hours, doctor shifts/leave, booking horizon, and cancellation cutoff?  | Current scheduling enforces overlaps but not these rules.    | Approve a branch calendar before live booking.                               | Pending         |
| How are no-shows, emergencies, and walk-ins recorded?                                         | Keeps daily visits and reports accurate.                     | Staff-confirmed status; triaged same-day booking.                            | Pending         |
| Which named people hold central, branch, clinical, and finance authority?                     | Seeded roles are broad and need clinic approval.             | Named accounts, branch scope, least privilege, central review of exceptions. | Pending         |
| Who may deactivate staff or move roles/branches, and how is the last central admin protected? | Prevents lockout and inappropriate access changes.           | Central approval for high-impact changes.                                    | Pending         |
| What legacy data is imported, who corrects it, and who signs off reconciliation?              | Shared patient IDs and opening balances must be trustworthy. | Small rehearsed import after backup and restore.                             | Pending         |

**Pilot sign-off:** Clinic owner: ______ · Clinical lead: ______ · Finance lead: ______ · Branch lead: ______ · Approval date: ______. Keep this document marked draft until all required rows have a decision and the resulting workflow is verified.
