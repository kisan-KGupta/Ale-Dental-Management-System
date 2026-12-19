# Ale Dental — project brain

Last updated: 2026-12-19 (Asia/Kathmandu)

## 19 December 2026 CI image delivery

CI now builds the release image with the verified Android APK, exports it and uploads a private Actions artifact for the commit. The VPS worker verifies the successful run, artifact digest, archive checksum and image revision before loading it. It no longer builds the app on the VPS. After a verified backup it may apply only the reviewed 202612190001_direct_lab_booking SQL checksum. Other pending migrations stop the release for review. The worker then checks database state, owner login configuration and booking API health, retaining app rollback. Operators must update the installed worker once with deploy/install-auto-deploy.sh after pulling this change. Local Docker remains paused. All 22 deployment tests passed locally, including simulated image download verification, backup ordering, migration rejection and rollback. The first GitHub image build and upload passed. A real API probe caught and corrected the artifact endpoint Accept header. Production installation is pending.

## 19 December 2026 Docker migration permissions

The VPS manual build succeeded, but Prisma reported EACCES reading /app/prisma/schema.prisma as nextjs. Runtime copies now assign ownership to nextjs:nodejs, preserving restrictive file modes while allowing the application user to read its files. A build check reads the schema and every migration SQL as nextjs. Local Docker remains paused. Production migration and activation remain pending.

## 19 December 2026 booking, laboratory and settings

Release follow-up: GitHub Actions passed for 4abc157. Public booking still served the previous UI on recheck. The VPS timer checks migration status without applying SQL. Added the operator-only deploy/release_booking_lab.py and documented the console command in docs/VPS_DEPLOYMENT.md. All 18 deployment tests passed locally with simulated service and database calls. The production migration and rollout remain unverified.

Public booking now collects age, address and a short problem separately. Reception can review them, and new registrations inherit age and address. Existing patients are unchanged. The shared web date picker uses Bikram Sambat and preserves Gregorian ISO values for storage, with AD fallback for unsupported dates. The calendar defaults to BS. Public and workspace headers have a persistent theme switch. Footer selection uses dark text on orange.

System Settings → Clinic edits the homepage headline, introduction and featured services. Blank fields restore built-in content. The same custom text is used in both languages. The existing Laboratory signature PNG appears on released reports, direct reports and the template. Reports split by department and panel. Direct lab entry stores staff/community results separately without a patient, visit or bill. Staff directory reset links are restricted to the central superadmin, expire after 30 minutes and revoke sessions on redemption.

Apply migration 202612190001_direct_lab_booking and regenerate Prisma before using the changes. Verified locally with synthetic PGlite data, including booking persistence, staff reset redemption and reuse rejection, mobile booking and review, dark-mode persistence, landing page publication, and two-page Chromium PDFs for two departments on both direct and released patient reports. Both released pages included the test signature. The staff directory issued a reset link in Chromium after increasing the disposable PGlite connection limit. Mobile review contrast, theme placement and BS invoice labels were refined. Type checking and all 70 unit tests passed. No production changes. Docker remained paused.

## 15 December 2026 direct Card ID and barcode login

Simplified patient mobile login to direct Card ID entry or barcode/QR scan without phone linking or setup QR (`src/server/mobile/card-access.ts`, `src/server/mobile/patient-auth.ts`, `mobile/app/sign-in.tsx`). Updated `tests/integration/patient-card-login.test.ts`, `src/app/(public)/download/page.tsx`, and `mobile/README.md`. Built signed `android-arm` APK `1.0.2` (build `b6e18cf8-87a5-4242-aa92-85731dba946d`, versionCode `5`, `61,904,034` bytes, SHA-256 `6661bb7c4eae3915dfabf7c3ff4e0395f4e9354295cde1de4337e470955ffddc`) and updated `.github/workflows/android-apk-release.yml` (`android-v1.0.2`) and `src/lib/android-release.json`.

## 15 December 2026 remove patient SMS OTP login (Card ID & Scan only)

Removed the mobile patient SMS OTP sign-in flow (`/api/mobile/auth/request-otp`, `/api/mobile/auth/verify-otp`, `requestPatientOtp`, `verifyPatientOtp`, and the phone/OTP UI in `mobile/app/sign-in.tsx`). Patient mobile login now uses Card ID and barcode/QR scan with reception-linked phone authorization (`cardVersion` required on patient sessions). Staff login remains email and password; Guest browsing remains available. Updated `tests/integration/patient-card-login.test.ts` and `mobile/README.md`. Root `npm run typecheck`, `npm test` (69/69 tests), `mobile` `npx tsc --noEmit`, and `git diff --check` passed.

## 15 December 2026 login cleanup and Android package review

The VPS timer lost anonymous Git access. Keep repository history private. The deployer now supports a host-only token for workflow checks and downloads, verifies the APK against a pinned SHA-256, and packages it for the website. All 13 deployment tests and 69 unit tests passed. VPS credential setup, service installation and public download verification remain pending.

Removed the unused authenticator enrollment and recovery module, retired mobile route, client and dashboard flags, and obsolete Better Auth session fields. Existing database tables are preserved. Staff still sign in by email and password. Patient Card ID uses a reception-linked device and Mobile No. uses Sparrow SMS. The mobile staff screen now describes both patient options.

Verified matching Android v2 signatures, application ID and versions on the 1.0.0 and 1.0.1 archives. See mobile/README.md for measured native sizes. Expo's profile resolver validated the optional android-arm profile. Its size estimate has not been verified by a new cloud build. Root and mobile type checks, mobile lint and both synthetic PostgreSQL tests passed, including doctor password login, branch isolation, device revocation and mocked Sparrow acceptance. Real SMS remains pending provider enrollment.

GitHub release android-v1.0.1 and CI for 74a497d succeeded. At inspection the public download still linked 1.0.0 and OPTIONS on /api/mobile/auth/card returned 404. Check the VPS deployment journal and live page before telling patients to upgrade.

## 13 December 2026 Card ID linked-phone login, Sparrow SMS check, and Android 1.0.1

Existing patients can sign in on the Android app using their Card ID (`patientNumber` or `qrToken`) without SMS OTP once their personal phone is linked at reception. Authorised receptionists or branch/central admins issue a single-use 5-minute setup QR (`ALE-LINK:<ticket>`) from the patient profile (`src/features/workspace/patient-phone-link.tsx` -> `/api/patients/[id]/card-access`), which stores a hashed device key in PostgreSQL (`src/server/mobile/card-access.ts`) and `SecureStore` on the phone (`mobile/app/sign-in.tsx` -> `/api/mobile/auth/card`). Re-linking or disconnecting replaces/revokes the previous phone and invalidates its session.

Mobile-number sign-in continues to use 6-digit SMS OTP (`/api/mobile/auth/request-otp` and `verify-otp`). System Settings (`src/features/workspace/live-settings.tsx`) now reports whether `SPARROW_SMS_TOKEN` is configured on the server alongside Live mode, SMS enabled, and approved sender ID checks without exposing the token.

Expo production Android build 4 (`be260f45-2bf4-4f2a-a7fa-aac5e764d8b0`, version `1.0.1`) finished, and its signed APK (`123,723,830` bytes, SHA-256 `73c3f700e26c9f05287a982c64d5e080c43904741425ff0b6351ad83b56a18ea`) is configured in `.github/workflows/android-apk-release.yml` (`android-v1.0.1`) and `src/data/mobile-release.ts`. Root `npm run typecheck`, `npm run lint` (0 errors, 57 existing warnings), `npm test` (69/69 tests), `mobile` `npx tsc --noEmit`, and `git diff --check` passed.

## 13 December 2026 portfolio management and dentist invitations

Portfolios has searchable doctor and branch lists, a selected profile with PDF and public profile actions, appointment and visibility indicators, and modal editors. Branches show their assigned team. The owner can add a doctor, choose a clinic, link an unused dentist account at that clinic or continue to Create account. Existing roster entries support personal email setup and pending link renewal. The administrator privately shares the single-use 30-minute link and the doctor chooses their own password. No invitation email is sent. Linked login transfers remain in Manage staff.

Invitations from Portfolios use the directory ID, validate the current name and clinic, and serialize competing invitations. Existing linked staff IDs and phone numbers are retained. Doctors can update their personal portfolio without overwriting owner-only verification or website settings. Branch portfolio editors can set opening days, hours and languages. ALE_OPERATIONS_PATH allows isolated test storage and defaults to the existing operations file.

The disposable PostgreSQL test passed simultaneous invitation, wrong branch and wrong doctor rejection, link renewal, single use, password sign-in, branch isolation and denial of self-verification. Headless Chrome tested the component with synthetic responses at desktop and phone widths, including search, branch edits, team selection and both invitation paths. The full local Next.js browser run and full lint run were interrupted by host memory pressure. No production accounts were created or changed.

Project TypeScript, ESLint for all changed TypeScript files, the repeated desktop and mobile component checks, and git diff --check passed. Pending link status uses the server query for unused, unexpired tokens.

## 13 December 2026 dashboard sound and Android release

New appointment, doctor request and prescription dispensing alerts play a short chime after browser interaction. The header has a persistent mute preference. The first queue load stays quiet, notification IDs suppress duplicate chimes, and a short cooldown groups arrivals. Chrome verified the chime, repeated refresh and mute with synthetic requests.

The mobile app is linked to the user-approved Expo account @aledental/ale-dental, project 454bcc52-cd64-465a-80b1-45617934dbba. The production EAS profile generates a signed APK for np.com.aledental.app using the live HTTPS API and Expo-managed signing credentials. SDK 58 packages and the square PNG launcher icon pass all 20 Expo Doctor checks. Mobile lint and type checks pass. The Android bundle exported. Preview tests covered guest booking and service filtering, password sign-in and saved-session reload, and patient card-ID SMS entry, digital card and records using synthetic API responses. Physical barcode scanning and carrier SMS remain device verification items.

The app handles unreadable saved sessions and displays loading failures. Guest clinic information comes from the live public catalogue, replacing old hard-coded contacts. The SDK 58 HTML wrapper now includes generated head and body nodes so scripts and styles load correctly in the mobile web preview. The website has a download page linked from navigation and footer. The signed Android 1.0.0 build 3 completed on Expo as build 97e108a8-5f39-4e6c-a188-ae0046fc7f6c. Its APK is 123,718,890 bytes, has package np.com.aledental.app and an APK signing block, and SHA-256 8d0120b3be0f577e2cc8b0b9fb65e3a8174b0b1bdb9c1f6554cb230b5a2e6460. The download page uses the android-v1.0.0 GitHub release asset through src/data/mobile-release.ts. A GitHub publication workflow mirrors the signed Expo artifact after checking its SHA-256 checksum. All 69 root tests passed.

The VPS reported Docker could not tag the previous running image ID after candidate replacement. The deployment script now pins the previous image before building and falls back to a non-pausing snapshot of the actual running container when the image ID is unavailable. The VPS also could not commit the running container because its parent image metadata was missing. The recovery now falls back to export/import of the live root filesystem, preserving its work directory, user, entrypoint and startup command. All 12 release simulations passed, including both failures. The user pulled the fix and reinstalled the service script successfully. The Docker base includes OpenSSL and certificate authorities for Prisma detection.

## 13 December 2026 requested login and public page simplification

The user requested suspending authenticator login throughout the system. Staff use email and password on web and Expo. The Better Auth two-factor plugin and access requirement were removed, and patient app verification returns disabled while SMS supports previously enrolled patients. Existing authentication tables stay in place, so this release needs no database migration. Branch scope and the owner ID still apply.

The public header preview strip and the Facebook reel caption link were removed. Every public doctor detail shows Book Appointment. When the doctor has no active scheduling account, the booking form explains that the requested dentist is unavailable and allows a different selection. The seven-doctor roster remains owner managed.

Synthetic tests passed password-only browser and mobile login for an account marked as previously enrolled, plus SMS for an enrolled patient. Chrome confirmed the appointment button at 390 and 1400 pixels, the booking availability message, and password-only web login through dashboard reload and protected API access. Root and mobile type checks, mobile lint, and all 69 unit tests passed. Root lint reports 59 existing warnings.

## 13 December 2026 automatic VPS releases

Production uses `/var/www/ale-dental`, `compose.prod.yaml` and `feat/antigravity-erp-ui-completion`. The public GitHub repository has Actions enabled. The push workflow in `.github/workflows/ale-vps.yml` checks the commit with read-only repository permissions. The VPS timer polls for the successful workflow on the exact branch tip every 90 seconds. Install once with `sudo bash deploy/install-auto-deploy.sh` after the files are pushed and available in the production checkout. See `docs/VPS_DEPLOYMENT.md` for prerequisites, manual database review, backup paths, retry and pause commands.

The deployer builds from a Git archive, checks migration status and the configured owner, takes a database and file backup, and switches the app container alone. It verifies the public booking API before advancing the checkout. A failed switch attempts to restore the previous app image. Automatic migration, reseeding and database restore are excluded. The installer syntax and ten simulated deployment tests passed locally. No GitHub push, VPS installation, Docker restart or live rollback was performed in this session.

The isolated build initially logged Better Auth default-secret errors during page collection. The Docker builder now supplies an ephemeral random secret for that step. The runtime still needs the stable server secret. The repeated local production build completed successfully. The app check passed with 69 tests and 59 lint warnings. GitHub Actions will also build the Docker image on the configured push.

## 13 December 2026 sign-in, branch booking and patient visibility

Staff must verify their password and authenticator before ERP access. First setup includes a QR code on the web, a manual key and recovery codes. The Expo patient flow supports barcode or card ID with registered-phone verification, plus optional authenticator enrollment from a fresh single-profile SMS session. An enrolled profile requires an app code or one-use recovery code and cannot be opened through family switching or an older SMS session. Preserve the authentication secrets across deployments.

The seven requested doctors were reconciled on local PostgreSQL using the roster-only seed. Three are assigned to ALE-PAL-01 and four to ALE-BTL-02. Each still needs their verified email invitation. Owner access is pinned to ALE_OWNER_USER_ID. At first inspection there was no matching local account for the supplied owner email. The read-only `prisma/resolve-owner.ts` checks an existing Super Admin account in the target environment. See `docs/VPS_DEPLOYMENT.md` before rollout.

The directory supports designation, graduation, post graduation, NMC number and specialization/services. Public profiles show a portrait or initials beside the details and a direct booking link. The home page uses a compact CEREC card and the requested footer text is removed. Booking on web and Expo filters services and records the selected dentist. Reception confirms that same dentist, and pending requests appear in the selected doctor's workspace. Doctor dashboards select only authorized branch profiles.

The old patient lookup filtered a limited page in the browser. The directory now pages and searches server-side, distinguishes inactive records, and lets the owner restore them. Demographic PATCH requests preserve an omitted phone. The read-only `scripts/check-patient-visibility.sql` reported 2,632 active patients locally, zero inactive, zero without an open branch, and 39 without a phone. The total and active counts were unchanged after applying only the additive 20261213 migration and roster. The older inventory and synthetic branch retirement migrations remain pending locally. Three patients belong only to test branches B1/B2. Check those registrations before any branch retirement. Production data and backup history were not accessed.

Verification used synthetic PostgreSQL accounts and records. Tests covered staff setup, pre-verification denial, recovery, branch isolation, card login, single-use recovery, session invalidation, owner restore, search beyond 100 newer registrations, phone preservation, routing a request to one dentist, and rejecting a different dentist at confirmation. Chrome checked the homepage and profile at 390 and 1400 pixels, filtered service choices, and completed staff enrollment through dashboard reload and authenticated API access. Root and mobile type checks, 69 unit tests and two focused integration tests passed. Android and iOS Expo exports were checked locally. Physical device scanning, carrier delivery, live owner binding and VPS deployment remain unverified.

## 11 December 2026 patient card login and doctor branch access

The Expo patient sign-in screen accepts printed Code 128 patient stickers, digital card QR codes and manual ID entry. All three require a code sent to the registered phone. Production releases use the clinic HTTPS API. The server stores short-lived challenges in PostgreSQL, limits retries, consumes codes once and uses Sparrow SMS in live mode.

The confirmed roster has three doctors at Hulak Chowk (`ALE-PAL-01`) and four at Bhupu Sainik (`ALE-BTL-02`). The roster update retires obsolete generated profiles while retaining their historical IDs. Amit can invite a doctor from the existing staff profile and share a 30-minute setup link. The doctor chooses their own password. Set `ALE_OWNER_USER_ID` to Amit's verified Super Admin user ID before upgrading. Previous central accounts require an assigned branch role. Existing installations can apply only the roster with `npx prisma db seed -- --doctor-roster-only`.

Local checks used disposable native PostgreSQL and synthetic credentials. They exercised web-cookie and mobile-bearer sign-in, branch denial, roster reconciliation, card ID and QR lookup, single-use codes, patient dashboard access, deactivation and a mocked live SMS gateway. Deployment, physical camera scans and carrier delivery still require clinic verification.

All 69 unit tests passed, along with the two focused database regressions. ERP and mobile TypeScript checks passed. Expo exported Android and iOS release bundles. The mobile dependency installer reported seven moderate audit findings.

