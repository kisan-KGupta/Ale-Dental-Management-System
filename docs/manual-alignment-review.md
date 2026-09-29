# Manual alignment review — 28 September 2026

## Result

Update, 29 September: the new billing module now implements branch prices, itemised price snapshots, discounts, partial payments, receipt references and retry validation in the mock store. Strict type/lint checks, 35 unit tests and a production build pass. Browser acceptance is pending because browser tooling fails to start. Findings below describe the original review; billing findings 2 and 5 have now been addressed in the frontend. Clinical/scheduling and administration gaps remain. Initial clinical patient IDs and appointment doctor branches were also corrected; full fixture reconciliation is still pending.

The interface covers many screens in the 12-page **Admin Manual for Ale Dental Clinic Management System**, but the application does **not** yet implement all of its workflows. It is a synthetic-data frontend, with changes held in browser memory. This review replaces the earlier claim that the complete manual architecture was implemented.

The manual is a reference for screens and workflows, not a complete business specification. The user's confirmed rules take priority: one patient ID across branches; branch staff see their own branch records; each dentist belongs to one branch; branch-specific standard prices; partial payments; Super Admin and a separate Admin Assistant with central access.

## Coverage against the manual

| Manual pages / area | Current implementation | Remaining work |
| --- | --- | --- |
| 1–3: public booking and login | Public pages, appointment request/review, demo staff-role entry | Real credentials, password recovery, sessions and notifications. Requests need staff confirmation; they are not confirmed appointments. |
| 4–5: dashboard and appointments | Scoped lists, booking review queue, scheduling/rescheduling and visit progression | Cancellation flow, full scheduling conflict rules, reliable availability and backend validation. |
| 6–8: users, departments, roles, employment groups/types | Navigation and mock management screens exist | Consistent create/edit/deactivate flows; permission selections must control access; server enforcement and audit trail. |
| 9: patients and follow-ups | Shared-ID patient directory, registration/editing, visits, treatment plans, test records and follow-up screens | Reconcile older follow-up fixtures with patient IDs, validate follow-up transitions, verified BS conversion. |
| 10: prescriptions | Patient-row Add prescription, patient history tab, medicine rows, branch/doctor validation, sample print view | Clinical review and signing, persistent prescriptions, amendment history and server permissions. No clinical validity is claimed. |
| 10: services billing | Sample invoices, payment history and partial payment recording | Validated invoice builder, branch prices, stable receipt IDs, retry protection and reconciliation. |
| 11: service categories | Mock category catalogue and amounts | Branch-specific standard prices, price history and invoice price snapshots. |
| 12: doctor view | Doctor overview and scoped appointment/patient views | Align all fixture doctor assignments and counts; verify the complete doctor workflow. |

## Corrections in this change

- The homepage uses a generated transparent tooth with gentle floating and cursor movement. Waves span the entire hero. Pause/resume works in code; the system reduced-motion preference is respected unless the visitor explicitly enables animation.
- Added prescriptions directly to permitted patient-directory rows and patient record history, including Super Admin and Admin Assistant. Branch and doctor selection are restricted to valid relationships. Other branches' prescriptions are filtered out of branch views.
- Prescription saves validate the patient, registered branch, doctor branch, date and medicine fields. Patient names come from the shared patient record; medicine rows are copied, and IDs are unique within the demo session.
- The patient/doctor headline counts now use the selected scope rather than adding invented numbers. Removed hard-coded BS dates rather than presenting them as conversions.
- Seed prescription identities now match patient IDs. Medicine examples are explicitly fictional. Removed unsupported accreditation and hero statistics.

## Findings to resolve before backend integration

1. **Access is simulated.** `src/lib/workspace.ts` and workspace navigation filter client data, but the fixtures ship to the browser. There is no actual privacy boundary or authentication. The permission matrix in `pdf-modules.tsx` does not replace the hard-coded demo role definitions.
2. **Billing validation is incomplete.** `createInvoiceBill` in `src/data/adapters/mock/workspace-store.ts` does not reject overpayment, invalid patient/branch pairs or invalid money values. `recordPayment` rejects ordinary overpayment but needs finite integer validation and stable payment IDs. Define discounts, voids/refunds, taxes and receipt numbering before finalising it.
3. **Scheduling rules need completion.** Conflict checking compares exact times rather than duration overlaps and offers an override. Creating a future appointment can update `lastVisit`; this should follow an attended visit. Add cancellation and explicit cross-branch patient attachment rules.
4. **Some older fixtures are inconsistent.** Appointment doctor IDs do not all belong to their appointment branches; some follow-up display names do not match the linked shared patient. Reconcile the full fixture set before using it for acceptance tests. The new prescription path validates the doctor relationship.
5. **Prices are global today.** `ServiceCategoryRecord` has one amount with no branch. Add a branch-price contract and copy the chosen price into invoice lines so later changes do not alter old bills.
6. **BS dates, notifications and documents remain partial.** Removed misleading static BS strings. Implement a verified date adapter later; no SMS/email delivery or private document storage exists.
7. **Reporting is not finished.** Central and branch finance summaries exist; full patient/doctor activity reports and exports need a common date range and reconciled records. The corrected dashboard counts do not establish full reporting acceptance.

## Recommended next frontend loop

Complete F8: a branch-price catalogue, validated invoice lines, discounts, partial payments and sample receipts that reconcile with reports. Then finish F9 permissions/admin flows and F10 reporting. Follow with whole-flow browser acceptance before adding database and real auth.

The original manual and local patient import workbook are intentionally excluded from GitHub. No real patient import was performed.
