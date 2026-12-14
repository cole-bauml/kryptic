# Kryptic security report

## Scope and status

This report describes the code in this repository. It is a design and implementation review, not a penetration test, independent cryptographic audit, or certification. The application has not been deployed or tested against a production MongoDB, Resend, OpenAI, or passkey relying-party domain. Do not use it for real credentials until dependencies are installed, the deployment is configured, and the security work in **Before production** is completed.

## Data flow and storage

| Data | Browser | Kryptic API / MongoDB | External provider |
| --- | --- | --- | --- |
| Website/app, URL, username, password, 2FA flag, changed date, notes | Readable after vault unlock; encrypted before sync | A single AES-GCM ciphertext envelope, salt, IV, KDF parameters, revision and update timestamp | None during normal vault use |
| Account email | Used for sign-in | Stored as account identifier | Sent to Resend for email codes |
| Email verification code | Entered by the user | HMAC-SHA-256 digest, expiry, attempt count and send time; raw code is not stored | Sent to Resend for delivery |
| TOTP secret | Shown during enrollment and used by the authenticator app | AES-256-GCM ciphertext under the separately configured `TOTP_ENCRYPTION_KEY` | None |
| Passkey private credential | Held by the authenticator / platform | Never received. Public credential, counter and transports are stored | Device authenticator performs user verification |
| Import file and password rows | Parsed and reviewed in browser memory | Not uploaded or written by this application | Not sent to OpenAI |
| Import column headings | Submitted only when AI mapping is configured | Forwarded in memory to OpenAI; not written to application database by these routes | OpenAI Responses API, with `store: false` |

The upload control accepts CSV, TSV, TXT, XLSX, XLS, and ODS. Parsing occurs locally in the browser. The selected rows and any notes remain in JavaScript memory until the user saves them or closes the page. The review page starts with detected rows checked, lets users inspect/edit mappings and entries, and saves only after confirmation. Closing the page discards unsaved entries. JavaScript memory is managed by the browser; the app cannot guarantee the exact time memory is overwritten or collected.

AI mapping is optional, starts only after the user checks the consent option, and is restricted to column headings. It never receives password, username, note, URL, or row values. Do not put secrets in column headings. The route sends `store: false`, does not log prompts, applies a small request limit, and accepts only exact heading names returned in a strict JSON schema. OpenAI's current API policy says abuse-monitoring logs may retain API inputs and outputs for up to 30 days by default, subject to stated exceptions. `store: false` does not mean zero retention. See [OpenAI API data controls](https://developers.openai.com/api/docs/guides/your-data). The UI discloses this before file selection. If that disclosure is unacceptable, leave the option unchecked or omit `OPENAI_API_KEY`; local header matching remains available.

## Vault encryption

- The browser uses Web Crypto to derive a 256-bit AES key from a separate vault passphrase with PBKDF2-HMAC-SHA-256, 600,000 iterations, and a random 128-bit salt. This meets OWASP's current PBKDF2 recommendation; their guidance prefers Argon2id where suitable. See [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).
- Each vault save uses a fresh random 96-bit AES-GCM IV, a fixed versioned additional-authenticated-data string, and authenticated encryption. Ciphertext tampering or a wrong passphrase causes decryption to fail.
- The passphrase is never sent to the API and is not persisted in browser storage. The derived key is non-extractable. The passphrase is held in the page's JavaScript memory while unlocked and cleared on sign-out, vault lock, page unload, or after five minutes without pointer, keyboard, or touch activity.
- MongoDB stores the opaque encrypted envelope as one document property. The API cannot search or recover passwords, notes, URLs, usernames, or entry dates. Search runs locally after unlock.
- A forgotten vault passphrase means the ciphertext cannot be recovered. There is no password reset or server-side recovery key. Users should keep their passphrase safe.
- An attacker who steals the database can attempt offline passphrase guesses against the ciphertext. A long, unique passphrase is essential. PBKDF2 is intentionally costly but is not a guarantee against weak passphrases or future hardware.

## Authentication and sessions