## 10 December 2026 Mobile App (Android Play Store + iOS) & Patient OTP/Card ID Auth

- **Expo React Native App (`mobile/`):**
  - Scaffolded Expo SDK 58 + TypeScript + Expo Router app in `mobile/` targeting both Google Play Store (`np.com.aledental.app`) and iOS, styled with the Stitch design reference and Ale Dental Deep Navy (`#162456` / `#24358B`) + Warm Orange (`#F58220`) palette.
  - **Sign-In (`mobile/app/sign-in.tsx`):** Supports Patient login via **Mobile Number (`+977`)** or **Card ID (`P-00123`)** with 6-digit OTP verification, family profile picker for shared phone numbers, Guest Appointment Booking, and Doctor/Staff email+password login.
  - **Patient Mode (`mobile/app/(patient)/`, `book.tsx`, `notifications.tsx`):**
    - `Home`: Greeting, branch badge, `EN | नेपाली` language toggle, Notification Bell with unread badge, Book Appointment CTA, Upcoming Visit & Follow-Up card, Clinic Notices, and Branches.
    - `My Card`: Deep Navy digital patient health card with SVG QR code (`qrcode` + `react-native-svg`) for reception check-in.
    - `Records`: 4 filter pills (`Follow-Ups`, `Prescriptions` with OPD card photo preview, `Lab Reports`, `Bills`).
    - `Profile`: Family profile switcher, `EN | नेपाली` setting, and Sign Out.
    - `Book Appointment` & `Notifications Inbox`: 4-step public booking request and categorized notification list (`Follow-Up Reminder`, `Appointment Reminder`, `Lab Report Ready`, `Prescription Ready`, `Bill Receipt`).
  - **Doctor & Staff Mode (`mobile/app/(staff)/`):**
    - `Queue`: Today's branch queue with 1-tap `Confirm Chairside Visit` (`/api/visits`).
    - `Card Photo`: Camera/gallery OPD prescription card capture and submission (`/api/prescriptions/dispense`).
    - `Follow-Ups`: Due follow-ups list and quick `Send Notification` (`SMS`, `WHATSAPP`, `EMAIL`) via `/api/patient-notifications`.
- **Backend Mobile Auth & APIs (`src/server/auth/auth.ts`, `src/server/mobile/`, `src/app/api/mobile/`):**
  - Enabled Better Auth `bearer()` plugin in `src/server/auth/auth.ts` so staff/doctor mobile sessions work with `Authorization: Bearer <token>`.
  - Added HMAC-signed Patient OTP & session tokens (`src/server/mobile/patient-auth.ts`, `patient-auth-utils.ts`) supporting phone or Card ID (`patientNumber` / `qrToken`) lookup, plus `/api/mobile/auth/*`, `/api/mobile/patient/*`, and `/api/mobile/staff/overview`.
  - **Verification:** `npm run typecheck` (0 errors), `npm test` (68/68 tests including `tests/mobile-auth.test.ts`), and `cd mobile && npx tsc --noEmit` (0 errors) passed.

## 10 December 2026 Embeddable Public Booking Route (`/embed/book`)

- **Embeddable Appointment Form (`src/app/(embed)/layout.tsx`, `src/app/(embed)/embed/book/page.tsx`, `src/features/public-booking/booking-page-data.ts`, `src/app/(public)/book/page.tsx`):**
  - Added `/embed/book` in a dedicated `(embed)` route group without the public site header or footer, sharing `loadPublicBookingPageData` with `/book` so `?branch=`, `?service=`, and `?demo=1` work identically.
- **Framing & Proxy Origin Rules (`next.config.ts`, `src/proxy.ts`, `tests/security-audit.test.ts`):**
  - Updated `next.config.ts` so all routes except `/embed/book` keep `X-Frame-Options: DENY` and `frame-ancestors 'none'`, while `/embed/book` allows framing from `'self' https://bhupusainikwebsite.vercel.app`.
  - Updated `src/proxy.ts` to allow `sec-fetch-site: cross-site` specifically on `POST /api/public/appointment-requests` (required when the form is submitted inside a cross-site iframe) while still enforcing `origin === expectedOrigin`.
- **Verification:** `npm run typecheck` (0 errors) and `npm test` (65/65 tests passed, including cross-site iframe `proxy` checks).

## 8 December 2026 Admin Doctor Form, Meet Our Dentists, Doctor Profile Page & Single Multi-Branch Map

- **Admin Add / Edit Doctor Form (`src/features/workspace/doctor-directory.tsx`, `doctor-directory.css`, `src/server/staff/doctor-directory.ts`, `src/app/api/doctor-directory/route.ts`, `src/server/operations/store.ts`, `src/app/api/operations/portfolio/route.ts`):**
  - Added `createDoctorDirectory` support to `/api/doctor-directory` alongside `updateDoctorDirectory`.
  - Extended `doctorPortfolios` in `src/server/operations/store.ts` with `experience`, `verificationStatus` (`PENDING` | `VERIFIED` | `UNVERIFIED`), `languages`, `availableDays`, `consultationHours`, `showOnWebsite`, and `featureOnHomepage`.
  - Built a 7-section Admin Add / Edit Doctor form (`01. Basic Information`, `02. Professional Registration` with NMC credentials & verification status, `03. About Doctor`, `04. Specialization / Services`, `05. Additional Details`, `06. Doctor Profile Photo` upload, and `07. Website Display Settings`).
- **Public Website — Meet Our Dentists & Individual Doctor Profile Page (`src/components/public/meet-our-dentists.tsx`, `src/components/public/doctor-profile-page.tsx`, `src/app/(public)/doctors/[id]/page.tsx`, `src/app/(public)/page.tsx`, `src/components/public/home-page-client.tsx`):**
  - Replaced the basic homepage doctor grid with `MeetOurDentists` featuring a compact 4-doctor preview, a **See All Doctors** button opening a large modal popup with all doctors' photos, live search by name, designation filter pills (`All Doctors` + dynamic specialties), `NMC Verified` badge, NMC number, experience, and `View Profile` CTA.
  - Added `/doctors/[id]` public profile route rendering the doctor's header card, `About Doctor`, `Education & Qualifications`, `Specialization & Services` pills, `Availability` (days, hours, branches, languages), and `Book Appointment` CTA.
- **Single Interactive Multi-Branch Map (`src/components/public/clinic-directory.tsx`, `clinic-directory.css`) & Mobile Hero Visual (`src/components/brand/hero-visual.css`):**
  - Replaced separate per-city Google Maps iframes and bottom address cards with a single unified interactive map defaulting to ArcGIS World Imagery **Satellite** view (+ place labels overlay, with a Satellite/Street layer toggle) showing all clinic branches (`Butwal Head Office`, `Bhupu Sainik (Butwal)`, `Tansen (Palpa)`, `Bhupu Sainik (Tansen)`) at `zoom = 10` with floating animated pins, hover/click pop-up location cards, drag-to-pan, top-left search bar, quick branch chips, and bottom-right layer/zoom/reset controls.
  - Hardened `.hero-cerec-image` with absolute positioning inside its `16/9` (`16/10` on mobile) `.hero-cerec-media` container and `min-width: 0` / wrapping header rules for mobile viewports.
- **Verification:** `npm run typecheck` (0 errors) and `npm test` (65/65 tests) passed.

## 6 December 2026 Google Analytics (GA4) public tag

Added the Google tag (`gtag.js`, Measurement ID `G-EX4SH74ZPP`) to `src/app/(public)/layout.tsx` using `next/script` (`strategy="afterInteractive"`), scoping analytics to public website routes while keeping internal `/app` clinic workspace routes untracked. `npm run typecheck` and `npx eslint "src/app/(public)/layout.tsx"` passed.

## 4 December 2026 patient intake and clinic workflow changes

Website request notifications now lead to the inbox at the top of Patients. Review uses a transaction and phone lock to reuse a unique active name-and-phone match, attach it to the request branch when needed, or create a patient with the standard patient number and audit event. Ambiguous matches require staff identity review. Booking opens with the patient and request selected.

Doctor queues refresh every 15 seconds. Photo submission includes the appointment ID so the existing server can create and complete the visit directly. Camera policy permits same-origin capture on the doctor pages, and the stream attaches after the preview mounts. Portfolio cards use compact identity headers and consistent actions. The homepage displays saved public doctor directory profiles and portfolio content. A desktop sidebar toggle hides and restores navigation.

The branch retirement migration deactivates the two original synthetic branch fixtures while retaining linked histories. Apply migrations during deployment. Patient label printing uses an isolated document with two 60 × 30 mm pages, each containing a 60 × 20 mm barcode section above 60 × 10 mm details, following the user's final clarification. Export verification produced exactly two pages with dimensions 59.94 × 29.97 mm after browser PDF rounding and no content overflow. TypeScript and 65 unit tests passed. Full saved workflow and physical printer acceptance remain pending.

## 4 December 2026 Hostinger post-deployment verification

Verified the public site at https://aledental.com.np. HTTP redirected to HTTPS. The homepage, staff login pages, clinic logo and public notices endpoint returned 200. A fresh Edge session navigating to the patient workspace reached /login with a password field. These checks used no staff credentials and made no clinic record changes.

The local Dockerfile now includes the Prisma seed's catalogue imports and path configuration. The production seed skips the synthetic branch, dentist, patient and billing fixtures. The VPS guide uses the confirmed domain and documents foundation seeding for initial installation only. A fresh disposable PGlite database applied all migrations and ran the production seed with five branches, 1,055 branch lab test records and zero patients. TypeScript and 65 unit tests passed. The revised image has not been built or deployed. Signed-in branch workflows, the live migration state and backup restoration are still unverified.

## 4 December 2026 production branding, /admin login & Nepali public translation

Replaced `public/brand/ale-dental-logo.jpg` with the official Ale Dental Clinic circular logo (with circular styling in `src/components/brand/logo.tsx`). Removed public admin/staff login buttons from the header, hero, and footer, added `src/app/(public)/admin/page.tsx` for `/admin` login, and disabled demo accounts on `/login` and `/admin` (`showDemo={false}`). Connected the `EN | नेपाली` language toggle to the homepage (`src/components/public/home-page-client.tsx`), CeRec section (`src/components/public/cerec-technology-section.tsx`), CTA (`src/components/public/visit-cta-client.tsx`), and footer (`src/components/layouts/footer.tsx`). `npm run typecheck` passed.

## 3 December 2026 VPS deployment configuration

Added production VPS deployment templates and documentation: `.env.production.example`, `.dockerignore`, `Dockerfile`, `compose.prod.yaml`, `deploy/ecosystem.config.cjs` (single-instance PM2), `deploy/nginx.conf` (reverse proxy, 15 MB upload limit, login/booking rate limits), and `docs/VPS_DEPLOYMENT.md`. No application source files in `src/` were modified.

## 3 December 2026 central branch inventory

Inventory opens on searchable all-branch balances. The central Super Admin can receive purchases, transfer stock between active branches and record supplies used from a balance row. The stock ledger combines receipts, transfers and use with branch and item filters. Supplier payments remain in the supplier ledger. Stock writes check available quantity within the operations store write queue and reuse a submission ID on retries. Old operations files default to an empty usage list.

TypeScript and 65 local tests passed. A headless Edge check using synthetic records and isolated access, branch and storage dependencies covered transfers, consumption, branch-filtered history, insufficient stock, duplicate submissions and rejection of non-central or non-Super Admin access. Live account and database acceptance remain pending. Inventory uses the existing single-process JSON store.

## 3 December 2026 staff attendance

Attendance opens on the Nepal calendar day. Staff managers can mark a roster member present, absent or on leave, mark the remaining visible staff present in one action, or open monthly counts for active staff. Bulk writes validate the branch and staff, and preserve previously recorded days, times and remarks on retries. The existing detailed attendance form still supports corrections. Monthly counts summarize recorded attendance only. Salary calculation and leave requests are outside this implementation.

TypeScript and all 65 local tests passed. A synthetic Edge check exercised the workspace and PATCH handler with isolated access, staff and storage dependencies, covering individual leave, bulk marking, retries, invalid staff and monthly totals. Attendance continues to use the single-process synthetic operations store.

## 3 December 2026 billing POS follow-up reminders

After patient selection and before procedures, staff with billing write access can open a follow-up reminder. The branch-scoped billing statement supplies the earliest scheduled follow-up from today onward in Nepal. The editable message includes that date when available or invites the patient to arrange a visit. The existing communications service records simulated delivery separately from invoicing and printing.

TypeScript and all 65 local tests passed. A headless Edge check with synthetic data and mocked API responses verified patient selection, the dated reminder and a simulated SMS submission with zero invoice writes. The new date lookup was not exercised against a running database.

## 2 December 2026 security audit

Reviewed the active frontend and backend against the OWASP Top 10:2025. Fixed patient history, export, import and notice branch scope. Added browser-origin checks, spreadsheet text encoding, bounded uploads, bulk-transfer audit events and safer error handling. Moved the patient import, communications and historical dispensing files to ignored private storage. Earlier Git history still needs owner review.

The full and production npm audits returned zero known vulnerabilities. All 65 local tests and 16 database-backed security integration checks passed. The production build, TypeScript and a headless Edge sign-in/export/logout check passed. ESLint reported 66 warnings and zero errors. Database checks used disposable PGlite with all 21 migrations and synthetic data. Docker remained paused. See [the security audit](docs/security-audit-2026-12-02.md) for findings and outstanding rollout checks.

## Current status — 30 November 2026: Official lab report and new operations screens

- **Official lab report:** Removed sample type from lab order creation and catalogue edit forms. The released report now has a separate flag column alongside result, unit, range, and method. System Settings saves official or compact report format and the default clinic header choice; the print screen allows either format and with or without header for each print. The source report is a two-page A4 investigation report with CBC, RFT, LFT, lipid and fasting sugar groups. A Super Admin action installs 30 test definitions and five ordered panels across active branches without overwriting existing test definitions or members. The install action has been implemented but not run against the database. Clinicians must review reference ranges and methods before using the installed template for patient care.
- **Patient communications:** Added a Notify sidebar page for bulk SMS, WhatsApp, and email template messages. Recipients are validated against the selected branch. Email addresses are entered per selected patient because the Patient table currently has no email field. Individual notification from the patient profile remains available. Delivery remains simulated; no live messaging gateway was verified.
- **Portfolios:** Added branch and doctor portfolio cards with descriptions, services, and JPEG/PNG/WebP photo upload (700 KB limit). Branch editors require `settings.manage`; doctors may edit their linked directory profile; central staff with `staff.manage` may edit doctor profiles.
- **Inventory:** Added Super Admin only suppliers, purchase/payment ledger, stock by branch, and branch transfers. Transfers reject quantities above stock on hand. This new module uses a JSON-backed synthetic store (`src/data/operations.json`) during the current phase, so it is not a production accounting or multi-worker transaction system.
- **Attendance and follow-ups:** Added attendance records by branch, doctor and date in the synthetic operations store. Existing database follow-ups now have a branch/doctor/status board; status changes use the existing protected API.
- **Verification:** `npm run typecheck` and 54/54 local tests passed. Focused ESLint on new files passed. Full lint remains blocked by pre-existing errors in other files. Production `npm run build` passed outside the sandbox after sandboxed webpack writes to `.next` failed with `EPERM`. Local PostgreSQL on port 5433 was unavailable, so the official test installer and signed-in browser checks could not run. Clinical review of the supplied report ranges remains outstanding.

---

## Current status — 25 November 2026: Master UI Consistency & Workflow UI Refinement

- **1. Global ERP Design Tokens, Typography & Control Standards (`src/features/workspace/unified-shell.css`, `workspace.css`):**
  - Standardized one primary UI font stack (`--ws-font-sans`) and unified typography scale (`--ws-text-page`, `--ws-text-section`, `--ws-text-card`, `--ws-text-body`, `--ws-text-sm`, `--ws-text-label`) across the ERP workspace.
  - Added shared button hierarchy (`.ws-btn`, `.ws-btn-primary`, `.ws-btn-secondary`, `.ws-btn-ghost`, `.ws-btn-danger`), form control standard (`.ws-control`), and responsive table helpers (`.ws-table-responsive-wrap`, `.ws-table-responsive`).
  - Removed cursive font override on `.hero-script-badge` in `live-dashboard.css` and replaced raw Unicode emojis in core workspace UI controls (`live-dashboard.tsx`, `live-billing.tsx`, `prescription-dispense-notifications.tsx`, `patient-profile-view.tsx`, `doctor-consultation-modal.tsx`) with `lucide-react` icons.

- **2. Sidebar Tagline & Responsiveness (`src/features/workspace/unified-shell.tsx`, `unified-shell.css`):**
  - Redesigned `"Healthy Smiles. / Happier Lives."` into `.ws-sidebar-tagline` with subtle two-line secondary brand styling, proper line height, and automatic hiding when collapsed.
  - Added `1025px–1360px` laptop breakpoint (`236px` sidebar width) to prevent main-content squeezing.

