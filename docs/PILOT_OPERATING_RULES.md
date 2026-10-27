# Ale Dental ERP — pilot operating rules checklist

**Status:** Draft for Ale Dental approval. Every default below is a **recommendation**, not an approved clinic policy or a claim that the software already enforces it. Record the clinic's decision, owner, and approval date before real use. “Required before pilot” means the rule and any needed workflow must be approved and verified before that activity starts.

The saved staff ERP currently supports branch-scoped patients, scheduling, visits, clinical records, structured lab orders/results, dental and lab invoices, partial payments, staff administration, reports, and audit events. Its `INV-` and `RCPT-` references are internal; saved billing has zero discount and no refund/correction flow. Clinical document records contain metadata only. The separate public/demo workflows use synthetic data.

## Nepal dates and localization

The calendar now displays BS alongside AD, while saved appointments use an AD date and Nepal local wall-clock time. The BS adapter covers 2070–2085 only. Its 2083 year boundary and Kartik 1 match published government calendars, but the full month-length table has **not** been independently approved for legal documents. Invalid AD dates are rejected instead of silently moving to another day. Displaying BS does not change the stored date or create a Nepal fiscal-year policy.

| Rule | Priority | Recommended default — subject to clinic approval |
| --- | --- | --- |
| Date of record | REQUIRED BEFORE PILOT | Keep one canonical AD date/time in storage; display both AD and BS where staff need them. Confirm which date appears on prescriptions, lab reports, invoices and receipts. Do not alter a saved date when switching display mode. |
| BS conversion | REQUIRED BEFORE PILOT | Approve an authoritative calendar source and cross-check every supported year/month before using BS as an official date. Reject unsupported dates; never approximate a BS month length. |
| Time and cutoff | REQUIRED BEFORE PILOT | Use `Asia/Kathmandu` for appointment times and daily reporting; approve each branch's close-of-day and a clear rule for records entered after midnight. |
| Fiscal period | REQUIRED BEFORE PILOT | Ask the accountant to define the fiscal-year boundary, sequence rollover and reporting cutoff. Do not infer an invoice sequence or tax treatment from the displayed BS date. |
| NPR and rounding | REQUIRED BEFORE PILOT | Keep integer paisa as the calculation unit. Have finance approve rounding and printed amount format before live invoices. |
| Nepal phone/address | CAN DECIDE DURING PILOT | Keep validated Nepal mobile numbers for appointment contact; confirm a structured district/municipality/ward address only if staff need it for their real workflow. |
| Nepali-language UI | CAN DEFER TO V2 | Keep clear English labels for the pilot; add translated labels after the clinic checks clinical and financial terminology. |

## Billing

| Rule                        | Priority              | Recommended default — subject to clinic approval                                                                                                                                                             |
| --------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Invoice number format       | REQUIRED BEFORE PILOT | Choose a unique, sequential format for each branch and fiscal period, including the clinic's required identity fields. Do not treat current `INV-` IDs as official numbers.                                  |
| Receipt number format       | REQUIRED BEFORE PILOT | Choose a unique, sequential receipt format; each recorded payment gets one attributable receipt. Do not treat current `RCPT-` IDs as official numbers.                                                       |
| Tax, PAN, and VAT treatment | REQUIRED BEFORE PILOT | Have the clinic's accountant confirm registration details, tax applicability, display fields, rounding, and recordkeeping before issuing live invoices. Do not assume a tax rate or exemption.               |
| Discounts                   | REQUIRED BEFORE PILOT | Start with no discounts, as the saved billing flow does today; approve any later discount limit, reason, and authorizer before enabling one.                                                                 |
| Refunds                     | REQUIRED BEFORE PILOT | Do not issue an unrecorded refund. Agree on approver, method, reference to original payment, reason, and audit/reconciliation steps before taking refundable payments.                                       |
| Invoice corrections         | REQUIRED BEFORE PILOT | Preserve the issued original; use an attributable reversal/credit and replacement procedure approved by finance. Never silently edit an issued invoice.                                                      |
| Daily cash reconciliation   | REQUIRED BEFORE PILOT | A designated collector counts collections against saved receipts at closing; a second authorized person reviews differences and signs off. Define cutoff, cash/card/bank handling, and discrepancy escalation. |
| Invoice creator             | REQUIRED BEFORE PILOT | Assign `billing.write` only to named trained staff; current Receptionist and Branch Admin access should be confirmed by the clinic, with central administrators for exceptions.                               |
| Payment recorder            | REQUIRED BEFORE PILOT | Assign `billing.write` only to named trained collectors; current Receptionist access should be confirmed by the clinic. Separate collection and closing review where staffing allows.                         |

## Clinical

| Rule                          | Priority              | Recommended default — subject to clinic approval                                                                                                                                                                                                  |
| ----------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Clinical note amendments      | REQUIRED BEFORE PILOT | Keep the original and add a dated, authored amendment with a reason; agree who may amend and whether another clinician must review. Current saved notes are append-only.                                                                          |
| Clinical sign-off             | REQUIRED BEFORE PILOT | Assigned dentist reviews and signs clinical notes, diagnoses, treatment completion, prescriptions, and results before they are treated as final. Define any central clinical exception. Current records do not provide a full signature workflow. |
| Notes after visit completion  | REQUIRED BEFORE PILOT | Permit only a clearly marked late entry or amendment with author, timestamp, reason, and review; decide whether a completed visit may receive a new note.                                                                                         |
| Test result review/correction | REQUIRED BEFORE PILOT | Assign a verifier and treating-clinician review rule. The new lab flow keeps result revisions and separate verification/release states, but a released-result correction policy is not approved. Preserve the original and communicate material corrections. |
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