- Account sign-in uses an 8-digit code sent through Resend. Codes expire after 10 minutes, have a per-account attempt cap, are HMAC-hashed in MongoDB, and have a short resend cooldown. API routes are rate-limited. The account login code is separate from the vault passphrase.
- Optional TOTP authentication can be enrolled with an authenticator app. The secret is encrypted at rest using AES-256-GCM and a dedicated environment key. Email code plus TOTP is required for accounts that have TOTP enabled.
- Passkey registration and sign-in use WebAuthn challenge verification, a fixed expected origin and RP ID, and required user verification. A device may prompt for fingerprint, face, PIN, or another platform-approved verification. The website never reads biometric data. Availability depends on the browser, device, HTTPS/localhost secure context, and RP configuration. Passkeys authenticate the account; the vault passphrase is still needed to decrypt the vault.
- JWTs are HS256-signed with issuer/audience checks and a 15-minute expiry. The token is in an `HttpOnly`, `SameSite=Strict`, `Secure` cookie in production. It is not in localStorage. The API checks the exact configured `Origin` on state-changing requests and uses credentialed CORS for only the configured client origin.
- Logout clears the browser cookie; it does not revoke an already copied JWT. That token remains usable until its 15-minute expiry. There is no refresh-token or server-side revocation list.

## API and application controls

- Helmet sets security headers and a deny-by-default CSP on API responses; `X-Powered-By` is disabled. The production static host must separately serve the client with HTTPS, CSP, HSTS, and appropriate cache headers.
- Request bodies are JSON-only and size-limited. Zod schemas reject unexpected vault fields and bound sizes, identifiers, email, and code formats. Mongo schemas are strict.
- Error responses avoid returning stack traces. JWT, OpenAI, Resend, and TOTP keys are environment secrets, never frontend variables. Startup rejects missing or short server secrets.
- Vault writes use optimistic revisions (`If-Match`) so simultaneous sessions do not silently overwrite each other.
- The spreadsheet dependency is pinned to the vendor's patched SheetJS 0.20.3 tarball, not the vulnerable npm-registry 0.18.5 release. The official install guide is [SheetJS Node.js installation](https://docs.sheetjs.com/docs/getting-started/installation/nodejs/).

## Important limitations and residual risks

- This is not a formally audited password manager. A cross-site scripting defect or compromised dependency in the web origin could access an unlocked vault. Review dependencies, use a strict CSP on the client host, avoid third-party scripts, and keep the unlocked window short.
- The frontend relies on a Google Fonts stylesheet and the landing page uses remote Unsplash images. A privacy-focused production release should self-host these assets or remove those remote calls and align CSP accordingly.
- The `xlsx` package is fetched from SheetJS's CDN tarball. Pin and verify the package integrity in a lockfile or vendor it in a trusted artifact registry before production. Browser-side file parsing still consumes user-device CPU and memory; the code caps file size at 10 MB and parsed rows at 500, but parsers can still have resource-exhaustion bugs.
- Email is a weaker recovery/sign-in factor than passkeys. Email account compromise can allow account access, though it does not decrypt a vault without its passphrase.
- Email-code throttling uses the default in-memory express-rate-limit store. Multi-instance production needs a shared store and edge-level abuse protection. Per-account cooldown/attempt handling also needs concurrency review.
- MongoDB's connection string, TLS, authorization, backups, access control, disk encryption, network allowlist, and retention are operator responsibilities. MongoDB backups contain vault ciphertext and the separately encrypted TOTP secret.
- There are no recovery codes for TOTP, and no user interface to rotate/remove passkeys or disable TOTP yet. Keep a second authenticator/passkey available before enabling factors; implement recovery flows before public release.
- No fingerprint sensor is directly accessed; WebAuthn asks the operating system/browser to verify the user. The operating system can choose PIN or another supported method.
- `OPENAI_API_KEY` is optional. If configured, OpenAI receives column headings. OpenAI's own data handling and retention terms apply, even with `store: false`.
- The API currently lacks audit events, security-alert emails, account deletion, export/restore workflow, breach monitoring, and formal incident response controls.
- TOTP setup secret is displayed once in the browser; store it privately during setup. It is not recoverable from the UI afterward.

## Before production

1. Run dependency installation with lockfiles, review advisories and licenses, and pin all direct and transitive versions. Generate and commit package lockfiles for `web/` and `server/`; verify the SheetJS tarball integrity from its official source. The current OpenAI Node SDK requires Node.js 22 or newer.
2. Add automated unit, integration, abuse, and browser security tests. Specifically test auth-code expiry/replay, TOTP, passkey challenge replay and counter checks, origin/CSRF defenses, ciphertext tampering, wrong passphrases, concurrent vault revisions, malicious spreadsheet fixtures, file size/row limits, and OpenAI prompt-injection headings.
3. Configure HTTPS, a strict static-site CSP, HSTS, same-origin reverse proxying, secure cookie flags, MongoDB TLS/auth/network allowlisting, managed secrets, and shared rate limiting.
4. Add robust MFA recovery, passkey management, account deletion, vault export/restore, audit logging that never includes secrets, and operational monitoring.
5. Commission independent cryptographic and application security reviews before users store real credentials.