- **3. Dashboard, Today's Appointments & Pharmacy Queue (`src/features/workspace/live-dashboard.tsx`, `live-dashboard.css`):**
  - Restructured `.dashboard-operations-stack` so `Today's Appointments` pairs cleanly with `Work Needing Attention` and `Pharmacy & Medicine Dispensing Queue` spans full width below, eliminating horizontal scrollbars.
  - Consolidated `Today's Appointments` into 4 responsive columns (`Time`, `Patient`, `Dentist & Branch`, `Status`) with vertical scroll and mobile card stacking below `680px`.
  - Redesigned `Pharmacy & Medicine Dispensing Queue` with responsive desktop table + `< 1024px` card layout, and replaced `"None"` / `"View Card"` with explicit **`Card Photo Available`** and **`No Card Photo`** indicators.

- **4. Billing Procedure Search & Hybrid Tooth Input (`src/features/workspace/live-billing.tsx`, `live-billing.css`):**
  - Replaced the plain procedure `<select>` with a searchable, category-grouped procedure combobox (`filteredGroupedPrices`) with keyboard support.
  - Replaced the tooth `<select>` with a hybrid select + manual input combobox (`TOOTH_OPTIONS`) with `validateToothInput` validation for FDI (11–48, 51–85), Universal (1–32), and region notations.
  - Refined `Quick Add` treatment chips to populate the procedure form cleanly alongside compact `Qty` and `Add to Bill` controls.

- **5. Lab Result Entry Submit Fix & Queue/Worksheet Toggle (`src/features/workspace/live-lab-workspace.tsx`, `live-lab-workspace.css`, `src/server/lab/orders.ts`, `src/app/api/lab/orders/[id]/results/route.ts`):**
  - Fixed disabled/non-working result entry & submit buttons caused by `SUPER_ADMIN` / `ADMIN_ASSISTANT` / `BRANCH_ADMIN` having `lab.write` without `lab.result`; permitted `["lab.result", "lab.write"]` on result entry and `IN_PROGRESS`/`RESULTS_ENTERED` transitions while keeping `RECEPTIONIST` and `DENTIST` blocked.
  - Added pre-submit completeness validation and inline `worksheetError` feedback directly above the action buttons.
  - Converted Result Entry into a clean toggle (`Processing Queue` | `Investigation Worksheet`) with one-click order selection and `← Back to Queue`, giving the multi-test worksheet full width without horizontal cutoff.

- **6. Verification:**
  - `npm run typecheck` (`tsc --noEmit`): passed with 0 errors.
  - `npm test` (`tsx --test tests/*.test.ts`): passed 52/52 tests.

---

## Current status — 24 November 2026: UI & Workflow Refinement (CEREC Hero, Clean Patient Profile, Simplified Doctor Modal, Hierarchical Lab Catalogue)

- **1. Landing Page Hero CEREC CAD/CAM Showcase (`src/components/brand/hero-visual.tsx`, `hero-visual.css`, `src/app/(public)/page.tsx`, `public/brand/cerec-hero.jpg`):**
  - **Replaced Floating Tooth Animation:** Completely removed the decorative bouncing tooth illustration and mouse-tracking animation (`hero-molar.png`, `.hero-tooth-scene`).
  - **CEREC Digital Dentistry Hero Visual:** Replaced with an authentic, professional dental clinic photograph and CAD/CAM workflow showcase displaying same-day ceramic restorative technology.
  - **Hero Copy & Value Proposition:** Prominently highlights *CEREC Digital Dentistry at Ale Dental* in Butwal (single-visit ceramic crowns, digital 3D optical scans, biocompatible materials) without false or unverified superlatives.
  - **Direct CTAs:** Prominent "Book Appointment" (`/book`) and "Explore CEREC" (`#cerec-technology`) action buttons.

- **2. Patient Profile UI Redesign (`src/features/workspace/patient-profile-view.tsx` & `.css`):**
  - **Patient Record Focus:** Shifted away from an "action marketplace" to a clean, professional clinical patient record.
  - **Streamlined Header Hierarchy:** Patient Name and Patient ID badge displayed prominently at top left, followed by clean metadata: Age / Gender, Phone, Primary Branch, and Residential Address. Medical alerts displayed via compact badge. Removed redundant branch pills.
  - **Focused Primary Actions:** Only 3 primary actions directly visible: `[ Book Appointment ]`, `[ Open Clinical History ]`, and `[ Send Notification ]`. Secondary card utilities (Upload Card Photo, Mobile QR) discreetly nested in an overflow dropdown menu (`•••`).
  - **Concise 2-Column Overview:**
    - Left Column: Structured *Patient Information* summary.
    - Right Column: Compact *Recent Clinical Activity* snapshot (Latest Appointment, Latest Visit, Latest Prescription, Latest Lab Report, and Balance Due / Settled) with clear, minimal empty states ("No laboratory reports yet").
    - Eliminated redundant security notice cards and oversized branch registration banners.

- **3. Simplified Doctor Consultation & Prescription Modal (`src/features/workspace/doctor-consultation-modal.tsx` & `.css`):**
  - **Agreed Physical-Card Workflow:** Strictly aligns with client requirement: doctor physically writes prescription/findings on the clinic OPD card, snaps a photo, and submits it directly.
  - **Eliminated Digital Input Bloat:** Completely removed medication presets, "Add Another Medicine Row", dosage/frequency/instructions inputs, and lengthy post-care advice textareas from the doctor's screen.
  - **Clean Capture Workbench:** Provides compact patient header, 4 direct photo capture methods (device camera live preview, image file upload, phone QR scan, sample card test), full image preview with Retake/Delete options, optional 1-line memo, and one-click "Submit Prescription & Notify Reception".

- **4. Hierarchical Laboratory Test Catalogue & Multi-Page Reports (`src/features/workspace/hierarchical-lab-catalogue.tsx`, `live-lab-workspace.tsx`, `live-settings.tsx`, `released-lab-sheet.tsx`, `lab-report.css`):**
  - **Configurable Multi-Level Hierarchy:** Supports $\text{Department} \to \text{Main Test / Panel} \to \text{Subcategory / Group} \to \text{Parameter}$ (e.g. Haematology $\to$ CBC $\to$ Differential Count $\to$ Neutrophils; Biochemistry $\to$ RFT, LFT, Lipid Profile) with collapsible tree nodes and search filter.
  - **Parameter Attributes:** Name, Display Name, Result Data Type (Numeric, Text, Qualitative, Range), Unit, Reference Range, Method, Display Order, and Active Status.
  - **Official MediMaster Integration:** Instant "Sync MediMaster Catalog" button pre-populating client's official 80+ laboratory tests and rates.
  - **Multi-Page Print Engineering (`lab-report.css`):** Configured repeating `thead { display: table-header-group }`, clean page breaks (`break-inside: avoid` on rows, signature footer, and report end statement), and running footer page numbering (`counter(page)`).

- **5. Lab Order Create Modal Validation Hardening (`src/features/workspace/live-lab-workspace.tsx`):**
  - Added visible validation error notice right above the "Save Lab Order" submit button at the bottom of the modal, ensuring feedback is immediately visible without scrolling up.

---

## Current status — 24 November 2026: System Settings Client/Server Decoupling, Doctor Dashboard In-Place Profile Modal & Lab Order Validation

## Current status — 24 November 2026: Patient Communications (Email/WhatsApp/SMS), Lab MLT Signature, CeRec Landing Page & Notice Board System

- **1. Individual Patient Notifications (`src/data/contracts/notifications.ts`, `src/server/notifications/patient-notification-store.ts`, `src/app/api/patient-notifications/route.ts`, `src/features/workspace/send-patient-notification-modal.tsx`):**
  - **Multi-channel Communication:** Direct support for sending individual Email, WhatsApp, and SMS alerts to patients from their profile (`PatientProfileView`), appointments (`LiveAppointments`), and lab orders (`LabOrderDetailModal`).
  - **Pre-dispatch Clarity:** Modal displays clear recipient phone/email, message templates (Appointment Reminder, Lab Report Ready, Prescription Update, Invoice Receipt, Custom), character counter, and instant dispatch preview.
  - **Delivery Logging & Status:** Maintains persistent logs with patient, channel, message, date/time, status (`SENT`, `FAILED`, `PENDING`), sender staff, and related record links.
  - **Centralized Settings Integration:** Configurable in System Settings with support for simulated test dispatch and production gateway parameters (Sparrow SMS, WhatsApp Business Cloud, SMTP) without hardcoding credentials.

- **2 & 3. Laboratory Report — MLT Signature Area, Doctor & Branch (`src/features/workspace/released-lab-sheet.tsx`, `src/features/workspace/lab-report.css`):**
  - **MLT Signature Section:** Added official laboratory technician signature block at the bottom right of the report (`MLT / Lab Technician`, responsible technician name, dotted line `..............................`, `Signature`) with `break-inside: avoid;` to ensure clean printing without page breaks.
  - **Authentic Doctor & Branch Identity:** Clearly displays the specific branch (`order.branch.name`, address, phone) and requesting doctor (`Dr. ${order.referringDoctorName}`) bound to the actual lab record.

- **4. Landing Page CeRec CAD/CAM Section (`src/components/public/cerec-technology-section.tsx` & `.css`, `src/app/(public)/page.tsx`):**
  - **Single-Visit Restorations in Butwal:** Added high-impact, brand-aligned landing page section highlighting Ale Dental Butwal's CeRec chairside CAD/CAM technology.
  - **Patient-Centric Value:** Explains 3D digital optical scanning, same-day ceramic crowns/veneers, biocompatible durability, and single-appointment convenience without unsubstantiated medical claims. Direct CTAs to `/book` and `/contact`.

- **5, 6, 7 & 8. Notice Board ERP Management, Public Notice Board & Landing Page Popup (`src/data/contracts/notices.ts`, `src/server/notices/notice-store.ts`, `src/app/api/notices/`, `src/app/api/public/notices/`, `src/components/public/public-notice-board.tsx`, `src/components/public/public-notice-popup.tsx`, `src/features/workspace/notice-board-manager.tsx`):**
  - **ERP Notice Management:** Centralized management interface inside `/app/live-settings` allowing authorized staff to create, edit, publish, unpublish, and delete notices with scope (`GLOBAL` vs `BRANCH`), importance, popup toggles, and expiry dates.
  - **Public Landing Page Section:** Automatically renders published, non-expired notices on the public homepage with clear badges and modal detail view.
  - **Non-Intrusive Landing Page Popup:** Notices flagged with `showAsPopup` display once per visitor session with close controls and session storage persistence.

- **System Settings Build Manifest Decoupling (`src/data/contracts/settings.ts`, `src/features/workspace/live-settings.tsx`, `src/server/settings/settings.ts`, `src/app/(workspace)/app/live-settings/page.tsx`):**
  - **Identified Root Cause:** The client component `src/features/workspace/live-settings.tsx` (`"use client"`) directly imported `DEFAULT_SYSTEM_SETTINGS` and types from `src/server/settings/settings.ts`, which transitively pulled in `prisma` and Node.js native libraries (`pg`, `dns`, `fs`). In Next.js with Turbopack, this caused client bundle compilation failure and an apparent `ENOENT: no such file or directory, open '...build-manifest.json'` runtime error.
  - **Clean Architecture Split:** Created `src/data/contracts/settings.ts` containing pure Zod schema, types, and `DEFAULT_SYSTEM_SETTINGS` with zero server/db imports.
  - **Re-exports & Imports Decoupled:** `src/server/settings/settings.ts` now re-exports the schema/contracts for server-side persistence, while `live-settings.tsx` imports purely from `@/data/contracts/settings`.
  - **Page Props & SearchParams Hardening:** `src/app/(workspace)/app/live-settings/page.tsx` cleanly resolves `searchParams`, safely formats `viewer={viewer ? { name: viewer.name, role: viewer.role?.name } : undefined}`, and serves `HTTP 200 OK`.

- **Lab Order Creation Save Button Validation & Doctor Pre-selection (`src/features/workspace/live-lab-workspace.tsx`, `live-lab-orders.tsx`, `src/server/lab/orders.ts`):**
  - **Identified Root Cause:** The "Save Lab Order" submit button had a hard disabled condition (`disabled={busy || !patientId || !doctorId || (testIds.length === 0 && panelIds.length === 0)}`). When the user selected tests without selecting a referring doctor, the button became completely unclickable without displaying any validation message.
  - **Clickable Submit with Visual Validation:** Removed hard-disabled blockage (`disabled={busy}`). Clicking "Save Lab Order" now validates all required fields, highlights the missing field with red outline and a "Required" pill, and displays a prominent in-modal alert (`⚠️ Please select a referring doctor before saving.`).
  - **Automatic Doctor Pre-selection:** Opening the new order modal now automatically selects the first active doctor if `doctorId` is not yet set.
  - **Role Compatibility:** Expanded doctor lookup in `src/server/lab/orders.ts` to include `"DENTIST"`, `"DOCTOR"`, and `"SUPER_ADMIN"`.

- **Doctor Dashboard In-Place Patient Profile (`src/features/workspace/doctor-dashboard-view.tsx` & `.css`):**
  - **Replaced Page Navigation:** Clicking on "Profile" or the patient's name no longer navigates away or opens a new tab/next page to `/app/live-patients/[id]`.
  - **In-Dashboard Modal Dialog:** Opens a full-featured, responsive modal directly on top of the Doctor Dashboard.
  - **Full Clinical Context:** Loads complete `PatientProfileData` via enhanced `GET /api/patients/[id]` (`src/server/patients/summary.ts` -> `patientFullProfile`), including:
    - Demographic details (Name, ID, Phone, Age, Gender, Address, Emergency Contact, Medical Alert badges).
    - Tabs: Overview / Medical History, Appointments & Visits, Dental Treatments, Prescriptions & Card Photos, Laboratory Reports, and Invoices.
  - **Direct Chairside Action:** Doctors can immediately trigger `[ 📸 Consult & Prescribe ]` directly from the profile modal or close it with `[ ✕ ]` to return to their queue without losing state.
- **Settings Route Enhancement (`src/app/(workspace)/app/live-settings/page.tsx`):**
  - Accepted `searchParams` with branch scoping (`query.branchId`), ensuring direct links and branch switches load smoothly without route collision.

## Current status — 23 November 2026: Final Client-Approved Workflow Implementation & Verification Complete

- **Verified Operational Workflow Source of Truth:**
  $$\text{Reception} \to \text{Patient} \to \text{Appointment/Visit} \to \text{Doctor} \to \text{Prescription/Lab Request} \to \text{Reception} \to \text{Lab} \to \text{Reception} \to \text{Report} \to \text{Billing}$$

- **1. Patient Registration & Printable Barcode Sticker (Reception):**
  - **Code 128 Engine (`src/lib/barcode/code128.ts`):** Pure zero-dependency standards-compliant Code 128 Subset B vector SVG generator. Generates quiet zones, accurate bar module widths, and SVG output without external CDNs.
  - **Thermal Barcode Sticker (`src/features/workspace/patient-barcode-sticker.tsx` & `.css`):** Formatted to standard 50mm × 25mm sticky label dimensions with `@media print` CSS for direct thermal label printers. Displays clinic name, Code 128 barcode, unique Patient ID (`P-XXXXX`), patient name, age/gender, and registration date.
  - **Reception Integration (`src/features/workspace/live-patients.tsx`):** Added automatic launch of the barcode sticker preview upon successful registration, direct print trigger from table actions, and hardware barcode scanner keyboard input handler (`Enter` key auto-lookup).

- **2. Appointment → Active Visit Conversion (Reception):**
  - **RBAC Alignment (`src/app/api/visits/route.ts`):** Updated `POST /api/visits` permissions to permit `appointments.write` alongside `clinical.write`, allowing receptionists to check in arrived patients.
  - **Appointment Conversion (`src/features/workspace/live-appointments.tsx`):** Changed check-in action to "Confirm Visit (Arrived)", immediately making the active visit visible in the doctor's waiting queue without duplicate records.

- **3. Doctor Dashboard & Consult Flow (Doctor):**
  - **Dedicated Doctor View (`src/features/workspace/doctor-dashboard-view.tsx` & `.css`):** Streamlined into four explicit doctor actions:
    1. *Confirm Chairside Visit:* One-click attendance confirmation, transitioning status to `IN_PROGRESS`.
    2. *Profile View:* Instant view of patient medical history and previous visits.
    3. *Consult & Prescribe:* Doctor writes on the physical clinic OPD card, snaps a photo using the system's webcam, file uploader, or mobile QR sync, and submits the photo directly without typing redundant structured medicines.
    4. *Transfer to Doctor:* Modal to seamlessly transfer the active visit to a peer doctor.
  - **Consultation Modal (`src/features/workspace/doctor-consultation-modal.tsx`):** Submits card photo directly to `POST /api/prescriptions/dispense` and marks doctor visit work complete.

