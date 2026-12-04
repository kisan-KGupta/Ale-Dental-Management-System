# Pilot security review

For the 2 December 2026 findings, dependency scan, test results and release blockers, read the [frontend and backend security audit](security-audit-2026-12-02.md). The figures below describe the earlier pilot review.

This is a development review, not production approval. Only synthetic records may be used until the clinic approves its operating rules, backup/restore plan, hosting, and privacy controls.

## Dependency audit

- The initial `npm audit` reported 8 high-severity package entries; `npm audit --omit=dev` reported 3. Next.js was patched from 16.3.6 to 16.3.8. Its remote-image SSRF condition was not reachable with the current configuration, which has no `images.remotePatterns`.
- The compatible lockfile update also moved transitive `sharp` to 0.35.5 and `source-map-js` to 1.2.2. The follow-up full audit reports 5 high-severity entries, all in one development-only ESLint dependency chain; the production-only audit must remain clear before release.
- The remaining `braces → micromatch → fast-glob → @next/eslint-plugin-next → eslint-config-next` chain is development tooling. npm's proposed fix downgrades `eslint-config-next` to an incompatible major version; do not apply it automatically. Review a compatible upstream patch when available.

## Current controls and deployment requirements

- Better Auth disables public staff signup. Staff accounts are provisioned by an authorized administrator. Password setup tokens are 32 random bytes, stored as SHA-256 hashes, expire after 30 minutes, are single-use, and are consumed transactionally. There is no self-service recovery flow; administrator-assisted recovery requires a verified clinic process.
- Sessions are database-backed with an eight-hour expiry and 30-minute refresh interval. Protected requests re-read account, role, permissions, branch assignment, and active state from PostgreSQL. Staff deactivation revokes stored sessions. Production cookies are secure and HttpOnly under Better Auth's defaults; `BETTER_AUTH_URL` must be an approved HTTPS origin in production.
- Better Auth applies a per-IP sign-in limit in production. Its default memory storage is per process, so the production reverse proxy must also enforce a shared login limit, restrict `/api/staff/set-password` attempts, and allow trusted client-IP headers only from that proxy. Do not expose the app server directly to the internet.
- The site sends `no-referrer` to reduce setup-token leakage from URL navigation, plus `nosniff`, frame denial, and a restrictive browser permissions policy. Serve only over HTTPS and configure HSTS at the HTTPS reverse proxy after the domain is verified. Review a nonce-based CSP during deployment; a broad static CSP could break Next.js scripts.
- API errors return generic responses for unexpected failures. Audit list responses expose action, actor, branch, subject type/ID and time to authorized staff managers, without raw payloads. Restrict production log access; do not log passwords, setup links, session cookies, patient details, or full request bodies.
- Clinical documents are metadata only. The API rejects client-supplied file URLs/storage keys and applies clinical permission and branch checks. Private object storage, upload scanning, access expiry, and retention policy remain pending; do not accept real uploads yet.

## Before pilot

Verify a restore from encrypted backups, set secret rotation and access procedures, approve staff recovery and clinical/finance policies, configure HTTPS/proxy rate limits and log retention, and rerun dependency audit and access tests in the intended hosting environment.
