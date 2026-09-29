# Frontend design and implementation plan

Status updated 28 September 2026: public website, demo booking and interactive staff workflows are built using in-memory data. F8–F10 remain partial; the presence of screens does not mean their business rules are complete. See `manual-alignment-review.md`. The latest hero extends animated waves across the full section with a floating, cursor-responsive tooth.

## Brand direction

Use the supplied `images.jpg` as the logo. It is a small raster image: render it at a sensible logo size, preserve its aspect ratio, and do not stretch it into a hero image. A higher-resolution original can replace it later. Use "Ale Dental" in interface text until the official name is confirmed.

Proposed tokens are visually derived from the logo, not an official brand specification:

| Token        | Value     | Use                                                      |
| ------------ | --------- | -------------------------------------------------------- |
| Brand blue   | `#24358B` | Primary buttons, links, active navigation                |
| Deep navy    | `#172451` | Strong headings and selected dark surfaces               |
| Brand orange | `#F58220` | Small highlights, selected illustrations, accent details |
| Canvas       | `#F5F7FC` | Workspace background                                     |
| Surface      | `#FFFFFF` | Cards, forms, tables                                     |
| Main text    | `#18243D` | Body copy                                                |
| Muted text   | `#61708A` | Supporting copy                                          |
| Border       | `#E2E7F0` | Subtle boundaries                                        |

Blue is the dominant action colour. Orange should be a deliberate accent; use dark text on orange and check contrast. Semantic success/warning/error states retain their own colours plus text/icons. Avoid using colour alone to convey status.

Use a clean sans-serif font, a consistent spacing scale, readable labels, restrained borders/shadows, and clear hierarchy. Public pages can be spacious; workspace screens need useful information density. Avoid giant marketing cards in the daily appointment workspace. Respect reduced-motion preferences.

## Public website composition

1. Header: real logo, services, branches, about/contact, clear appointment CTA, discreet staff login.
2. Hero: short patient-focused heading, helpful supporting text, appointment request and branch-finder actions. Use an original abstract illustration or approved clinic photo; do not imply a stock model is an Ale Dental doctor.
3. Services: concise overview with details and the next action, using approved content or clearly marked draft content in development.
4. Patient journey: choose a branch, request a visit, get confirmation, attend.
5. Branch finder: understandable location cards; include real contact information and maps only once verified.
6. About/care approach and common visit questions; no invented awards, testimonials, statistics, or outcome promises.
7. Closing CTA and practical footer with contact details, staff entry, and privacy information when ready.

A public appointment request is not a confirmed booking. Request form: branch, service, preferred date/time, name, phone, optional short note, review. Mock success must explicitly say that no request was sent. Do not collect clinical documents or extensive medical history in the initial public form.

## Workspace composition

Use a compact sidebar, a consistent topbar with branch scope, clear page headings, searchable records, and predictable primary actions. Group navigation into care, finance, and administration. Distinguish a central overview from a branch's daily work queue.

The overview prioritises appointments/arrivals, patient follow-ups, collections, and outstanding balances. Charts support decisions and must reconcile to the same underlying mock records as the tables. Patient detail keeps identity visible while moving between visits, treatment plans, billing, and tests/documents.

The appointment page needs a useful day/week calendar and an accessible list alternative. Filtering by doctor, date, branch, and status must work together. On small screens prefer the list view over squeezing a full weekly calendar onto the phone.

## Frontend delivery loops and acceptance

The table below defines the full first-release target. The current implementation status follows it. Finish the remaining flows before starting backend integration.

| Loop | Deliverable                                                                   | Evidence required                                                                                                      |
| ---- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| F0   | Next.js/TS scaffold, brand tokens, reusable components, mock adapter, layouts | Dev/build checks work; real logo loads; keyboard focus and basic responsive layouts checked                            |
| F1   | Public home, services, branches, about/contact                                | Navigation and CTAs work; mobile menu works; no fabricated public facts or broken assets                               |
| F2   | Appointment request, review, mock receipt                                     | Required fields/date validation; preserve values on errors; clearly labelled mock success; no double submit            |
| F3   | Staff login, recovery, demo roles, workspace shell                            | Login UI states; correct role navigation and branch scope; logout; mobile navigation                                   |
| F4   | Central and branch dashboards                                                 | Scope/period affect results; actual fixture totals; empty and loading states                                           |
| F5   | Patient list, registration, patient record                                    | Search/filter/pagination; validation; duplicate warning; branch-visible history; shared-ID concept respected           |
| F6   | Appointment calendar/list and request review                                  | Date/provider filters; create/reschedule/cancel; conflict feedback; check-in; branch scope                             |
| F7   | Visit notes, treatment planning, follow-up tests/documents                    | Linked patient/visit; draft/edit flows; pending/completed tests; truthful mock attachment states                       |
| F8   | Services/prices, invoice lines, receipts, partial payments                    | Integer-paisa calculations; price snapshots; balance/status/report updates; overpayment and retry states; print layout |
| F9   | Doctors/team, branches, settings/access, audit UI                             | Create/edit/deactivate mock records; single-branch dentist rule; central versus branch views                           |
| F10  | Patient/doctor/branch and finance reports                                     | Explicit period/scope; meaningful empty state; export/print reflects displayed data                                    |
| F11  | Whole frontend review and handoff                                             | Complete first-release journey; responsive/keyboard checks; build/type/lint checks; known limitations recorded         |