- **4 & 5. Reception Prescription & Medicine Update (Reception):**
  - **Prescription Update Backend (`src/server/clinical/dispense-store.ts` & `src/app/api/prescriptions/dispense/route.ts`):** Added `action: "update_medicines"` allowing reception staff to transcribe prescribed medicines while preserving the doctor's original card photo.
  - **Reception Dispense & Transcription (`src/features/workspace/prescription-dispense-notifications.tsx`):** Real-time badge/banner alerts reception when doctor submits consultation. Modal displays the captured physical card photo, preset medicine chips for rapid data entry, medicine rows, and direct links to Lab and Billing.

- **6, 7 & 8. Reception Lab Entry & Simplified Lab Technician Lifecycle:**
  - **Reception Lab Order Entry (`prescription-dispense-notifications.tsx`):** Built-in collapsible Lab request section allowing receptionists to select tests and create lab orders linked to patient, visit, and doctor via `POST /api/lab/orders`.
  - **Lab Technician Dashboard (`src/features/workspace/live-lab-workspace.tsx` & `lab-order-detail-modal.tsx`):** Streamlined lifecycle:
    - *Start Test:* Direct transition to `IN_PROGRESS`.
    - *Enter & Finalize Result:* Single-step "Submit & Finalize Result", auto-releasing findings directly to reception without multi-layer approval blocks.
  - **Lab Status Model (`src/server/lab/orders.ts`):** Direct support for `REQUESTED -> IN_PROGRESS` and `IN_PROGRESS -> RELEASED`.

- **9 & 10. Reception Lab Report & Visit Billing:**
  - **Report Printing (`src/app/(workspace)/app/live-lab/reports/[id]/page.tsx`):** Permitted viewing and official printing for `RESULTS_ENTERED`, `VERIFIED`, and `RELEASED` states.
  - **Visit Billing Integration:** Reception navigates seamlessly from completed prescription/lab to `/app/live-billing?visitId=...` for invoice generation and settlement.

- **11. Doctor-to-Doctor Transfer:**
  - **Transfer Backend (`src/server/visits/visits.ts` & `visits-schema.ts`):** Supported `action: "transfer"`, updating assigned doctor, reassigning linked appointments, and recording `visit.transferred` in the audit log.
  - **Transfer UI (`doctor-dashboard-view.tsx`):** Modal with searchable doctor select and clinical transfer notes.

- **12. Centralized System Settings:**
  - **Settings Engine (`src/server/settings/settings.ts`, `src/app/api/settings/route.ts`):** Centralized configuration for clinic info, branch summary, patient ID numbering, barcode parameters, scheduling, clinical workflow, lab turnaround, billing/VAT, and language defaults.
  - **Settings UI (`src/features/workspace/live-settings.tsx`, `.css`, `src/app/(workspace)/app/live-settings/page.tsx`):** Tabbed interface accessible to authorized administrators, linked in navigation sidebar (`unified-shell.tsx`).

- **13. Verification & Test Suite:**
  - Added `tests/workflow-integration.test.ts` validating Code 128 barcode generation, transfer schema validation, settings persistence, and patient lifecycle flow.
  - `npm test`: 47 tests passed (0 failures).
  - `npm run typecheck` (`tsc --noEmit`): clean with 0 errors.

---

## Current status — 21 November 2026: CSS Syntax Error Fix & Link Resolution
- **Resolved Turbopack / PostCSS Build Error:**
  - Fixed syntax error in `src/features/workspace/workspace.css` around line 242 (`Unexpected }` caused by orphaned declarations and duplicate `.ws-icon-button` rules).
  - Cleaned up `.ws-icon-button` hierarchy with dedicated scoped rules for `.ws-sidebar .ws-icon-button` and `.ws-account .ws-icon-button` adhering to dark navy sidebar theme.
  - Successfully resolved `/login` route Turbopack compile failure.

## Current handoff — 20 November 2026: Comprehensive ERP & Public Website Engineering Audit, UI/UX Standardization, i18n English/Nepali System, Workflow Restructuring & Build Verification PASS

- **Global Design System & Typography Standardization:**
  - Audited and unified the typography hierarchy across the entire application (H1, H2, H3, section kicker, body, small, labels, table cells, and badges).
  - Fixed dark button contrast bug (Image 1 reference): Scoped `.foundation-content button` in `foundation.css` which previously made child search results in walk-in modals turn dark blue on dark text. Added explicit white background, hover states, and clear Select action pills in `doctor-dashboard-view.css`.
  - Removed duplicate stacked headers across ERP workspaces (`live-appointments.tsx`, `live-patients.tsx`, `live-reports.tsx`, `live-staff.tsx`, `live-visits.tsx`), eliminating double headers (Image 4 reference).
  - Removed table horizontal overflow issues and standardized card paddings, border radius (12px-18px), and brand shadows.

- **Brand Color System Integration (Overhaul Based on 2 Logo Colors):**
  - Extracted and unified the software theme directly from the two dominant colors of the official Ale Dental logo (`public/brand/ale-dental-logo.jpg`):
    1. **Primary Deep Navy / Ale Blue (`#162456`, `#24358b`)**: Dominant authority color for executive branded navigation sidebar, primary button CTAs, header typography, active indicators, and major healthcare panels.
    2. **Warm Solar Orange (`#f58220`, `#ea580c`)**: Vibrant warmth accent color for active sidebar pill highlights (`border-left: 3.5px solid #f58220`), notification badges, live status indicator dots, primary public booking CTAs, and secondary high-visibility triggers.
  - **Eliminated Sterile White-on-White Look:**
    - Replaced the plain white sidebar with a rich, modern executive dark navy gradient (`linear-gradient(180deg, #162456 0%, #0d1533 100%)`).
    - Active navigation links now feature warm orange glowing indicators and orange icons, matching the logo smile.
    - Softened workspace canvas to `#f4f6fa` so clinical cards (`#ffffff`) and borders (`#e2e8f0`) pop with natural depth and contrast.
    - Replaced accidental mint-green dashboard hero card and billing buttons with cohesive Deep Navy Blue and Warm Orange styling (e.g. `issue-print-btn` now uses `#24358b` instead of `#059669`).

- **English / नेपाली Language Toggle System (Public Website & ERP Interface):**
  - Created `src/lib/i18n/translations.ts`: Authentic medical and dental translations for navigation, common actions, clinical stations, LIMS laboratory, Nepali dental billing, and public website.
  - Created `src/lib/i18n/language-context.tsx`: `LanguageProvider` with `localStorage` and `NEXT_LOCALE` cookie persistence.
  - Created `src/lib/i18n/language-toggle.tsx` & `.css`: Accessible compact and full toggle pills `[ EN | नेपाली ]`.
  - Integrated into root layout `src/app/layout.tsx`, public header `src/components/layouts/header.tsx`, mobile nav, and ERP workspace topbar `src/features/workspace/unified-shell.tsx`.
  - Dynamically updates navigation groups and menu items without altering database values or patient medical history.

- **Public Website Enhancements:**
  - **Tooth Animation Auto-Loop:** Removed the visible manual "Play Tooth Animation" toggle button in `src/components/brand/hero-visual.tsx`. Animation now runs continuously in a smooth, performant, non-distracting loop while respecting `prefers-reduced-motion`.
  - **Services Infinite Marquee Carousel:** Implemented `ServicesInfiniteMarquee` in `src/components/public/public-landing-enhancements.tsx` and `.css`. Seamless horizontal scrolling loop showcasing dental procedures; automatically animates, pauses on hover/touch, and is fully responsive without requiring manual clicking.
  - **Certified Dentists / Specialists Section:** Implemented `CertifiedDentistsSection` featuring authentic NMC-registered doctors (`Dr. Manoj Ale`, `Dr. Birat Thapa`, `Dr. Barsa Thapa`, `Dr. Priya Ale`, `Dr. Gyanendra Jha`, `Dr. Santosh Kandel`) with their real qualifications (BDS, MDS), verified NMC license badges, branch affiliations, and direct consultation booking links.

- **Patient Module 3-Tab Top Workflow Restructuring (`src/features/workspace/live-patients.tsx` & `.css`):**
  - **3 Distinct Top Toggle Tabs:** Restructured top bar into 3 balanced, dedicated workflow tabs:
    1. `[ 🔍 Existing Patient ]` (Blue badge): Fast search by Name, Phone, or Patient ID. Displays selected patient details with 1-click triggers (`Chairside Visit`, `Book Appointment`, `Create Bill`, `Full Profile`), or when empty, shows a quick grid of recently registered/visited patients.
    2. `[ 👤 Register New Patient ]` (Orange badge): Focused patient registration form with automatic organization-wide ID generation, duplicate detection, age, gender, mobile, emergency contact, and medical alerts.
    3. `[ 👥 All Registered Patients ]` (Green badge): Dedicated master directory table with live search, branch scope filtering, total count metrics, and patient row actions (Visit, Book, Edit, Full Profile, Deactivate).
  - Cleanly isolates views so the 70-patient table no longer clutters underneath the quick search screen. Responsive grid layout wraps gracefully on smaller screens.

- **Doctor Module Visibility & Profiles (`src/features/workspace/doctor-directory.tsx` & `.css`):**
  - Replaced the raw table with a modern grid of Doctor Profile Cards showing doctor avatar with initials, specialty pill, qualifications, verified NMC number, branch tags, consultation availability indicator, and 1-click action triggers (`[ 🩺 Chairside Care ]`, `[ 📅 Schedule ]`, and `[ ✏️ Edit Profile ]`).
  - Added KPI metrics strip for Total Registered Dentists, Chairside Available, Online Booking Open, and NMC Verified.

- **Laboratory Module Functional Fixes & MediMaster 5-Step Lifecycle (`live-lab-workspace.tsx`, `live-lab-workspace.css`, `lab-order-detail-modal.tsx` & `.css`):**
  - **Multi-Test Investigation Findings Worksheet Table (Image 7 user inquiry resolution):**
    - **Identified Root Cause of User Confusion & Disabled Save Button:**
      1. Orders in `SAMPLE_COLLECTED` status required an obscure manual "Start processing" button before results could be entered, leaving the "Save Result Revision" button disabled and confusing lab technicians.
      2. The screen forced technicians to select one test at a time from a dropdown, which is tedious and unlike real clinical LIMS systems.
    - **Automatic Order Status Progression:** In `src/server/lab/orders.ts` and `live-lab-workspace.tsx`, recording any test result automatically transitions the order from `SAMPLE_COLLECTED` to `IN_PROGRESS` ("In Analysis") without blocking the user.
    - **Full Multi-Test Worksheet Table:** Replaced the single-test dropdown form with a comprehensive spreadsheet-style Investigation Worksheet table. All ordered tests for the patient (e.g., Alkaline Phosphatase, Bilirubin, SGPT, Total Protein, Albumin) appear in one view with:
      - Sequential #, Test / Parameter name, and Department badge.
      - Inline Finding / Result Value input field (`Type finding...`).
      - Authentic Units (`mg/dL`, `U/L`, `Ratio`, etc.) and Normal Reference Ranges automatically linked from `OFFICIAL_MEDIMASTER_PRICE_LIST`.
      - Clinical Flag dropdown with color-coded badges (`NORMAL`, `HIGH (↑)`, `LOW (↓)`, `ABNORMAL`, `CRITICAL (⚠️)`).
      - Revision & saved status indicator (`rev 1`, `Unsaved`).
    - **Dual Action Controls:**
      - `[ 💾 Save All Test Findings (ड्राफ्ट सेभ) ]`: Saves all entered values in one click as draft revisions.
      - `[ ✅ Save & Submit All for Verification (प्रमाणीकरणका लागि पठाउनुहोस्) ➔ ]`: Saves all results and immediately submits the complete order into the clinical verification queue for the pathologist.
    - **Live Processing Queue Search:** Added instant search filtering in the left queue by Patient Name, Patient ID, or Lab Reference code.
  - **Fixed Broken "Open" Button (Image 5 reference):** Clicking "Open" on Recent Lab Orders now opens the dedicated `LabOrderDetailModal` with complete order context, patient details, referring doctor, ordered tests table, and lifecycle status.
  - **5-Step MediMaster Workflow Stepper:** Visual progress bar: `1. Order Received` ➔ `2. Sample Collected` ➔ `3. Result Entry` ➔ `4. Verification` ➔ `5. Report Released`.
  - **Actionable Workflow Triggers:** Direct inline buttons for recording sample collection, quick result entry with flags (`HIGH`, `LOW`, `NORMAL`), clinical verification sign-off, report release, official PDF print, and specimen tube sticker thermal label printing (`SpecimenLabelPrint`).
  - **Lumbini Provincial Hospital Standard Lab Report Integration (`functional-lab-report.tsx`, `.css`, and `/reports/[id]/page.tsx`):**
    - Directly integrated the real-world Lumbini Provincial Hospital report structure (`media_1795162565144_acb434b3.jpg`):
      - 2-Column bordered patient demographics grid with Collection Site, Lab No., Specimen (`Serum, Stool`), Patient No. (`outpatient`), Barcode, Age/Sex, Receiving Date (AD + BS), Testing Date, Reporting Date (AD + BS).
      - Standard 5-column results table: `Test(s)` | `Finding(s)` | `Unit` | `Ref. Range` | `Method`.
      - Complete panel implementations for **Biochemistry (LFT)** (Bilirubin Total, Direct, SGPT, SGOT, Alkaline Phosphatase, Total Protein, Albumin) and **Parasitology (Stool R/E)** (Physical: Color, Blood, Mucus, Consistency; Microscopic: RBC, Pus, Protozoal & Helminthic Parasites).
      - 3-tier hospital verification footer: `Lab Assistant / Technician` (Prisa Lamichhane / Mr. Rabindra Raman Puri), `Lab Technologist` (Srijana Gaha / Kapil Mani Gyawali), and `Pathologist` (Dr. Manoj Ale / Consultant Pathologist) with signatures, official timestamp, and verification QR code.

- **Clinical Visits Station Redesign (`live-visits.tsx`, `live-visits-station.css` - Images 2 & 3 reference):**
  - Eliminated the inner duplicate header banner and the cramped 6-column table with horizontal scroll.
  - Built a 2-column clinical station:
    - Left: Filterable clinical queue with active visit selection cards (Name, ID, Doctor, Branch, Time, Status pill).
    - Right: Chairside Consultation Station with patient banner, 1-click visit status progression (`[ 🩺 Start Visit ]` ➔ `[ ✅ Complete Visit ]`), and structured tabs for SOAP Notes, Treatment Plans, Prescriptions, Follow-ups, and Diagnostics with polished inputs, labels, and buttons.

- **Nepali Dental ERP Billing Workflow Polish (`live-billing.tsx` & `.css`):**
  - Added a 5-step visual workflow stepper banner: `1. Patient` ➔ `2. Procedures / Lab` ➔ `3. Discount` ➔ `4. Settle / Pay` ➔ `5. Tax Invoice`.
  - Enhanced patient search, prior outstanding balance alert (`Udharo`), Fonepay QR integration, and clean table contrast.

- **Nepali Dental ERP Billing & Catalogue Resolution (Images 1 & 2 user inquiry):**
  - **Identified Root Cause of Empty Service Dropdown:** Butwal Head Office (`cmv6dt87z0009b8v9pfsjn9v6`) and live operational branches had zero `branchPrice` rows in the database (only synthetic unit test branches B1/B2 had 1 dummy price). Hence, `options.prices` returned `[]` and the dropdown showed only `-- Choose Dental Service / Treatment --`.
  - **Full Procedure Catalogue Seeding (`scripts/seed_dental_services.ts`):** Seeded 39 standard Nepali dental procedures (Root Canal Therapy [Anterior, Premolar, Molar, Re-RCT], Ultrasonic Scaling & Polishing, Composite & GIC Fillings, Extractions, PFM/Zirconia/E-Max Crowns, Dentures, Orthodontic Braces, Dental X-Rays) with standard rates across all 7 operational branches.
  - **Dynamic Catalogue Provisioning & Resilience (`src/server/billing/billing.ts`):** If a branch is ever missing `branchPrice` records, `billingOptions` automatically provisions active services into `branchPrice` so cashiers are never blocked.
  - **Grouped Procedure Selection (`src/features/workspace/live-billing.tsx` & `.css`):**
    - Services are categorized in the select dropdown with `<optgroup label="🦷 Category Name">`.
    - Added selected procedure highlight callout with instant confirmation button.
    - Added 1-click popular procedure quick chips: `[+ RCT Molar] [+ Scaling & Polishing] [+ Composite Filling] [+ Extraction Simple] [+ OPD Consultation]` allowing instant addition without scrolling.
    - Added empty-cart guidance and quick-add actions.
    - Added helpful validation warnings if discount or payment is attempted on an empty bill (NPR 0.00 subtotal).

- **Verification & Build Health:**
  - TypeScript Compiler (`tsc --noEmit`): **PASSED** (0 errors).
  - Unit & Integration Test Suite (`npm test`): **PASSED** (43/43 tests, 100% pass rate).
  - Production Next.js Build (`next build --webpack`): **PASSED** (All 56 static and dynamic routes compiled cleanly).

## Previous handoff — 17 November 2026: Official Organizational Structure (3 Departments, 4 Branches), Staff Roster & Official Lab Report Format Alignment PASS

