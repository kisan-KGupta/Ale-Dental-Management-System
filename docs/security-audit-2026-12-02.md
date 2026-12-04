# Ale Dental security audit

**2 December 2026 · Frontend and backend · Local working tree**

**Keep the ERP on synthetic records pending release verification.** The most consequential application findings were cross-branch access to patient history, cross-branch bulk updates, and patient-like data tracked in Git. The working-tree fixes reduce exposure going forward. Earlier commits, other clones, past builds and downloads require separate review.

## Scope and method

The review inventoried 62 Next.js API route files, searched the active frontend for HTML injection sinks, local browser storage and downloads, and traced selected high-risk paths through server permissions and Prisma queries. These included authentication, password setup, patient profiles, data transfer, prescription photos, notices and public appointment requests. Review also covered dependency advisories, local persistence, error handling and audit events. The legacy prototype and any live infrastructure were outside the tested boundary. All executable checks used local code and synthetic inputs.

The framework for this review is the [OWASP Top 10:2025](https://top10.owasp.org/2025/). A route inventory establishes coverage of the search. It cannot establish that every object, field and role combination enforces the correct policy.

## Findings and disposition

| Priority | Finding and impact | Change or remaining action |
| --- | --- | --- |
| High | Staff viewing a patient registered at multiple branches could receive treatment plans, prescriptions, invoices and lab orders from outside their permitted registrations. The profile page and API had separate implementations. | Both now use the same server service. Each history query filters on permitted active registrations and its domain permission. Individual notifications now verify patient registration and obtain the patient name from the database. The API propagates failures and the patient edit response scopes its nested registrations. |
| High | Bulk patient update matched a global patient number. Bulk export included unscoped nested registrations. An unknown export entity selected the appointments query with the wrong permission. | The update predicate checks membership in the destination branch. Export filters nested registrations and rejects unknown entities. Creating a patient and their registration is now one database write. |
| High, provenance unresolved | Git tracked an import with 2,620 patient-like records containing names, phone and registration fields. Notification and dispensing JSON files also contained record data. The transfer dialog shipped identifying example values. | Moved the three data files byte-for-byte to ignored local storage under `private/` and updated their readers. Removed the embedded binary-file preview. Before sharing or deploying, the repository owner should establish provenance, review repository access and past artifacts, and coordinate any required historical cleanup. |
| High | Branch notice editors could list other branches’ drafts and modify notices outside their own branch, including global notices. | The store scopes listings and checks the existing and proposed scope for edits. Creation and deletion apply the same branch rule. |
| Medium | CSV exports quoted data but could still let spreadsheets interpret text as formulas. Several browser downloads interpolated text directly. | The API and identified browser report exporters use a shared CSV cell encoder for text, quotes and delimiters. JSON export preserves original values. |
| Medium | Bulk import consumed multipart bodies before checking access. Password setup and card upload accepted unbounded bodies. Card uploads could store arbitrary URL strings. | A shared API proxy checks browser origins on writes. Bulk import checks permission before buffering, limits file and row counts and rejects unsupported destinations. Password setup, booking and card routes count actual bytes. New card uploads accept bounded JPEG, PNG and WebP data with matching signature prefixes. Signature checks do not establish that an entire image is safe to decode. |
| Medium | Some notice and notification handlers returned exception messages. The shared handler logged entire exceptions. The transfer dialog indicated success after export failure. | The affected handlers now return a generic error and correlation ID for unexpected failures. The dialog reports failure, and the two file stores propagate persistence errors. |

## OWASP coverage and residual risk

| Category | Evidence reviewed | Remaining verification or risk |
| --- | --- | --- |
| A01 Broken Access Control | Session, active user, role and branch checks in `src/server/access/access.ts`. Profile, bulk transfer and notice fixes above. | Run two-branch, multi-role tests against migrated PostgreSQL, including signed-in print views, disabled accounts and direct resource reads. |
| A02 Security Misconfiguration | Reviewed Next response headers. Added CSP restrictions for base URLs, embedded objects, form destinations and framing. Bulk downloads explicitly use private, no-store caching. | Check delivered headers through the deployed proxy and CDN. The CSP does not restrict scripts. Verify the camera policy on the clinical capture workflow. |
| A03 Software Supply Chain Failures | Reviewed the manifest and lockfile against the npm advisory service. See verification below. | Re-run on the exact release lockfile and distinguish runtime reachability from advisory severity. |
| A04 Cryptographic Failures | Staff setup uses 32 random bytes, SHA-256 token digests, a 30-minute expiry and the auth library's password hash. Reviewed where record files reside. | The private directory excludes files from Git. Disk and backup encryption, TLS, key management and deployed session cookie flags require infrastructure evidence. |
| A05 Injection | Searched active source for raw HTML sinks and unsafe Prisma query methods. Inspected parameterized SQL and CSV output. Changed sample card drawing to canvas text. | Verify spreadsheets in supported clients. Audit future dynamic HTML, SQL and download paths as they are added. |
| A06 Insecure Design | Public booking has a body limit and phone-based throttling. Authenticated card sessions are process-local. | Apply shared edge rate limits and aggregate upload quotas. Define clinical record retention and access approval before live use. |
| A07 Authentication Failures | Better Auth disables public staff signup, uses an eight-hour session and configures sign-in throttling. Setup token consumption and staff-change session revocation were reviewed in source. | Verify session expiry, token replay denial, role-change revocation and shared throttling end to end. |
| A08 Software or Data Integrity Failures | Patient creation and branch registration are now atomic. File stores use temporary-file replacement for notices and notifications. Unsupported imports no longer report success. | File storage still lacks multi-worker consistency. Bulk imports can commit earlier rows before a later error and the legacy CSV importer has limited quoting support. Reconcile imports before retrying. |
| A09 Security Logging and Alerting Failures | Reviewed clinical and staff audit writes, API error redaction and incident IDs. | Exports now record an audit event before download. Imports log start and completion with a shared identifier. Verify retention and investigate unmatched starts. Notification audit writes are best effort. Central alert delivery, retention and access review were unverified. |
| A10 Mishandling of Exceptional Conditions | Reviewed errors for malformed or oversized requests, failed exports, unavailable sessions and file persistence failures. Removed the fallback that could present incomplete history after an error. | Test storage outages and concurrent writes with a disposable database and production-equivalent storage. |

## Dependency verification

The initial full npm audit reported 16 affected package entries, including three critical, four high, eight moderate and one low. Next.js and its lint configuration now use 16.4.6, Better Auth uses 1.7.29 with its bundled Prisma adapter, and Zod uses 4.6.7. Compatible transitive updates cleared the Windows process-spawning advisory and the lint-tool findings. A scoped override pins Prisma config's Effect dependency to 3.22.6. The first patched Effect release was 3.22.1. [Effect security advisory](https://github.com/advisories/GHSA-7589-6fvf-x4pw)

Both `npm audit --json` and `npm audit --omit=dev --json` returned zero advisories for the updated lockfile on 2 December 2026. These results apply to the npm registry's known advisories at the time of the scan.

## Verification and release decision

- The local suite passed 65 of 65 tests, including browser-origin policy, branch-scoped notices, CSV encoding, request byte limits, card image signatures, card session denial, and positive and negative access checks on patient history. The unit-level bulk transfer and history checks use synthetic Prisma test doubles.
- All 21 SQL migration files applied, in order, to an isolated in-memory PGlite database with the btree_gist extension. The project seeded it successfully. PGlite uses a different connection model from a deployed PostgreSQL server. The clinic PostgreSQL service on localhost port 5433 was unavailable, and Docker remained paused.
- Three integration suites passed 16 of 16 checks on the disposable database. They exercised real Better Auth sessions, password setup, disabled accounts, QR lookup, branch permissions and patient imports and exports. A two-branch regression verifies that staff cannot update a patient registered only elsewhere. For a patient registered at both branches, the export includes only the requesting branch’s registration number.
- TypeScript and the production Webpack build passed. Headless Edge against that build verified the login-page CSP, anonymous denial, cross-origin write rejection, staff sign-in, an authorized no-store export, and denial after logout. The browser used a separate freshly seeded PGlite instance.
- The full ESLint command reported zero errors and 66 warnings.

A production release still needs review of earlier data exposure, deployment-level TLS and cookie checks, encrypted backup restoration, central alerting and concurrency testing on native PostgreSQL. Re-test the access matrix on the actual reverse proxy, database and storage configuration before using real patient records.