### Implementation status

| Loop | Current state                                                                                                                                                    |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F0   | Built: scaffold, brand, layouts, public adapter, responsive components, strict types and checks                                                                  |
| F1   | Built with draft public copy and explicitly illustrative branch details                                                                                          |
| F2   | Built and browser-tested: validation, review/edit, mock receipt, double-submit guard                                                                             |
| F3   | Demo roles, session, navigation, branch scope, logout and mobile drawer built; real-looking sign-in/recovery/invitation UI remains                               |
| F4   | Read-only dashboards built and fixture totals tested; broader period controls and simulated fetch failures remain                                                |
| F5   | Searchable directory and branch-scoped patient dialog built; registration/editing, duplicate feedback, pagination and full record tabs remain                    |
| F6   | Day list, date/status/search filters and detail dialog built; calendar, provider filter, request review, scheduling conflicts, reschedule/cancel/check-in remain |
| F7   | Not started in the new frontend                                                                                                                                  |
| F8   | Invoice list, status/search, payment history and computed balances built; price management, invoice lines, payment entry and print flows remain                  |
| F9   | Access explanation built; branch, doctor, team and audit administration remain                                                                                   |
| F10  | Finance period/scope comparison and CSV export built and reconciled; patient/doctor/work-completed reports and printing remain                                   |
| F11  | Current slice checked on desktop/mobile and through browser tests; complete operational journey cannot pass until the unfinished loops are implemented           |

The table above is the original 26 September checkpoint. Current status on 29 September: F5 patient registration/editing, F6 scheduling/review/progression, F7 clinical notes/treatment/tests and prescriptions are implemented in the mock store. F8 now includes branch prices, invoice lines, partial payments, receipts and seven additional billing tests. These flows still need whole-workflow browser acceptance. F9 administration and permission behaviour and F10 activity reports remain incomplete. See the latest handoff in `brain.md` for current checks and limitations.

Each form needs normal, invalid, submitting, failure, and success states where applicable. Each data screen needs loading, empty, populated, and error states. Include not-found/forbidden/session-expiry designs for the future real integration. Do not add controls whose only effect is an unexplained placeholder toast.

## Review loop

For every flow: define its acceptance criteria → implement → inspect browser at desktop and mobile sizes → run relevant behavioural checks → fix → document result and next action in `brain.md`.

Suggested review sizes: 1440px desktop, 768px tablet, 390px mobile, plus a narrow 320px check for public forms and core navigation. Check visible focus, labels, keyboard operation, modal focus/escape, readable errors, contrast, horizontal overflow, and large enough touch targets. Keep scrollable data tables contained rather than allowing the entire page to overflow.

Frontend acceptance includes this synthetic workflow: request appointment publicly → staff review → find/register patient → confirm appointment → check in → add visit/treatment → issue invoice → receive partial payment → verify remaining balance/report → schedule follow-up/test. This demonstrates frontend behaviour, not production readiness.

## Expansion backlog from the original roadmap

The first-release scope prioritises the complete daily workflow. These larger modules remain planned and require their own flows and acceptance criteria:

- Advanced odontogram and periodontal charting, richer consent and prescription workflows.
- Insurance and corporate billing.
- Inventory, pharmacy, purchasing, and stock movement.
- Expanded laboratory/imaging integrations beyond initial follow-up requests/results.
- SMS/email communications and job management.
- Staff commissions/payroll rules.
- Authenticated patient portal, distinct from the public website.
- Advanced dashboards, audit/compliance controls, and IRD integration.
- Nepal localisation expansion: reviewed Nepali copy and validated BS/AD display where needed.

Do not call the entire 22-phase product complete after F11. F11 means the agreed first-release frontend is complete. Revisit pilot needs before moving any expansion module into that release.

## Research references

- [CareStack scheduling](https://carestack.com/dental-software/features/scheduling): inspiration for a daily appointment view with useful branch/provider filters and actions near relevant records.
- [Dentally](https://www.dentally.com/en-gb/): inspiration for an integrated diary and patient-workflow approach.

Use these as functional references. The blue/orange design, components, and layouts will be original to this project. Marketing descriptions are not evidence that we tested these products' authenticated interfaces. No third-party source code or assets were copied.