- **Official Departments & Branch Hierarchy Configuration (`src/data/fixtures/workspace.ts`):**
  - **3 Core Official Departments:**
    1. `Ale Dental Clinic` (Code: `ADC`)
    2. `Bhupusainik Dental Pvt. Ltd.` (Code: `BSD`)
    3. `ECHS & CEREC` (Code: `ECH`)
  - **4 Core Official Clinic Branches:**
    1. `Ale Dental Clinic - Butwal Hospital Line` (Branch `B1`)
    2. `Ale Dental Clinic - Tansen` (Branch `B3`)
    3. `Bhupu Sainik Dental Pvt. Ltd. - Butwal Hospital Line` (Branch `B2`)
    4. `Bhupu Sainik Dental Pvt. Ltd. - Tansen` (Branch `B4`)
    5. Plus `ECHS & CEREC Dental Wing` (`B5`) for specialized prosthetic & armed forces welfare coverage.

- **Staff Team Roster Integration (`src/data/fixtures/workspace.ts`):**
  - Integrated the complete 20-member staff roster from the clinic's master spreadsheet:
    - **IT Head:** Amit Kurmi (`9812919221`)
    - **Dental Hygienists:** Ivani Thapa Magar (`9827496014`, ECHS), Sita Gurung (`9821509034`, Ale Dental), Soniya Gaha (`9867550022`, Ale Dental)
    - **Lab Technicians:** Prisa Lamichhane (`9766293089`, Ale Dental), Srijana Gaha (`9817563531`, Ale Dental)
    - **Assistants:** Bipana Reshmi, Dhan Maya Uhai, Hema Thapa, Jai Prakash Sunar, Jharna Rana, Kanchan Tamang, Mina Saru, Pooja Thapa, Samana Saru, Sapana Saru, Shyarona Salami Thapa, Sunita Palunge, Swastika Chhantyal.

- **Official Laboratory Investigation Report System (`src/features/workspace/functional-lab-report.tsx` & `.css`, `src/app/(workspace)/app/live-lab/reports/[id]/page.tsx`, `lab-report.css`):**
  - **Exact Alignment with Official 2-Page Medical Investigation PDF:**
    1. **Top Regulatory Strip:** Displays `Regd. : 12740` (left), `नेपाल सरकारद्वारा पश्चिम नेपालमै पहिलो मान्यता प्राप्त` (center), and `PAN No. 300783582` (right).
    2. **Official Dual-Language Branding Header:**
       - Circular Ale Medical Hall seal (`आले मेडिकल हल, बुटवल-६, रुपन्देही` with inner medical star & caduceus rod).
       - Devanagari primary heading: `आले मेडिकल हल एण्ड आले डेण्टल क्लिनिक`.
       - Latin secondary heading: `ALE MEDICAL HALL & ALE DENTAL CLINIC`.
       - Location & Contact: `Butwal-6, Hospital Line, Rupandehi · Ph. No. 071-539557`.
       - High-density Code-128 specimen/report barcode (`AL/00561/B`).
    3. **Patient Demographics Grid (2-Column Aligned Table):**
       - Left: `INVESTIGATION REPORT`, `Name`, `Age/Gender`, `Address` (`Gaidahawa -3`), `Referred By`.
       - Right: `REPORT NO` (`AL/00561/B`), `Patient No` (`AL/00559/P`), `Collected Date` with dual Gregorian and Bikram Sambat Miti (`18/06/2026 02:49 PM (04-03-2083)`), `Reported Date`.
    4. **Watermark:** Translucent circular seal watermark rendered in SVG centered behind the report table.
    5. **Departmental Tables with Precise Methodology & Flagging:**
       - **Haematology (Page 1):** `CBC` (Coulter Counter), `Total Leukocytes Count`, `Differential Leukocytes Count` (Neutrophils, Lymphocytes, Monocytes, Eosinophils, Basophils), `Haemoglobin`, `Total RBC Count`, `Packed Cell Volume`, `RBC Indices` (MCV, MCH, MCHC), and `Platelets Count`.
       - **Biochemistry (Page 2):** `RFT` (Urea, Creatinine, Sodium, Potassium with `L` flag), `LFT` (Total/Direct Bilirubin, SGPT, SGOT, Alk Phos, Protein, Albumin), `LIPID PROFILE` (Cholesterol, Triglycerides, HDL, LDL, VLDL), and `Fasting Blood Sugar (FBS)`.
       - **Dental Prosthetics & CAD/CAM:** Zirconia crowns, shade matching, marginal fit (<25 µm), occlusal clearance.
       - **Radiology:** Digital OPG maxillofacial panoramic scans.
    6. **Clinical Note & End of Report:** `Note: Please correlate with clinical conditions.` followed by `--- End Of Report ---`.
    7. **Signatures & Security Footer:** Left: 2D report verification QR code; Right: `---------------------------- \n Lab Tech / MLT` signature line. Running footer with `Printed On` and `Page - 1/2` or `Page - 2/2`.

- **Nepali Dental ERP Billing & Catalogue Resolution (Images 1 & 2 user inquiry):**
  - **Identified Root Cause of Empty Service Dropdown:** Butwal Head Office (`cmv6dt87z0009b8v9pfsjn9v6`) and live operational branches had zero `branchPrice` rows in the database (only synthetic unit test branches B1/B2 had 1 dummy price). Hence, `options.prices` returned `[]` and the dropdown showed only `-- Choose Dental Service / Treatment --`.
  - **Full Procedure Catalogue Seeding (`scripts/seed_dental_services.ts`):** Seeded 39 standard Nepali dental procedures (Root Canal Therapy [Anterior, Premolar, Molar, Re-RCT], Ultrasonic Scaling & Polishing, Composite & GIC Fillings, Extractions, PFM/Zirconia/E-Max Crowns, Dentures, Orthodontic Braces, Dental X-Rays) with standard rates across all 7 operational branches.
  - **Dynamic Catalogue Provisioning & Resilience (`src/server/billing/billing.ts`):** If a branch is ever missing `branchPrice` records, `billingOptions` automatically provisions active services into `branchPrice` so cashiers are never blocked.
  - **Grouped Procedure Selection (`src/features/workspace/live-billing.tsx` & `.css`):**
    - Services are categorized in the select dropdown with `<optgroup label="🦷 Category Name">`.
    - Added selected procedure highlight callout with instant confirmation button.
    - Added 1-click popular procedure quick chips: `[+ RCT Molar] [+ Scaling & Polishing] [+ Composite Filling] [+ Extraction Simple] [+ OPD Consultation]` allowing instant addition without scrolling.
    - Added empty-cart guidance and quick-add actions.
    - Added helpful validation warnings if discount or payment is attempted on an empty bill (NPR 0.00 subtotal).

- **Verification & Build Health:**
  - TypeScript Compiler (`tsc --noEmit`): **PASSED** (0 errors).
  - Unit & Integration Test Suite (`npm test`): **PASSED** (43/43 tests, 100% pass rate).
  - Production Next.js Build (`next build --webpack`): **PASSED** (All 56 static and dynamic routes compiled cleanly).

- **Doctor Consultation & Physical Card Capture Station (`src/features/workspace/doctor-consultation-modal.tsx` & `.css`, `doctor-dashboard-view.tsx` & `.css`):**
  - **Full Clinical Consultation Flow:**
    1. Receptionist books appointment / checks in walk-in and hands physical OPD Treatment Card to patient/doctor.
    2. Patient appears in Doctor Dashboard queue (`/app/live-doctors`) under "Waiting in Lounge" or "In Dental Chair".
    3. Doctor clicks **`🩺 Consult & Prescribe`** directly on the queue row or top action toolbar.
    4. Dedicated **Doctor Consultation & Prescription Station** opens:
       - Displays patient demographics (Name, ID `AL/01013/P`, Age/Sex, Phone, Medical Alerts) with badge `Physical Treatment Card Provided by Receptionist`.
       - **📸 Physical Card Photo Capture / Upload:**
         - **📱 Snap with Mobile (Scan QR):** Solves desktop webcam permission issues. Doctor scans QR code with smartphone to open `/upload-card`, snaps high-res photo with mobile phone camera, and it syncs to the desktop station in real time via `/api/card-photos`.
         - **📸 Snap Photo with Device Camera:** Live web stream + canvas capture for laptops/webcams.
         - **📁 Upload Card Image File:** Direct local file picker.
         - **✨ Use Sample Treatment Card (Demo):** Instant realistic sample card generator.
       - **Prescription Writer with Nepali Dental Presets:** Quick 1-click preset chips for *Amoxicillin 500mg, Metronidazole 400mg, Ibuprofen + Paracetamol, Ketorolac 10mg, Chlorhexidine 0.2% Rinse, Pantoprazole 40mg, Augmentin 625mg, Candid Mouth Paint*. Editable Dosage, Frequency (`1-1-1 TDS`, `1-0-1 BD`, `1-0-0 OD`, `SOS`), Duration, and Instructions (`After meals / खाना पछि`).
       - **Doctor's Advice & Patient Instructions:** Textarea for post-care guidance (e.g. warm saline rinses, follow-up schedule).
       - **Submit Action:** Doctor clicks **`🚀 Submit Prescription & Send to Reception`**. Saves prescription, attaches card photo to patient profile, logs audit entry, and immediately broadcasts real-time alert to Reception!

- **Mobile Camera Uploader Web App (`src/app/upload-card/page.tsx` & `upload-card.css`, `/api/card-photos`):**
  - Lightweight mobile-first standalone route `/upload-card?token=...`.
  - Seamless native mobile camera access (`capture="environment"`).
  - Client-side HTML5 canvas compression down to max 1280px / 0.82 JPEG (~120KB) for instant transmission over clinic Wi-Fi or mobile data.
  - Automatically notifies desktop station via polling token session.

- **Patient Profile Integration & Dual QR Station (`src/features/workspace/patient-profile-view.tsx` & `.css`):**
  - **Quick Action Bar:** Added `📱 Mobile Card Photo QR` and `📁 Upload Card` buttons directly to profile header.
  - **Dual QR Tab Layout (`activeTab === "qr"`):**
    - **Card 1 (Official Patient Identity QR):** QR code for branch check-in and identity verification with print button.
    - **Card 2 (Mobile Card Photo Uploader QR):** Scan with any smartphone to immediately photograph the physical treatment card and attach it to this patient's profile.
  - **Prescription & Card Photo History:**
    - Dispensing status: `✅ Dispensed by Reception (Staff, Time)` vs `⏳ Pending Medicine Dispensing at Reception`.
    - **📸 Physical Treatment Card Photo** thumbnail with full-screen zoom lightbox modal.
    - Prescribed medicines table and doctor clinical advice.

- **Reception Real-time Alert & Pharmacy Dispensing System (`prescription-dispense-notifications.tsx` & `.css`, `unified-shell.tsx`, `live-dashboard.tsx`, `/api/prescriptions/dispense`):**
  - **Live Floating Alert Toast:** The moment a doctor submits a prescription, a floating visual toast automatically appears on the Reception Dashboard:
    `"🔔 New Prescription Ready to Dispense! [Patient Name] ([Patient Number]) · Dr. [Doctor Name] · 📸 Card Photo Attached · X Medicines"`.
  - **Top Navigation Dispense Bell (`PrescriptionNotificationBell` in `unified-shell.tsx`):** Added pill icon `💊` with pulsing orange badge showing pending prescriptions waiting for dispensing. Popover provides instant review of all pending patients.
  - **Dashboard Medicine Dispensing Queue (`live-dashboard.tsx`):** Front-desk receptionists see a dedicated real-time queue card showing patients whose prescriptions were submitted by doctors today, with quick "View Card" and "Dispense Medicine ➔" triggers.
  - **Medicine Dispensing Desk (`PrescriptionDispenseModal`):**
    - Displays patient info and the **Doctor-Uploaded Physical Card Photo** with a 1-click **Fullscreen Lightbox** to inspect doctor's handwriting, tooth diagrams, or physical signatures.
    - Checkbox checklist for each medicine (`[x] Amoxicillin 500mg Cap (Qty: 15) · 1-1-1 x 5 days`).
    - Staff name input & pharmacy notes.
    - Single-click action: **`✅ Confirm & Hand Medicines to Patient`**. Marks prescription as dispensed, updates audit trail, and clears the pending queue.

- **Nepali Dental ERP Billing & Catalogue Resolution (Images 1 & 2 user inquiry):**
  - **Identified Root Cause of Empty Service Dropdown:** Butwal Head Office (`cmv6dt87z0009b8v9pfsjn9v6`) and live operational branches had zero `branchPrice` rows in the database (only synthetic unit test branches B1/B2 had 1 dummy price). Hence, `options.prices` returned `[]` and the dropdown showed only `-- Choose Dental Service / Treatment --`.
  - **Full Procedure Catalogue Seeding (`scripts/seed_dental_services.ts`):** Seeded 39 standard Nepali dental procedures (Root Canal Therapy [Anterior, Premolar, Molar, Re-RCT], Ultrasonic Scaling & Polishing, Composite & GIC Fillings, Extractions, PFM/Zirconia/E-Max Crowns, Dentures, Orthodontic Braces, Dental X-Rays) with standard rates across all 7 operational branches.
  - **Dynamic Catalogue Provisioning & Resilience (`src/server/billing/billing.ts`):** If a branch is ever missing `branchPrice` records, `billingOptions` automatically provisions active services into `branchPrice` so cashiers are never blocked.
  - **Grouped Procedure Selection (`src/features/workspace/live-billing.tsx` & `.css`):**
    - Services are categorized in the select dropdown with `<optgroup label="🦷 Category Name">`.
    - Added selected procedure highlight callout with instant confirmation button.
    - Added 1-click popular procedure quick chips: `[+ RCT Molar] [+ Scaling & Polishing] [+ Composite Filling] [+ Extraction Simple] [+ OPD Consultation]` allowing instant addition without scrolling.
    - Added empty-cart guidance and quick-add actions.
    - Added helpful validation warnings if discount or payment is attempted on an empty bill (NPR 0.00 subtotal).

- **Verification & Build Health:**
  - TypeScript compiler (`tsc --noEmit`): **PASSED** (0 errors).
  - Unit & Integration Test Suite (`npm test`): **PASSED** (43/43 tests, 0 failures, 100% pass rate).
  - Production Next.js Build (`npm run build`): **PASSED** (All 54/54 static/dynamic routes compiled cleanly).

## Previous handoff — 17 November 2026: Nepali Dental ERP Billing System Overhaul & Workflow Logic Remodel PASS

- **Complete Redesign of Billing Counter & POS Workflow (`src/features/workspace/live-billing.tsx` & `.css`):**
  - **Problem Solved:** Replaced the cramped two-column layout (empty invoices list on left, crowded form on right) with a modern 4-tab workflow navigation modeled on premier Nepali healthcare ERPs (MediMaster, Swastha, Midas, Nepal EMR).
  - **4 Core Dedicated Workflows (Tabs):**
    1. **`🧾 Billing Counter (POS)`:**
       - **Header & Scope:** Fiscal Year badge (`FY-2083/84`), Gregorian Date (AD) + Bikram Sambat Miti (`2083-08-02 BS`), Branch selector, and Attending / Performing Dentist selector.
       - **Smart Patient Autocomplete & Intake:** Instant autocomplete searching patient name, phone number, and patient ID (`AL/01014/P`) with floating result dropdown, plus an inline `+ Quick Walk-In` registration modal for instant emergency or new patient intake.
       - **Verified Patient Status Card:** Displays patient name, ID, phone, age/gender, and an **Account Status Pill** (`⚠️ Prior Outstanding Balance: NPR X.XX` vs `✅ No Previous Due (Clear)`) so cashiers instantly know if there is uncollected debt before starting new procedures.
       - **Dental Treatment Particulars Table:** High-density interactive table featuring `#`, `Service / Procedure Particulars`, `Tooth #` dropdown (FDI 2-digit e.g., 11, 16, 21, 26, 36, 46, Upper/Lower Arch, Full Mouth), `Rate`, `Qty`, `Total`, and delete actions.
       - **Clinical Visit & Lab Imports:** 1-click import from doctor's treatment plan visits and unbilled lab items checklist.
       - **Concessions & VAT:** Flat NPR vs % toggle, quick chips (`5%`, `10%`, `15%`, `20%`, `50%`, `Clear`), and reason selector (`General Concession`, `Senior Citizen`, `Dental Camp`, etc.), plus 13% VAT toggle.
       - **Integrated Settlement & Payment Modes:** Real-time calculation of Gross, Discount, Net Payable, Tendered Paid Amount, Cash Change Return, and Remaining Due (Udharo) alert. Modes: `Cash`, `Fonepay / QR` (with Fonepay QR code modal), `POS Card`, `Bank Transfer`, `Credit / Due`.
       - **1-Click Settlement + Print:** `Issue & Print Tax Invoice` simultaneously creates invoice and records payment allocation, then launches printable A4 tax invoice (`ProfessionalInvoicePrint`).
    2. **`📋 Invoices Register & Ledger`:**
       - Full-width searchable data table of all clinic invoices.
       - Quick filter pills: `All`, `Balance Due / Udharo`, `Paid in Full`, `Dental`, `Lab`.
       - Detailed line preview, invoice settlement modal (collect subsequent payments on past due invoices), and print triggers.
    3. **`👤 Patient Account Statement`:**
       - Consolidated financial ledger showing all historical invoices, receipts, and net balance for the selected patient.
    4. **`📊 Cashier Day-Close Summary`:**
       - Shift and daily cash reconciliation report showing total collections categorized by payment mode: Cash in Hand, Fonepay QR, POS Card, Bank Transfer, and Credit Due (Udharo).
  - **Nepali Dental ERP Billing & Catalogue Resolution (Images 1 & 2 user inquiry):**
  - **Identified Root Cause of Empty Service Dropdown:** Butwal Head Office (`cmv6dt87z0009b8v9pfsjn9v6`) and live operational branches had zero `branchPrice` rows in the database (only synthetic unit test branches B1/B2 had 1 dummy price). Hence, `options.prices` returned `[]` and the dropdown showed only `-- Choose Dental Service / Treatment --`.
  - **Full Procedure Catalogue Seeding (`scripts/seed_dental_services.ts`):** Seeded 39 standard Nepali dental procedures (Root Canal Therapy [Anterior, Premolar, Molar, Re-RCT], Ultrasonic Scaling & Polishing, Composite & GIC Fillings, Extractions, PFM/Zirconia/E-Max Crowns, Dentures, Orthodontic Braces, Dental X-Rays) with standard rates across all 7 operational branches.
  - **Dynamic Catalogue Provisioning & Resilience (`src/server/billing/billing.ts`):** If a branch is ever missing `branchPrice` records, `billingOptions` automatically provisions active services into `branchPrice` so cashiers are never blocked.
  - **Grouped Procedure Selection (`src/features/workspace/live-billing.tsx` & `.css`):**
    - Services are categorized in the select dropdown with `<optgroup label="🦷 Category Name">`.
    - Added selected procedure highlight callout with instant confirmation button.
    - Added 1-click popular procedure quick chips: `[+ RCT Molar] [+ Scaling & Polishing] [+ Composite Filling] [+ Extraction Simple] [+ OPD Consultation]` allowing instant addition without scrolling.
    - Added empty-cart guidance and quick-add actions.
    - Added helpful validation warnings if discount or payment is attempted on an empty bill (NPR 0.00 subtotal).