Current seeded permissions are a starting point, not clinic approval. Super Admin and Admin Assistant have central scope. Branch Admin has broad branch permissions except central settings. Receptionist has patient, scheduling and branch billing access. Dentist has clinical access; LAB_TECH enters results, while LAB_VERIFIER separately verifies them. Legacy CASHIER accounts remain compatible, but new staff setup does not offer that role. Review least privilege with the clinic before pilot.

| Rule                   | Priority              | Recommended default — subject to clinic approval                                                                                                                                                                                       |
| ---------------------- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Super Admin            | REQUIRED BEFORE PILOT | Own central configuration, all-branch oversight, exceptional access changes, and final approval of pilot setup; use a separate named account.                                                                                          |
| Admin Assistant        | REQUIRED BEFORE PILOT | Confirm the requested all-branch access, separate account, delegated approval limits, and who reviews this person's actions.                                                                                                           |
| Branch Admin           | REQUIRED BEFORE PILOT | Manage the assigned branch only; require central approval for exceptional finance/clinical powers and branch transfers. Review the current broad branch permission set.                                                                |
| Receptionist           | REQUIRED BEFORE PILOT | Register patients, schedule, check in, and use current branch invoice/payment permissions only if the clinic approves the named employee as a collector. No clinical verification authority.                                             |
| Dentist                | REQUIRED BEFORE PILOT | Work at one assigned branch; enter/review only permitted clinical records and prescriptions, with access to the needed patient and schedule context.                                                                                   |
| Lab technician/verifier | REQUIRED BEFORE PILOT | Keep result entry and final verification as separate named authorities; approve who may release and correct a report. No billing or cross-branch access follows from a lab role.                                                        |
| Legacy Cashier         | CAN DEFER TO V2       | Existing accounts remain compatible. Decide whether to retain a separate cashier role later; new staff setup currently offers Receptionist for branch billing.                                                                          |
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
| Who closes and independently checks daily collections, and at what cutoff?                    | Prevents unexplained cash and payment differences.           | Designated collector closes; Branch Admin reviews.                          | Pending         |
| Who signs, amends, and corrects notes, prescriptions, and test results?                       | Clinical records need accountable finalization.              | Assigned dentist signs; retain original and reasoned correction.             | Pending         |
| May staff add a note after a completed visit?                                                 | Prevents an unmarked change to historical care.              | Mark and review late entries.                                                | Pending         |
| How long are clinical records, audit logs, and document metadata kept?                        | Controls access, deletion, and recovery obligations.         | Set a written schedule with the clinic's adviser.                            | Pending         |
| What are each branch's hours, doctor shifts/leave, booking horizon, and cancellation cutoff?  | Current scheduling enforces overlaps but not these rules.    | Approve a branch calendar before live booking.                               | Pending         |
| How are no-shows, emergencies, and walk-ins recorded?                                         | Keeps daily visits and reports accurate.                     | Staff-confirmed status; triaged same-day booking.                            | Pending         |
| Which named people hold central, branch, clinical, and finance authority?                     | Seeded roles are broad and need clinic approval.             | Named accounts, branch scope, least privilege, central review of exceptions. | Pending         |
| Who may deactivate staff or move roles/branches, and how is the last central admin protected? | Prevents lockout and inappropriate access changes.           | Central approval for high-impact changes.                                    | Pending         |
| What legacy data is imported, who corrects it, and who signs off reconciliation?              | Shared patient IDs and opening balances must be trustworthy. | Small rehearsed import after backup and restore.                             | Pending         |
| Which official AD/BS calendar source and supported years will the clinic approve? | Prevents incorrect dates on appointments and documents. | Store AD; display BS only after full month-table review. | Pending |
| Which date, time cutoff, and fiscal period appear on legal bills and daily reports? | Prevents reporting and sequence mismatches. | Accountant-approved branch cutoff and dual-date print policy. | Pending |
| Who verifies, releases, reviews, and corrects a lab result? | Separates technical entry from clinical accountability. | Named verifier; preserve revisions and notify treating dentist of corrections. | Pending |

**Pilot sign-off:** Clinic owner: ______ · Clinical lead: ______ · Finance lead: ______ · Branch lead: ______ · Approval date: ______. Keep this document marked draft until all required rows have a decision and the resulting workflow is verified.

Reference points for the clinic's review: [Kathmandu Metropolitan City BS/AD calendar](https://kathmandu.gov.np/en/calendar), [2083 BS official holiday/calendar notice](https://moha.gov.np/en/post/government-and-public-holidays-in-2083), [Ministry of Health digital EHR direction](https://digitalhealth.mohp.gov.np/electronic-health-records-2-0/), [Nepal Privacy Act, 2075](https://lawcommission.gov.np/content/12261/the-privacy-act-2075/), and [Inland Revenue Department FAQ](https://ird.gov.np/faq/). These sources guide review; they do not replace clinic, clinical or accounting approval.
