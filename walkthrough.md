# Security Summary

**Reviewed Files**: 14
**Issues Resolved**: 11

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Mandatory HTTPS & Transport Headers | `server.ts`, `server/config.ts` | 189 | Production traffic arriving over plain HTTP behind a reverse proxy was not blocked or redirected, and HSTS / `upgrade-insecure-requests` directives were absent. | High | Fixed | Added production HTTPS enforcement middleware returning HTTP 403 for plain HTTP `/api/*` requests and HTTP 301 HTTPS redirects for GET/HEAD page requests, plus Helmet HSTS (`maxAge: 31536000`) and CSP `upgrade-insecure-requests`. |
| Unverified Image Payloads & Media Links | `server/config.ts`, `src/components/account/AccountDashboard.tsx`, `src/utils/homeSlider.ts`, `server/storeData.ts` | 123 | Base64 `data:` image uploads only checked the prefix string without decoding binary magic bytes or byte length ceilings, and slide/brand/product media URLs needed strict protocol and scheme filtering. | High | Fixed | Implemented decoded binary inspection (JPEG/PNG/WebP magic bytes, SVG/HTML/script tag rejection, 350 KB avatar / 900 KB banner caps) on the server, strict MIME + 5 MB client checks, and URL scheme filtering rejecting `javascript:`, `vbscript:`, `file:`, and protocol-relative `//` links. |
| Client-Side Payment Amount Tampering & Guest Fallback | `server.ts`, `src/lib/authApi.ts` | 3831 | Order payment allowed guest phone-only fallback, did not enforce a signed single-use payment initiation token, and did not verify callbacks against an external payment gateway. | High | Fixed | Added HMAC-signed single-use `paymentToken` bound to `orderCode` + server `totalAmount` + consumed nonce tracking, rejected mismatched client `amount` values with HTTP 400 + audit log, removed phone-only payment authorization fallback, and integrated server-to-server PSP verification (`PAYMENT_GATEWAY_VERIFY_URL` / `ZARINPAL_MERCHANT_ID`). |
| Multi-IP Brute-Force Login & OTP Abuse | `server.ts`, `server/authStore.ts` | 1357 | Password login lacked per-account lockout across rotating IP addresses, and OTP issuance lacked a per-account hourly send cap alongside cooldown enforcement. | High | Fixed | Added 15-minute account lockout after 12 failed password attempts across IPs (`security.login_locked` audit logging) and capped OTP issuance at 6 challenges per hour per email. |
| Session Renewal & Blocked Account Revocation | `server.ts`, `server/authStore.ts`, `src/lib/authApi.ts` | 701 | Active sessions could not rotate tokens prior to expiry, blocked/deactivated accounts could still retain valid session IDs until natural expiry, and `reset-password` left older sessions active. | Medium | Fixed | Added `POST /api/auth/refresh` and sliding 12-hour session rotation, enforced `isBlocked` and `isActive` checks during `verifySessionToken` and logins, and revoked active sessions on password reset / password change / admin block. |
| Admin Router Defense & User Secret Scrubbing | `server/express-admin-phase-routes.ts`, `server/adminRoutes.ts` | 120 | Secondary admin router relied solely on mount-level middleware and several admin user/CRUD handlers lacked field scrubbing or audit log entries. | Medium | Fixed | Added router-level `requireAdminDefense` middleware, stripped `passwordHash` and `activeSessionIds` from admin user payloads, prevented admin self-demotion/self-block, and logged missing CRUD/payment/security events to `admin_audit_logs`. |
| Dynamic PostgREST Filter Construction | `server/authStore.ts` | 2617 | `deleteCategory` and `deleteBrand` interpolated values into `.or(...)` filter expressions instead of using separate parameterized queries. | Medium | Fixed | Replaced `.or(...)` string interpolation with parameterized `.eq()` / `.ilike()` Supabase queries. |
| Database RLS & Direct Anon Access | `supabase/migrations/20261205_security_rls_hardening.sql` | 1 | Some newly added operational and customer tables needed guaranteed `ROW LEVEL SECURITY` activation and explicit revocation of `public`/`anon` table privileges. | High | Needs Follow-Up | Added idempotent SQL migration enabling RLS across all `public` tables, revoking `anon`/`public` access to PII/auth/order/payment tables, and scoping public reads to published catalog/CMS records; apply migration `20261205_security_rls_hardening.sql` to live Supabase. |
| Cross-Site State-Changing Cookie Requests | `server.ts` | 368 | Cookie-authenticated API writes without an `Origin` header did not explicitly reject `Sec-Fetch-Site: cross-site` requests. | Medium | Fixed | Blocked state-changing API requests carrying a session cookie when `Sec-Fetch-Site: cross-site` is present without an allowlisted origin, and verified `X-Requested-With: XMLHttpRequest` across frontend write/lookup requests. |
| Internal Server & Database Error Exposure | `server.ts` | 72 | Health diagnostics and unhandled route error responses in production could surface internal storage details, sender address, or raw database error text. | Medium | Fixed | Masked `storage.detail` and `resend.fromAddress` from `/api/health` in production and scrubbed SQL/connection strings from production error responses. |
| Database Backup & Recovery Tooling | `scripts/backup-db.ts`, `server/adminRoutes.ts`, `.github/workflows/db-backup.yml` | 1 | Automated signed snapshot export/restore tooling and a scheduled backup pipeline were missing from the repository. | Medium | Needs Follow-Up | Added HMAC-signed `backup:db` CLI export/restore, admin backup endpoints (`GET /api/admin/backup/export`, `POST /api/admin/backup/restore`), and daily GitHub Actions backup workflow; configure repository secrets and Supabase PITR backups in deployment. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Service Role Isolation | `server/config.ts`, `src/` | Private keys (`SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `AUTH_SESSION_SECRET`, `ZARINPAL_MERCHANT_ID`) are read exclusively in server modules (`process.env`) and never bundled into `src/`. |
| Server-Side Password Hashing | `server/authStore.ts` | Passwords are hashed on the server using unique random 16-byte salts with `crypto.scryptSync` and verified via `crypto.timingSafeEqual`. |
| Server-Side Pricing & Inventory Calculation | `server.ts` | Order totals, variant pricing, shipping rates, and coupon discounts are recomputed strictly from authoritative server records during `POST /api/orders`, overriding client-submitted prices. |
| Dependency Vulnerability Scan | `bun.lock` | `bun audit` checked 282 packages with zero known vulnerabilities found. |
| Privacy Policy & User Rights | `src/pages/TermsPage.tsx`, `src/components/Footer.tsx` | Dedicated `/privacy` route and footer link detail collected data, legal purpose, encryption/RLS safeguards, non-sale commitment, and user self-service account deletion/opt-out rights. |

## PoC Verification

### Plain HTTP Downgrade & Forged Cross-Site Request
#### Summary
| Field | Value |
|---|---|
| Issue Type | Insecure Transport & Cross-Site Request Forgery |
| Impact | High |
| Affected File | `server.ts:189`, `server.ts:368` |
| Test Scenario | `GET /api/products` with `X-Forwarded-Proto: http` and `POST /api/auth/logout` with `Cookie: amir_session=...` and `Sec-Fetch-Site: cross-site` |

#### How It Was Fixed
Added proxy-aware production HTTPS enforcement plus Fetch Metadata (`Sec-Fetch-Site`) and `Origin`/`Referer` validation for cookie-authenticated mutations.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Plain HTTP API request enters middleware at `server.ts:191` with `x-forwarded-proto: http` | Enters transport check |
| 2 | `isHttpsRequest(req)` evaluates false and host is non-loopback (`server.ts:208-218`) | Rejected with HTTP 403 |
| 3 | Cross-site cookie POST reaches CSRF check at `server.ts:368-377` with `sec-fetch-site: cross-site` | Rejected with HTTP 403 |

#### Conclusion
**Fix Verified** - Verified in `server/securityAudit.test.ts` that plain HTTP API calls and cross-site cookie mutations are rejected with HTTP 403 while GET pages redirect via HTTP 301 to HTTPS.

### Spoofed Image Upload & SVG Script Payload
#### Summary
| Field | Value |
|---|---|
| Issue Type | Malicious File Upload / Stored Script Injection |
| Impact | High |
| Affected File | `server/config.ts:123` |
| Test Scenario | `PATCH /api/auth/profile` with `avatarUrl: "data:image/jpeg;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+"` |

#### How It Was Fixed
`validateRasterImageDataUri` decodes the Base64 body, inspects binary headers for JPEG/PNG/WebP magic bytes, scans for `<svg`, `<script`, and `onerror=`, and enforces decoded size limits.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `PATCH /api/auth/profile` receives `avatarUrl` and invokes `validateAvatarUrlServer` (`server/config.ts:189`) | Calls raster validator |
| 2 | Base64 decodes to `<svg onload=alert(1)>` (`0x3c 0x73 0x76 ...`), failing `matchesRasterMagicBytes(decoded, 'jpeg')` (`server/config.ts:160`) | Rejected (`ok: false`) |
| 3 | Route returns HTTP 400 before persisting profile changes | **Handled Safely** |

#### Conclusion
**Fix Verified** - Verified by unit tests and HTTP profile tests in `server/securityAudit.test.ts` and `server/authFlow.test.ts`.

### Client-Side Order Price & Payment Amount Tampering
#### Summary
| Field | Value |
|---|---|
| Issue Type | Client-Side Price & Payment Amount Manipulation |
| Impact | High |
| Affected File | `server.ts:3880`, `server.ts:3911` |
| Test Scenario | `POST /api/orders` submitting `totalAmount: 1` followed by `POST /api/orders/:code/payment` submitting `amount: 1000` |

#### How It Was Fixed
Order totals are calculated solely from server product/variant/coupon/shipping records, and payment confirmation validates a single-use HMAC `paymentToken` plus compares any client-supplied amount against `order.totalAmount` before calling the payment gateway verification endpoint.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `POST /api/orders` ignores tampered `unitPrice: 1` / `totalAmount: 1` and stores authoritative server total | Server total preserved |
| 2 | `POST /api/orders/:code/payment` checks supplied `amount: 1000` against `order.totalAmount` at `server.ts:3880` | Mismatch detected |
| 3 | Logs `security.payment_tamper_attempt` and returns HTTP 400 (`server.ts:3894`) | **Handled Safely** |

#### Conclusion
**Fix Verified** - Verified end-to-end in `server/securityAudit.test.ts` including server-to-server gateway payload verification (`amount` and `amountRial`).