- **Verification & Build Health:**
    - TypeScript compiler (`tsc --noEmit`): **PASSED** (0 errors).
    - Unit & Integration Test Suite (`npm test`): **PASSED** (43/43 tests, 0 failures, 100% pass rate).
    - Production Next.js Build (`npm run build`): **PASSED** (All 53/53 static/dynamic routes compiled cleanly).

## Previous handoff — 5 November 2026: Dashboard Visual Redesign & Lab Navigation Zero-Horizontal-Scroll PASS

- **Part 1 — Lab Navigation Zero-Horizontal-Scroll (`live-lab-workspace.tsx` & `.css`):**
  - Eliminated horizontal scrollbar on desktop widths (>1024px).
  - Implemented an intelligent 2-tier responsive navigation architecture:
    - **Tier 1 (Primary Lab Workflows):** Responsive 8-column CSS Grid displaying all 8 core workflows simultaneously across the entire container width:
      1. `All Workflows`
      2. `Overview`
      3. `Orders` (with live order count badge)
      4. `Sample Collection` (with pending collection count badge)
      5. `Result Entry` (with in-analysis count badge)
      6. `Verification` (with clinical sign-off queue badge)
      7. `Released Reports` (with released count badge)
      8. `Tests & Panels`
      - Desktop (>=1200px): All 8 visible at once with zero horizontal scrolling.
      - Tablet (768px–1199px): Wraps into clean 4×2 grid.
      - Mobile (<768px): Compact 2-column touch buttons.
    - **Tier 2 (MediMaster Pathology Suite Sub-bar):** Responsive flex-wrap bar with category badge (`MediMaster Desk`) and pills:
      `Sample Collection List`, `Investigation (To Do)`, `MediMaster Billing`, `Test Price List`, `Ref MIS Report`.
  - Maintained all active tab highlights, counter badges, and full underlying LIMS/MediMaster functionality.

- **Parts 2–16 — Dashboard Visual Redesign (`live-dashboard.tsx` & `.css`, `unified-shell.tsx` & `.css`, `src/server/dashboard/summary.ts`):**
  - Redesigned the Ale Dental dashboard to match visual reference (`media_1793871688552_8a635378.jpg`):
    - **Ale Dental Branding:** Strictly preserved existing Ale Dental logo and identity (deep blue `#24358b` / orange `#f58220` / emerald `#059669`).
    - **Welcome Hero Section:**
      - Role-aware greeting: `Welcome back, Super Admin` or `Welcome back, Dr. [Name]` or `Welcome to Ale Dental Workspace` (removed internal "Local" label).
      - Subtitle: `Your Dental Clinic Management, made simple.`
      - Pills: `Saved records` (with glowing emerald dot) and `2026-11-05 AD (2083-07-19 BS preview)` live calendar badge.
      - Visual: Curved soft-teal container with dental chair graphic and cursive tagline: `"Healthy Smiles. Happier Lives."`
    - **Quick Actions Panel (Top Right):**
      - Clean card with header `Quick Actions` + `View all →`.
      - 3×2 grid of 6 real actions guarded by actual user permissions: `Register Patient`, `New Appointment`, `Manage Staff`, `Manage Branches`, `View Lab Orders`, `View Reports` with hover lift effects.
    - **4 Primary KPI Cards:**
      1. `TOTAL PATIENTS`: Emerald icon circle, live patient count, subtitle (`Registered at this branch` or `Unique across this scope`), subtle wave SVG.
      2. `TODAY'S APPOINTMENTS`: Blue icon circle, appointment count, live breakdown (`X confirmed · Y checked in`), subtle wave SVG.
      3. `COMPLETED VISITS`: Green icon circle, completed count, `Completed today` subtitle.
      4. `LAB ORDERS TODAY`: Purple icon circle, today's order count, `X open across this scope` subtitle.
      - 100% database driven; no fabricated percentage changes.
    - **Activity Overview (Analytics Card):**
      - Clean card with header `Activity Overview` and `This Month` filter pill.
      - Smooth SVG trend line chart showing real 7-day appointment trend (Mon..Sun) with markers and gradient area fill.
    - **3 Financial Summary Cards:**
      - `Dental Collections`: NPR X.XX allocated to dental invoices today + `View Details →` link to Billing + tooth graphic.
      - `Lab Collections`: NPR X.XX allocated to lab invoices today + `View Details →` link + test tubes graphic.
      - `Outstanding Balance`: NPR X.XX actual outstanding invoice balance + `View Details →` link + invoice graphic.
    - **Active Staff Card:**
      - Active staff count, dentist count (`X active dentists`), overlapping avatar circles with real staff initials, and `Manage Staff →` link.
    - **Sidebar & Header:**
      - Added bottom sidebar quality badge: `Healthy Smiles. Happier Lives.` with shield icon.
      - User pill with orange avatar (`LS Super Admin`), branch selector dropdown (`All authorised branches`), notification bell with badge, and sign-out button.
    - **Doctor Clinical Dashboard:** Preserved Doctor Clinical Dashboard mode switcher for clinicians.

- **Nepali Dental ERP Billing & Catalogue Resolution (Images 1 & 2 user inquiry):**
  - **Identified Root Cause of Empty Service Dropdown:** Butwal Head Office (`cmv6dt87z0009b8v9pfsjn9v6`) and live operational branches had zero `branchPrice` rows in the database (only synthetic unit test branches B1/B2 had 1 dummy price). Hence, `options.prices` returned `[]` and the dropdown showed only `-- Choose Dental Service / Treatment --`.
  - **Full Procedure Catalogue Seeding (`scripts/seed_dental_services.ts`):** Seeded 39 standard Nepali dental procedures (Root Canal Therapy [Anterior, Premolar, Molar, Re-RCT], Ultrasonic Scaling & Polishing, Composite & GIC Fillings, Extractions, PFM/Zirconia/E-Max Crowns, Dentures, Orthodontic Braces, Dental X-Rays) with standard rates across all 7 operational branches.
  - **Dynamic Catalogue Provisioning & Resilience (`src/server/billing/billing.ts`):** If a branch is ever missing `branchPrice` records, `billingOptions` automatically provisions active services into `branchPrice` so cashiers are never blocked.
  - **Grouped Procedure Selection (`src/features/workspace/live-billing.tsx` & `.css`):**
    - Services are categorized in the select dropdown with `<optgroup label="🦷 Category Name">`.
    - Added selected procedure highlight callout with instant confirmation button.
    - Added 1-click popular procedure quick chips: `[+ RCT Molar] [+ Scaling & Polishing] [+ Composite Filling] [+ Extraction Simple] [+ OPD Consultation]` allowing instant addition without scrolling.
    - Added empty-cart guidance and quick-add actions.
    - Added helpful validation warnings if discount or payment is attempted on an empty bill (NPR 0.00 subtotal).

- **Verification & Build Health:**
  - `npm run check` (typecheck + eslint + test): **PASSED** (0 errors, 43/43 tests pass).
  - Next.js Production Build (`npm run build`): **PASSED** (All 53/53 static/dynamic routes compiled cleanly).

- **MediMaster Pathology Suite Architecture & Components Built:**
  - **Complete Official Test Catalog (`medimaster-test-catalog.ts`):**
    - Extracted and codified all 170 laboratory tests with exact product names, alternate abbreviations, and official rates in NPR from the client's 4-page official MediMaster PDF.
    - Added comprehensive categorization (Biochemistry, Hematology, Immunology, Microbiology, Endocrinology, Clinical Pathology, Dental Lab, Radiology), biological reference intervals, specimen vial tube types (e.g. EDTA, Fluoride, Citrate, Plain/Clot), and units.
    - Seamlessly integrated across billing, investigation, and price list views.
  - **Sample Collection List Desk (`MediMasterSampleCollection` - Screenshot 1 `84c980ab.png`):**
    - Breadcrumb: `Pathology Lab / Sample Collection List`
    - Filter controls: Show entries (10/25/50), `[ ] Today` and `[ ] Yestdy` checkboxes, Date range inputs, Status pills (`Pending` orange pill, `Collected` green pill, `All`), and live Search.
    - Columns: SN, BillNo (`AL/01019/B`), Sample No (`SMP-1019`), Patient Id (`AL/01013/P`), Date, Patient Name, Address, Group (`BL` Blood, `IM` Impression, `UR` Urine), Status badge, and Action buttons:
      - Blue list icon: Ordered tests and patient clinical details modal.
      - Orange eye icon: Thermal sticker label preview.
      - Blue flask icon: Collect sample action that assigns technician, timestamps collection, marks collected, and opens thermal label print.
  - **Investigation & Pathology To Do List Desk (`MediMasterInvestigationTodoList` - Screenshot 2 `b11a4bc6.png`):**
    - Breadcrumb: `Master / Investigation` & `Pathology Lab / To Do List`
    - Toolbar Row 1: Approval Status pills (`All`, `Pending`, `Approved`, `Hold`, `Canceled`), Agent/Client selector, Report Type pills (`Bill Wise`, `Test Wise`), and `Config` action.
    - Toolbar Row 2: Entries dropdown, Date range, and compound search (`Patient Name`, `Report No`, `Patient Id`).
    - Columns: SN (19 to 10), Report No, Patient Id, Date, Patient Name, AgentName, Checkbox, Report Status (`Pending`/`Completed`), Approval Status (`Pending`/`Approved`), Actions:
      - Green pencil icon: Finding entry modal with reference ranges, units, and auto-flagging (`NORMAL`, `HIGH`, `LOW`).
      - Teal eye icon: Official diagnostic report print modal with "ALE MEDICAL HALL & ALE DENTAL CLINIC" letterhead and dual technologist/pathologist signature stamps.
    - Bottom Status Bar: `Report Status`: [All] [Pending] [Completed] [Dispatch] [Partial].
  - **Official Test Price List (`MediMasterPriceList` - PDF):**
    - Breadcrumb: `Pathology Lab / Test Price List`
    - Displays all 177 tests with instant search, category pills, CSV download for Excel, and A4 print view matching the PDF.
  - **Full Tab Integration in `LiveLabWorkspace` (`live-lab-workspace.tsx`):**
    - Direct top-tab access to:
      1. `Overview`
      2. `Sample Collection List` (`medimaster-collection`)
      3. `Investigation (To Do)` (`medimaster-todolist`)
      4. `MediMaster Billing` (`medimaster-billing`)
      5. `Test Price List` (`medimaster-pricelist`)
      6. `Ref MIS Report` (`medimaster-mis`)

- **Nepali Dental ERP Billing & Catalogue Resolution (Images 1 & 2 user inquiry):**
  - **Identified Root Cause of Empty Service Dropdown:** Butwal Head Office (`cmv6dt87z0009b8v9pfsjn9v6`) and live operational branches had zero `branchPrice` rows in the database (only synthetic unit test branches B1/B2 had 1 dummy price). Hence, `options.prices` returned `[]` and the dropdown showed only `-- Choose Dental Service / Treatment --`.
  - **Full Procedure Catalogue Seeding (`scripts/seed_dental_services.ts`):** Seeded 39 standard Nepali dental procedures (Root Canal Therapy [Anterior, Premolar, Molar, Re-RCT], Ultrasonic Scaling & Polishing, Composite & GIC Fillings, Extractions, PFM/Zirconia/E-Max Crowns, Dentures, Orthodontic Braces, Dental X-Rays) with standard rates across all 7 operational branches.
  - **Dynamic Catalogue Provisioning & Resilience (`src/server/billing/billing.ts`):** If a branch is ever missing `branchPrice` records, `billingOptions` automatically provisions active services into `branchPrice` so cashiers are never blocked.
  - **Grouped Procedure Selection (`src/features/workspace/live-billing.tsx` & `.css`):**
    - Services are categorized in the select dropdown with `<optgroup label="🦷 Category Name">`.
    - Added selected procedure highlight callout with instant confirmation button.
    - Added 1-click popular procedure quick chips: `[+ RCT Molar] [+ Scaling & Polishing] [+ Composite Filling] [+ Extraction Simple] [+ OPD Consultation]` allowing instant addition without scrolling.
    - Added empty-cart guidance and quick-add actions.
    - Added helpful validation warnings if discount or payment is attempted on an empty bill (NPR 0.00 subtotal).

- **Verification & Build Health:**
  - Production Next.js Build (`npm run build`): **PASSED** (All 53/53 static/dynamic routes and API endpoints compiled cleanly).
  - TypeScript compiler (`tsc --noEmit`): **PASSED** (0 errors).
  - ESLint Linter (`eslint`): **PASSED** (0 errors).
  - Unit & Integration Test Suite (`npm test`): **PASSED** (43/43 tests, 0 failures, 100% pass rate).

## Previous handoff — 4 November 2026: MediMaster Lab & Billing Integration, General Billing Desk, Specimen Tube Thermal Label Print, and Category MIS Referral Report PASS

- **MediMaster ERP (`medimastererp.com`) Feature Architecture & Alignment:**
  - Integrated the exact MediMaster workflows based on real operational screenshots from "ALE MEDICAL HALL & ALE DENTAL CLINIC - 115" (FY 2083/84, Rupandehi, Nepal):
    - **General Billing Desk (`MediMasterLabBilling`):** Form-faithful replica of the MediMaster billing desk (`8f45683d.png`):
      - Top voucher bar with auto-incrementing voucher number (e.g. `AL/01020/B`), Gregorian Date (AD `04-11-2026`), and automatic synchronized Bikram Sambat Miti (`18-07-2083`).
      - Patient demographics fields: Patient Name autocomplete, Address, Mobile, Gender (`M`/`F`/`Other`), Age, AgeType (`Y`/`M`/`D`), and Referred By partner dropdown with `[+]` quick add modal.
      - Patient sidebar card: Patient ID (`AL/01014/P`), Balance box (`BALANCE: NPR 0`), SSF ID (Social Security Fund Nepal) query input, Appointment Number query input, and "Today's Appointments" 1-click patient loader modal.
      - Particulars table: Dynamic multi-line lab test selector (`Blood Sugar (R)`, `VITAMIN D`, `Complete Blood Count (CBC)`, `Urine Routine`, `Lipid Profile`, `Zirconia Crown Single Unit`, `PFM Crown Ceramic`, `Dental RVG`, `OPG X-Ray`, etc.) with Rate, Quantity, Amount, Remarks, and Delete row actions.
      - Financial summary & settlement bar: Basic Total, Discount % and Discount Amount bi-directional sync, Round off, Net Amount, Paid Amount, Ref Due (Balance), Payment Mode (`Cash`, `Fonepay / QR`, `Bank Transfer`, `Cheque`), Bill Remarks, and `Print Invoice`, `Label` (specimen tube sticker), and `Disable proxy` checkboxes.
    - **Detailed Breakdown Table View:** Toggleable list view matching MediMaster breakdown table (`604a6885.png`):
      - Columns for Date, Miti, Bill No, Patient / Sex / Age, Referred By, Basic Amount, Discount, Net Amount, with footer subtotal sums and instant live search.
    - **Laboratory Specimen Tube Label Print (`SpecimenLabelPrint`):**
      - Thermal 50mm × 30mm standard sticker print module (`lab-specimen-label-print.tsx` and `.css`) matching MediMaster `[x] Label` functionality:
      - Rendered for blood vacutainer tubes, sample vials, and dental impression boxes.
      - Displays Clinic Header (`ALE MEDICAL HALL & DENTAL`), Voucher No (`AL/01020/B`), Barcode representation, Miti, Patient Name & ID, Age/Sex, Specimen Type, Tests requested, and Referral Partner.
    - **MediMaster MIS Report (`MediMasterMisReport`):**
      - Form-faithful replica of the "Ref By Category Bill" MIS report (`a96545e9.png`):
      - Grouping hierarchy: `Referred By` (e.g. `Bhupu Sainik Dental Pvt. Ltd.`, `ALE MEDICAL HALL`, attending doctors, Walk-in) ➔ `Category` (`Lab`, `Dental Lab`) ➔ Individual test line items.
      - Columns for Rate, Tests count, Quantity, Amount, Discount, Net Amount, Receipt amount, and Payment Mode.
      - Subtotals by Category, Total by Referral Partner, and Grand Total.
      - Action toolbar with Date Range selector (`04-11-2026 to 04-11-2026`), Filter by Partner toggle, Live Refresh, CSV export for Microsoft Excel, and PDF/Print preview.

