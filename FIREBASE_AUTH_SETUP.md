# Rider’s Story local authentication

Use http://localhost:3120/ for the authorized development origin. The server binds to loopback. The existing PGlite database holds customer and booking records. Postgres uses the same schema. Firestore is unused. Firebase project riderstory, number 209208812527, remains on Spark. There is no hosting or billing change.

## Sender authorization

Google Cloud shows an external audience in production. Google still flags the app as unverified. Review that warning yourself. Only the sender account should authorize the separate Rider’s Story Gmail Sender OAuth client. Its only scope is https://www.googleapis.com/auth/gmail.send. It has no inbox read permission. Ordinary customer sign-in uses the Firebase OAuth client instead.

Run the following command from the project root when a new consent session is needed.

```powershell
.\runtime\node.exe scripts/authorize-mail.mjs
```

Open http://127.0.0.1:3123/ in the sender’s browser within 15 minutes. The callback is http://127.0.0.1:3123/oauth/callback. Only proceed if you recognize the project and accept Google’s warning. Confirm send-only access. The helper checks state, PKCE and scope, then saves the refresh token to the ignored root .env.local. The Gmail API requests a fresh access token for each send. No App Password is needed. If consent expires or is revoked, reauthorize. Stop and restart the app after changes.

```powershell
.\runtime\node.exe scripts/gmail-api-check.mjs
.\runtime\node.exe scripts/firebase-admin-check.mjs
.\runtime\node.exe scripts/local-auth.mjs
```

Use Login → Continue with Email OTP with the designated owner email. Type the newest code directly in the modal and confirm the matching Google identity. An owner session requires both OTP and fresh Firebase Google verification. Local BOOTSTRAP_OWNER=1 allows the verified owner to enroll only once using a database audit marker. Disable it after enrollment. The server checks the role claim on staff requests. Subsequent staff logins can start at /admin/. Only staff with existing trusted claims can use that entry point.

## Local checks

```powershell
.\runtime\node.exe scripts/firebase-check.mjs
.\runtime\node.exe node_modules/typescript/bin/tsc --noEmit
.\runtime\node.exe scripts/local-auth.mjs --build
```

The browser check covers layout and unauthorized access. It does not prove receipt. Check Gmail manually, verify sign-in, refresh, sign out, then confirm protected pages are inaccessible. Use separate designated test accounts before testing new customer signup. Never send customer OTPs to the admin. Verify phone ownership separately before rental submission.

## Deployment prerequisites

Keep .private, .env.local, client credentials and service-account keys outside Git and all build archives. Use managed Firebase Admin credentials and signing permission where available, or mount the approved key as a secret and set GOOGLE_APPLICATION_CREDENTIALS to that file. Supply actual server secrets via private runtime configuration. Set FIREBASE_MANAGED=1 only with working managed credentials. Use the registered Firebase web configuration at build time. Only localhost and ridersstory.com plus the two Firebase default domains have been confirmed. Verify the intended domain before release. Review Google app verification, Gmail limits and Firebase quotas before public traffic. Existing production deployment files were not updated. Local-only registration and recovery guards must be reviewed before production.

## Relevant files

- Firebase setup and roles use app/server/firebase.ts, app/server/db.ts, scripts/firebase-admin-check.mjs and scripts/firebase-role.mjs.
- OTP and owner access use app/server/identity.ts and app/access.tsx.
- The sender uses scripts/authorize-mail.mjs, scripts/gmail-api-check.mjs and app/server/google-mail.mjs.
- scripts/local-auth.mjs loads the ignored local configuration. .env.example lists public settings and placeholders.