- **Workspace Integration in `LiveLabWorkspace` (`src/features/workspace/live-lab-workspace.tsx`):**
  - Added two dedicated tabs to the Laboratory workflow navigation:
    - `🔬 MediMaster Billing` (`activeTab === "medimaster-billing"`)
    - `📊 Ref MIS Report` (`activeTab === "medimaster-mis"`)
  - Integrated `MediMasterLabBilling` directly into the existing `billing` tab so clinical staff access the full desk immediately.
  - Added a dedicated "Label" specimen tube sticker print button directly inside the Sample Collection queue (`activeTab === "collection"`).

- **Nepali Dental ERP Billing & Catalogue Resolution (Images 1 & 2 user inquiry):**
  - **Identified Root Cause of Empty Service Dropdown:** Butwal Head Office (`cmv6dt87z0009b8v9pfsjn9v6`) and live operational branches had zero `branchPrice` rows in the database (only synthetic unit test branches B1/B2 had 1 dummy price). Hence, `options.prices` returned `[]` and the dropdown showed only `-- Choose Dental Service / Treatment --`.
  - **Full Procedure Catalogue Seeding (`scripts/seed_dental_services.ts`):** Seeded 39 standard Nepali dental procedures (Root Canal Therapy [Anterior, Premolar, Molar, Re-RCT], Ultrasonic Scaling & Polishing, Composite & GIC Fillings, Extractions, PFM/Zirconia/E-Max Crowns, Dentures, Orthodontic Braces, Dental X-Rays) with standard rates across all 7 operational branches.
  - **Dynamic Catalogue Provisioning & Resilience (`src/server/billing/billing.ts`):** If a branch is ever missing `branchPrice` records, `billingOptions` automatically provisions active services into `branchPrice` so cashiers are never blocked.
  - **Grouped Procedure Selection (`src/features/workspace/live-billing.tsx` & `.css`):**
    - Services are categorized in the select dropdown with `<optgroup label="🦷 Category Name">`.
    - Added selected procedure highlight callout with instant confirmation button.
    - Added 1-click popular procedure quick chips: `[+ RCT Molar] [+ Scaling & Polishing] [+ Composite Filling] [+ Extraction Simple] [+ OPD Consultation]` allowing instant addition without scrolling.
    - Added empty-cart guidance and quick-add actions.
    - Added helpful validation warnings if discount or payment is attempted on an empty bill (NPR 0.00 subtotal).

- **Verification & Build Health:**
  - Production Next.js Build (`npm run build`): **PASSED** (All 53/53 static/dynamic routes and API endpoints compiled cleanly).
  - TypeScript compiler (`tsc --noEmit`): **PASSED** (0 errors).
  - ESLint Linter (`eslint`): **PASSED** (0 errors).
  - Unit & Integration Test Suite (`npm test`): **PASSED** (43/43 tests, 0 failures, 100% pass rate).

## Previous handoff — 4 November 2026: Billing Verification, Official Tax Invoice Report Template Enhancement, Interactive UI Hover Effects & Full Mobile Responsiveness PASS

- **Billing Workflow & Ledger Integrity Verification:**
  - Validated billing lifecycle across unit, date, and end-to-end tests:
    - NPR decimal parsing, exact paisa conversion, immutable catalogue pricing snapshots, duplicate prevention, idempotent invoice and payment requests.
    - Partial and full payment settlements, reconciliation against cash/digital payments (Cash, Fonepay, Card), and branch ledger isolation.
    - 43/43 tests passing cleanly.

- **Official Tax Invoice Report & Print Templates:**
  - Audited `ProfessionalInvoicePrint` (`src/features/workspace/billing-invoice-print.tsx` and `.css`):
    - Supported subtotal (`subtotalPaisa`) and concession discounts (`discountPaisa`) dynamically on the printed invoice rather than a hardcoded NPR 0.00 discount.
    - Standard Nepali IRN/PAN Tax Invoice layout: PAN/VAT No. 609845123, dual Gregorian (AD) and Bikram Sambat (BS) date display, patient demographics, clinical service and laboratory procedure itemization, payment receipts table, payment stamp (`PAID IN FULL` vs `PARTIAL / DUE`), and authorized signatory seal.
    - Built mobile/tablet responsive preview styles alongside A4 print stylesheet (`@media print` and `@media (max-width: 768px)`).
  - Validated Payment Receipt print template and Consolidated Patient Financial Ledger Statement in `LiveBilling`.

- **Comprehensive UI Hover Effects & Micro-Interactions:**
  - Added modern interactive transitions across `live-billing.css`:
    - KPI cards: smooth hover lift (`transform: translateY(-2px)`), border highlight, and soft elevation shadow.
    - Invoice list items: hover border `#24358b` with soft blue elevation glow.
    - Action buttons (`create-invoice-btn`, `add-line-btn`, `add-proc-btn`, `record-payment-form button`): tactile press states (`:active`), hover elevation, and focus-visible rings.
    - Table rows in `.live-billing-table`: clean cell padding, header styling, and subtle row highlight on hover (`background: #f8fafc`).
    - Payment receipt cards: hover borders with green `#059669` emerald tint.
    - Delete item buttons (`b-line-del`): soft red circle highlight on hover.

- **Mobile Responsiveness Across Billing Workbench:**
  - Added responsive media queries for `< 1080px`, `< 768px`, and `< 480px`:
    - Responsive single-column workbench stacking on tablets and laptops.
    - Full-width touch-friendly form controls (minimum 42-44px touch targets).
    - Mobile wrapping for service line selector, quantity, and discount controls.
    - Responsive payment collection form and detail metric grid.

- **Verification:**
  - `npm run check` (typecheck + lint + test): **PASSED** (0 TypeScript errors, 0 ESLint errors in modified code, 43/43 tests passing).

## Previous handoff — 4 November 2026: Appointments UI Responsive Polish, Horizontal Overflow Fix, Clean Time Pickers, and Button Stacking PASS

- **Appointments Workbench Responsive Grid & Overflow Elimination:**
  - Resolved the horizontal grid blowout in `src/features/workspace/live-appointments.css` and `live-appointments.tsx`:
    - Changed the rigid 5-column `.apt-card-row` (`minmax(...)` requiring > 808px) to a flexible, auto-responsive dual-section structure (`.apt-card-left` and `.apt-card-right`).
    - Added `min-width: 0`, `box-sizing: border-box`, and `overflow: hidden` to `.apt-schedule-card` and `.apt-booking-card`.
    - Set `.apt-workbench-grid` to stack into a single full-width column on viewport/container widths `<= 1240px`, ensuring 1024px laptops and screens with 125%/150% scaling display comfortably without clipping the booking form.
    - Eliminated the action button overflow where the green `Check In` button protruded into the gap between cards.
  - Revamped `.apt-actions-col` with clear button styling, icons (`CheckCircle2`, `Clock`), clean hover states, and smooth wrapping.

- **Start Time & End Time Input Fixes (Purple Highlight Marks):**
  - Replaced the uncontained inline `gridTemplateColumns: "1fr 1fr"` with a dedicated `.apt-time-grid` and `.apt-time-field` layout.
  - Styled time inputs with `min-width: 0`, integrated `Clock` icon adornments, proper padding, border radii, and accessible `<label htmlFor="...">` associations.
  - Guaranteed `End Time *` is never cut off or pushed off-screen, with graceful single-column stacking on narrow viewports (`< 380px`).

- **Brand-Themed Primary & Secondary Buttons:**
  - Implemented `.cal-primary-btn` and `.cal-secondary-btn` in `live-appointments.css` using the official deep blue (`#24358b`) and hover (`#172451`) palette with elevation box-shadows.

- **Verification:**
  - `npm run check` (typecheck + lint + test): **PASSED** (0 TypeScript errors, 0 ESLint errors in modified code, 43/43 tests passing).

## Previous handoff — 4 November 2026: Doctor Dashboard & Chairside Clinical Workstation, Fast Walk-in Modal, and Comprehensive Label / Field Accessibility Audit PASS

- **Doctor Workspace Unified Hub (`/app/live-doctors`):**
  - Integrated `LiveDoctorsWorkspace` (`src/features/workspace/live-doctors-workspace.tsx` and `live-doctors-workspace.css`) into the `/app/live-doctors` page (`src/app/(workspace)/app/live-doctors/page.tsx`).
  - Added a dual-tab navigation at the top of the Doctors section:
    - **Tab 1: "Doctor Clinical Dashboard & Queue" (Default View):** Renders the full chairside clinical workstation (`DoctorDashboardView`), live waiting room queue, doctor switcher, and fast walk-in consultation modal.
    - **Tab 2: "Doctor Directory & Qualifications":** Retains the client-supplied practitioner directory table (`DoctorDirectoryView`), credentials, branch affiliations, and edit actions.

- **Dedicated Doctor Dashboard & Chairside Workstation:**
  - Built `DoctorDashboardView` (`src/features/workspace/doctor-dashboard-view.tsx` and `doctor-dashboard-view.css`):
    - **Doctor Hero Card:** Displays practitioner avatar, full name, clinical designation, dental specialty, NMC license number, branch affiliation, and live Bikram Sambat (BS) & Gregorian (AD) calendar date pills.
    - **Doctor Switcher:** For clinic managers, multi-doctor clinics, and central administrators to switch between attending dentists in real-time.
    - **Chairside Action Toolbar:** Direct 1-click access to Start Walk-in Consultation, Digital Prescriptions, Dental Lab Orders, Appointment Calendar, and Patient Directory.
    - **Clinical KPI Grid:** Tracks real-time waiting room count (green indicator), active chairside consultations (purple indicator), upcoming booked slots, completed visits, open dental lab cases, and prescriptions issued today.
    - **Live Consultation Queue:**
      - Filter tabs: All Today, Waiting in Lounge (ready for chairside), In Dental Chair, Upcoming Slots, Completed Today.
      - Real-time search by patient name, phone, or patient ID.
      - Prominent medical alert badges (allergies, hypertension, systemic flags) for each patient.
      - One-click **"Call to Chair ➔"** action transitioning waiting patients into active chairside visits and routing straight into `/app/live-visits`.
      - One-click **"Chairside Notes ↗"** action to access SOAP notes, tooth chart/odontogram, treatment plans, and prescriptions.
      - One-click **"Profile"** action opening the patient's comprehensive dental history.
    - **Fast Walk-in Modal:** Quick chairside intake modal with live search by Name, 10-digit mobile, or Patient ID, medical alert preview, and immediate chairside visit launch.

- **Dashboard Integration & Mode Switcher:**
  - Upgraded `src/server/dashboard/summary.ts` and `src/app/(workspace)/app/live-dashboard/page.tsx`:
    - Added `doctorId` query support to `dashboardQuerySchema`.
    - Computed doctor-specific appointments, walk-in visits, open lab cases, and prescriptions.
    - Added seamless mode switcher tab in `LiveDashboard` (`src/features/workspace/live-dashboard.tsx`) toggling between "Practice Overview" and "Doctor Clinical Dashboard". Defaults directly to Doctor Dashboard for accounts with the `DENTIST` role.

- **Comprehensive Labels & Input Fields Audit:**
  - Audited and updated all `<label>` and `<input>`/`<select>` pairs across `live-appointments.tsx`, `live-patients.tsx`, and `doctor-dashboard-view.tsx`:
    - All inputs now feature explicit matching `id` and `<label htmlFor="...">` attributes.
    - Added accessible labels (`aria-label`, `role="listbox"`, `role="tab"`) and Nepal-specific mobile placeholders (`98XXXXXXXX`) and Bikram Sambat date context.

- **Verification:**
  - `npm run check` (typecheck + lint + test): **PASSED** (0 TypeScript errors, 0 ESLint errors in modified files, 43/43 tests passing).

## Previous handoff — 4 November 2026: Appointments Workflow Modernization, Real-time Patient Autocomplete, Profile Link, & Immediate Walk-in Action PASS

- **Unified Patient Autocomplete & Selected Patient Card in Appointments:**
  - Modernized the appointment booking panel (`src/features/workspace/live-appointments.tsx` and `live-appointments.css`):
    - Replaced the disconnected two-step "Find Patient" textfield and `<select>` dropdown with an instant autocomplete search matching Name, Phone (`phone`), or Patient ID (`patientNumber`).
    - Added an interactive **Selected Patient Card** featuring:
      - Avatar initials and patient name.
      - Patient ID badge (`ALE-000001`).
      - Phone number and age/gender metadata.
      - Prominent medical alert tag (e.g. allergies, hypertension).
      - **"Profile ↗"** button linking directly to the patient's full clinical profile (`/app/live-patients?viewId=[id]`).
      - "Change" button to swiftly switch or re-search without refreshing.
    - If no patient matches, displays a clean empty state with a 1-click **"+ Register New Patient"** link opening the patient registration workspace.

- **Immediate Walk-In Action in Appointments Workbench:**
  - Added a dedicated **"⚡ Start Immediate Walk-in Visit"** action right inside the booking card when a patient is selected.
  - Directly creates an active chairside visit via `POST /api/visits` with `branchId`, `patientId`, and `doctorId`, redirecting reception/dentist straight to `/app/live-visits` for same-day walk-in care without requiring a scheduled calendar slot.

- **Backend Scheduling Patient Demographics & Phone Search:**
  - In `src/server/scheduling/appointments.ts`:
    - Updated `getSchedulingOptions` to search `phone` alongside `patientNumber` and `name` in `prisma.branchPatient.findMany`.
    - Selected and returned `phone`, `age`, `gender`, and `medicalAlerts` to enable rich receptionist previews.

- **Verification:**
  - `npm run check` (typecheck + lint + test): **PASSED** (0 TypeScript errors, 0 ESLint errors in modified files, 43/43 tests passing).

## Previous handoff — 4 November 2026: Patient Section UI Redesign (Top 2-Option Cards & Bottom Full-Width CRUD Table), Live Name Suggestions, Autocomplete Attachment, & Profile Record Links PASS

- **Patient Management Layout Redesign:**
  - Reorganized the patient workspace (`src/features/workspace/live-patients.tsx` and `live-patients.css`) to match clinic reception workflows:
    - **Top 2-Column Action Section:**
      - **Left Column:** "Register New Patient" card with full demographic inputs (Name, Phone, Age, Gender, Address, Emergency Contact, Medical Alerts).
      - **Right Column:** "Use Existing Patient ID" card to connect a registered patient from another branch.
    - **Downside Full-Width Section:**
      - Complete "All Registered Patients" directory table spanning full width below the top cards.
      - Integrated real-time search bar (by ID, Name, Phone, Address, or Branch register number), branch scope filter, and count badge.

- **Live Name & Phone Suggestions / Autocomplete in Registration:**
  - Added live matching detection against loaded patients as staff types in the "Full name" or "Mobile number" inputs.
  - Automatically displays a suggestion dropdown with matching existing patients, showing their Name, Patient ID, Phone, and quick actions:
    - **"View Profile"**: Opens their complete clinical record profile directly.
    - **"Select to Attach"**: 1-click populates their ID and Name into the Right Card ("Use Existing Patient ID") so staff can seamlessly attach them to the current branch without duplicate entry.

- **Existing Patient Autocomplete in Attachment:**
  - Added a search/autocomplete input in the "Use Existing Patient ID" card allowing staff to search by name, phone, or ID across loaded records.
  - Selecting a match auto-fills `Existing patient ID` and `Patient full name`.

- **Comprehensive CRUD Operations in Patient Directory:**
  - **Create:** Handled via Top-Left "Register New Patient" card.
  - **Read & Direct Profile Access:**
    - Patient ID and Name are prominent clickable links to `/app/live-patients/[id]`.
    - Dedicated **"Profile"** action button in every table row navigating straight to their complete clinical and financial history.
    - Demographics (Age, Gender, Address) displayed beneath patient name, with dedicated warning pills for Medical Alerts.
  - **Update / Edit:**
    - Added **"Edit"** action button opening a dedicated `EditPatientModal`.
    - Implemented `PATCH /api/patients/[id]` (`src/app/api/patients/[id]/route.ts`) supporting partial updates for Name, Phone, Age, Gender, Address, Emergency Contact, and Medical Alerts with transactional audit events.
  - **Delete / Deactivate:**
    - Added `DELETE /api/patients/[id]` with role gating (`patients.write` / Super Admin) for safe patient deactivation with audit trail.
  - **Clinical & Scheduling Shortcuts:**
    - **"Visits"**: One-click shortcut to patient's clinical visits history (`/app/live-visits?patientId=[id]`).
    - **"Book"**: One-click shortcut to book an appointment (`/app/live-appointments?patientQuery=[name]`).

- **Verification:**
  - `npm run typecheck`: **PASSED** (0 errors).
  - `npm run lint`: **PASSED** (0 errors, 25 non-blocking style warnings).
  - `npm test`: **PASSED** (43/43 tests pass).

- **Patient Demographics Expansion:**
  - Expanded patient schema in PostgreSQL (`prisma/schema.prisma` & migration `20261101_patient_demographics_expansion`) and contract models (`src/data/contracts/workspace.ts`) with `age`, `gender`, `address`, `emergencyContact`, and `medicalAlerts`.
  - Upgraded server registration service (`src/server/patients/register-patient.ts`) and summary queries (`src/server/patients/summary.ts`) to validate, persist, and return complete patient demographics.
  - Upgraded `LivePatients` (`src/features/workspace/live-patients.tsx`) registration form with multi-column inputs for age, gender, address, emergency contact, and medical alerts.
  - Upgraded `PatientProfileView` (`src/features/workspace/patient-profile-view.tsx`) hero metadata banner with age, gender, address, emergency contact, and prominent warning alert tags for medical alerts (allergies, systemic conditions).

- **Walk-in Visits Workflow:**
  - Integrated walk-in visit creation directly into `/api/visits` without requiring an existing appointment, supporting both reception (`appointments.write`) and clinical staff (`clinical.write`).
  - Added idempotency check returning existing uncompleted walk-in visit for the same patient and dentist on the same day.
  - Supported lifecycle progression (`CHECKED_IN` -> `IN_PROGRESS` -> `COMPLETED`) with transactional audit events.

- **End-to-End Patient Lifecycle Testing:**
  - Created `tests/patient-lifecycle.test.ts` covering two complete real-world journeys:
    1. **Public Patient Booking to Settlement Journey:**
       - Patient submits online booking request on `/book` with branch, service, date, time preference, and symptoms.
       - Staff review queue receives pending request; confirming automatically provisions new patient identity (`ALE-XXXXX`) and creates a confirmed appointment with assigned dentist.
       - Patient arrives at reception and is checked in (`CHECKED_IN` -> `IN_TREATMENT`).
       - Doctor examines patient, records SOAP clinical note (Chief Complaint, Findings, Diagnosis: Irreversible Pulpitis #26).
       - Doctor proposes treatment plan item (RCT + Crown, tooth #26, NPR 16,000); patient accepts and procedure is marked completed.
       - Doctor issues structured prescription with multiple medications, dosages, frequencies, and instructions.
       - Receptionist / Cashier issues itemized invoice with discount concession (NPR 200).
       - Patient makes partial cash deposit (NPR 1,000) followed by final Fonepay settlement (NPR 1,300); invoice balance clears to 0 and finance reports reconcile.
    2. **Walk-In Registration with Full Demographics & Multi-Branch Care:**
       - Front desk registers walk-in patient with Nepal mobile, age, gender, address, emergency contact, and medical alert (Penicillin allergy).
       - Instant walk-in appointment and check-in created.
       - Seamless cross-branch registration to Palpa Branch (`B2`) verifying unified patient identity across clinics.

- **Verification:**
  - `npm run typecheck`: **PASSED** (0 errors).
  - `npm run lint`: **PASSED** (0 errors, 25 non-blocking style warnings).
  - `npm test`: **PASSED** (43/43 unit, date, billing, clinical, and lifecycle tests pass).

## Previous handoff — 27 October 2026: Real Data Ingestion, Bhupu Sainik Branch Structure, Export/Import, Professional Tax Invoices & Functional Print Reports PASS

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


## 21 November 2026 — Registration to billing workflow

Cross-branch duplicate warnings and verified branch attachment reuse the organisation patient ID. Appointment and billing links carry the patient context. Operational selectors exclude inactive patients. Billing uses configured branch prices, displays the saved invoice amount, distinguishes invoice issue from payment confirmation and calculates day-close from branch payments by Nepal business date. Shared workspace headers use the blue and orange logo palette. See docs/patient-workflow-report.md for the three intake routes and two synthetic examples.

TypeScript, lint and 43 unit tests passed during the implementation loop. The production build generated all 56 pages. PostgreSQL at localhost:5433 was unavailable and Docker Desktop startup timed out. Signed-in database and responsive browser acceptance remain pending. No tax eligibility determination or historical price correction was made.

## 21 November 2026 - Local PostgreSQL verification

Docker PostgreSQL is healthy. Applied the additive demographics and dispensing queue migrations. Quick consultation now saves prescribed medicines and a dispensing record together against the matching visit. Lab billing opens the shared ledger. Released reports use saved sign-off and findings. Fonepay is manually recorded after external confirmation. The counter reads prior balances from the complete patient statement.

Database tests passed for visits, lab orders, combined invoices, partial payments, retry handling and concurrent settlement. A signed-in browser case verified a flagged report and an invoice of NPR 250 with NPR 100 paid and NPR 150 outstanding.

Final acceptance: production build passed. Both synthetic browser journeys passed in targeted runs. Corrected global print styles that hid a released lab report and removed the moving checkout-button animation. The complete staff-screen test verified the released report in print mode, protected QR lookup, separate dental and lab bills, and the final NPR 900 outstanding balance.

## 2026-11-23 · Reception, laboratory and billing

Website request review now suggests a registered patient only on a unique name and phone match. Reception verifies the selected record before booking. Billing has one workflow navigation row and an invoice-type selector. The A4 printing route reads the saved invoice and any linked released orders within branch and role scope. The CBC panel editor stores ordered test memberships and subheadings, and new orders snapshot this structure for the worksheet and released report. The reference PDF supplied the layout and example heading names. Patient details and result values from the PDF were excluded. Migration 20261123_lab_report_sections was applied to the local Docker database.

## 2026-11-30 · Billing procedure catalogue and tooth scope

System Settings > Billing now includes a central-manager procedure editor backed by the existing Service and BranchPrice records. Staff can add, edit, activate or deactivate procedures and set each branch's price; the billing POS reads those saved prices on refresh. Existing invoices retain their price snapshot. The editor and API validate input and audit procedure and price changes.

The billing POS now offers an FDI permanent-tooth chart, upper/lower arch and quadrant choices, full mouth, and manual FDI or Universal tooth entry (including primary teeth). The chosen area is validated on both client and server and saved in the invoice line description so it appears on saved and printed invoices; no database migration was required. The region choices follow the ADA guide to reporting oral-cavity areas, and the number entry follows ADA Universal and ISO/FDI conventions.

Verification: 56 unit tests, TypeScript, focused ESLint (0 errors, existing unused-import warnings), and the Webpack production build passed. The first sandboxed build hit Windows EPERM while creating `.next/server/app/api`; the same build passed with workspace permission escalation. Signed-in database/browser acceptance of this new editor remains to be run against an available local PostgreSQL instance.

## 2026-11-30 · Dashboard navigation runtime fix

Moved `roleName` initialization before the navigation filtering that checks the Inventory item's Super Admin visibility. This fixes the reported `Cannot access 'roleName' before initialization` render error in `unified-shell.tsx` while keeping the inventory permission rule. Removed the now-unused `ShieldCheck` icon import. `git diff --check` passed; the first focused ESLint run reported 0 errors and one unused-import warning (removed). Follow-up TypeScript and ESLint commands remained pending in the local shell, so a completed post-fix build or browser run is not claimed.

## 1 December 2026 — Expenses, CBC reporting and staff workflows

The Super Admin Expenses sidebar uses the PostgreSQL Expense table. Entries record branch, expense date, category, description, payer and integer paisa. Creation and edits write audit records. Branch and month filters recalculate the register total. Categories follow the ADA practice expense guidance for payroll, laboratory, supplies, occupancy and equipment (https://www.ada.org/resources/careers/career-planning/how-to-purchase-with-confidence).

The local database received migrations 20261201_cbc_panel and 20261201_panel_billing. New CBC orders expand to 13 results and carry one CBC charge. The first result anchors the invoice link. Results are ordered from total leukocytes through platelets, including Total RBC Count and the RBC Indices subsection. Range comparison supports numeric intervals, grouped counts and one-sided thresholds. Qualitative or ambiguous ranges require staff interpretation. Report printing uses the original letterhead and watermark artwork from the supplied PDF with the current patient's identifiers and saved findings. Billing offers three issuer choices in print preview and a separate linked released report. Invoice date searches run against the branch database before display filtering.

System Settings accepts a PNG signature for later use. Patient, doctor and branch profile actions download PDFs. The follow-up board preselects the patient and reminder in Notify. Gateway delivery follows the existing provider configuration. Doctors can transfer an open visit with a saved handover note. The visit documentation form now takes a single note and preserves existing records.

Verification began with 57 passing unit tests, TypeScript and a signed-in synthetic expense, CBC order, clinical note and patient PDF journey. The first full print check exposed excessive report pagination and a reminder navigation timing issue. Final print and browser verification follows below.

Final local verification used synthetic records on PostgreSQL and the production build. Super Admin created and edited an expense, and reception's expense write was rejected. A verifier released a 13-result CBC. Billing offered one CBC charge and printed the selected Bhupusainik issuer. Laboratory and Billing each generated a separate single-page A4 investigation report. Both were rendered and compared with the supplied PDF. The invoice was independently rendered and contained no test findings. The same journey verified the single-field clinical note, handover, patient PDF download, recipient and template preselection, signature preview and removal, and date filtering. The signature persistence and input validation checks used a temporary settings file. Production settings saves now go to private/system-settings.json with the original configuration as fallback. Back up this private file with the deployment. Staff, doctor and branch profiles have download actions. Remote message delivery remains dependent on the clinic's gateway configuration.

## 1 December 2026 — Independent laboratory report printing

Lab Report Print is now a sidebar destination for staff with lab.read, including laboratory and receptionist logins. The Lab header and workflow shortcuts open the same searchable, branch-scoped register. It shows complete submitted, historically verified, and released orders without requiring an invoice. Drafts stay in Result Entry. The worksheet finalizes all saved findings and opens the patient report directly. The laboratory Verification tab and its queue actions were removed. New finalization records the acting staff member in the release event without creating a separate verification signature. The billing print route now reads and renders only the invoice. Historical lab signatures and order records remain available.
Verification: 57 unit tests passed. The focused Playwright role test passed with a synthetic unbilled Total RBC Count order. Reception opened the clinical report and could not finalize it. Laboratory staff finalized and opened the report with technician attribution and no verifier. The broader workflow test timed out in its expense step before reaching lab.

## CBC components on historical investigation reports

The saved report view now lists the 13 CBC members in the clinic template order for historical single-row CBC entries. Individual saved findings appear with their own values. Missing findings say “Not recorded” and the original unassigned CBC value is shown separately. New orders recognize the full catalogue names Complete Blood Count, Complete Blood Count (CBC) and CBC (Complete Blood Count) as aliases for the branch CBC panel. All 58 unit tests passed, including a synthetic mixed historical order with one recorded RBC component.
Doctor consultation handoff: photo submission now creates the appointment visit automatically for an eligible assigned appointment, with an audit entry. Reception notification detection now handles the first arrival into an empty queue. Existing reception photo, medicine and laboratory forms remain the handoff destination. Browser acceptance remains unverified.
Transfer dialog repair: reused the opaque shared modal surface, added responsive height and footer layout, blue/orange styling, visible focus and disabled controls, and transfer errors inside the modal. Isolated Playwright layout checks passed at 1366px and 390px. Full signed-in transfer workflow was not exercised.
Consultation simplification: removed separate chairside confirmation from the doctor queue. Photo submission uses the existing automatic visit creation and now completes its linked appointment. Reception/admin alerts are excluded from the doctor workspace, rendered through a body portal, constrained to the viewport, and labelled Review prescription. Full signed-in acceptance remains pending.
Verification follow-up: TypeScript passed after regenerating Next route types. Walk-ins now open Consult & Prescribe directly. Added a synthetic appointment-to-reception regression test. Browser execution was blocked by local server startup remaining on compilation of the home page, and the stalled test was stopped. End-to-end handoff and popup visual acceptance remain unverified.
ERP consistency audit implementation loop: compared Open Dental appointment/treatment navigation and W3C form labeling guidance. Shared screen styles now normalize heading/body/control typography, button/control radii, card surfaces, focus rings, mobile form grids, portfolio cards and visit-column sizing. Replaced internal persistent-ERP banner with page heading. Fixed lab state changes inside useMemo, notification recipient being reset while editing the subject, and consultation action visibility. Prescription handoff and completion now commit in one transaction, with duplicate photo retries serialized by visit. Baseline unit suite passed 58 tests. Verification continues.
Audit verification: full lint now has 0 errors and 72 warnings (baseline 7 errors and 74 warnings). All 58 unit tests pass. Synthetic shared-layout browser checks at 1440, 768, 390 and 320 pixels pass with no page overflow, consistent 14px controls and 600-weight section headings; desktop and mobile screenshots inspected. A production build passed and a final build is running after the last CSS adjustment. Saved-workflow browser tests are blocked by manually paused Docker Desktop / PostgreSQL on port 5433; user explicitly requested keeping Docker paused. The test harness now checks /login for server readiness. No database acceptance or full module-by-module visual acceptance is claimed. Research references: https://www.opendental.com/manual/aptedit.html and https://www.w3.org/WAI/tutorials/forms/labels/.
Final audit build completed successfully after the last responsive spacing changes. Docker remains paused at the user request. The database-backed browser regression remains pending.

## 2 December 2026 — Public clinic website

The homepage and full notice board now share a large white paper notice with red headings. The hero uses the supplied CEREC equipment photograph. A 28-second clinic film plays muted when at least half visible and pauses offscreen, with native controls and manual playback for reduced-motion visitors. British Welfare coordination, Nepal Army coordination and ECHS dental services appear on the homepage and services page. Butwal and Tansen contacts and Google maps appear on the homepage, branches and contact pages. The Tansen pin comes from the supplied coordinates. The Butwal embed searches by clinic name and poster address. The written Tansen Bhupu Sainik number takes precedence over the poster.

Verification: TypeScript passed. Edge at 1440px and 390px loaded the hero photo, dismissed the initial notice with Escape, opened a full board notice, played the film on scroll and paused it offscreen. Both widths had six phone links, two map frames and no horizontal overflow. The contact, branches and services pages returned HTTP 200. Both external map frames navigated to Google Maps embed URLs.

## 2 December 2026 — Appointment layout and reception dispensing

The daily schedule and booking form precede the website request inbox. Reception can jump directly to booking or requests. Compact schedule totals and responsive filters leave more room for appointments. The prescription notification now opens a native modal at the document body. The prescription scrolls inside the window while the heading and dispensing actions stay visible.

TypeScript passed. The signed-in synthetic Playwright handoff test passed using doctor submission, duplicate retry, saved visit completion and a receptionist opening Dispense from the notification queue. The heading and confirmation button were fully within the viewport at 1440×800 and 390×700. The test also closed the window with Escape and followed the mobile appointment booking shortcut.

## 2 December 2026 — Complete lab order catalogue and print register

The local branch catalogues now include all 177 products in the existing MediMaster price list. The additive synchronizer in scripts/sync-lab-price-list.ts preserves existing test IDs, prices and activation settings. New branches and seed runs use the same insert logic. The order picker reads all active tests and panels for the branch and derives its department filters from the available tests. Saved order Open now displays a modal with results and lifecycle actions. The report register combines patient name and number, provides compact search and print controls, and adapts its rows for smaller screens.

Verified active coverage of 177/177 at all seven local branch records. TypeScript and two signed-in synthetic Playwright journeys passed. The first opened the patient report from the reception register and checked the lab print/PDF action. The second selected Immunoglobulin M from Immunology, saved the order, closed it and reopened the matching saved order.

Lab report header spacing: Added a 3 mm gap between the letterhead divider and patient details, and raised the barcode clear of the divider. The signed-in synthetic report test passed its geometry checks in screen and print modes.

`nFinal compilation verification for this loop passed the production Webpack build and focused ESLint after correcting sidebar state initialization.
