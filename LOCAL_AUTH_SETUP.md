> Superseded for Gmail. Use [GMAIL_OTP_SETUP.md](GMAIL_OTP_SETUP.md). The launcher no longer routes to the local inbox. The instructions below describe the earlier test setup only.

﻿# Rider’s Story local authentication

Run the following PowerShell commands from the project root. Use the bundled Node runtime, installed dependencies and Chrome. Use test data only. No external services, provider keys or external database are needed.

## Start the inbox in terminal 1

```powershell
.\runtime\node.exe scripts/local-inbox.mjs
```

Open http://127.0.0.1:8025/ and refresh to see new messages. This loopback-only test service receives JSON over HTTP at /deliver, not SMTP. It holds the last 50 text messages in memory. Stopping it clears the inbox. Anyone with access to this computer can read local test messages. Never expose the port or use real customer information.

## Start the app, API and database in terminal 2

```powershell
.\runtime\node.exe scripts/local-auth.mjs
```

Open http://127.0.0.1:3120/ and use Login or Sign Up. On mobile open Menu. Use an invented address ending in @example.test, an unused test number and a unique password of at least 12 characters. Check the local inbox for the code. Signing up with Email OTP skips the password fields. Forgot Password uses a separate recovery code and terminates existing customer sessions on success.

Next serves both the frontend and POST /api/crm/. Embedded PGlite starts on demand and applies the additive schema in db/003_local_auth.sql. The launcher stages a copy under .private/auth-web, excluding external credentials, and sets RIDER_MODE=local, LOCAL_AUTH_INBOX=1, a private generated RIDER_SECRET and RIDER_DATA_DIR pointing to .private/local-email-db. Restart the launcher after source edits. Keep this data directory and the private key out of version control. Do not share the directory across running servers. No changes to .env.local are required.

Passwords use salted scrypt verifiers in a restricted table. Email verification does not verify ownership of the phone. Email accounts can save a draft and review a trip. Final submission still requires a verified mobile number. Local inbox mode disables SMS and Google. Do not use this launcher for public hosting.

## Run tests in terminal 3

```powershell
.\runtime\node.exe scripts/local-auth-test.mjs
.\runtime\node.exe scripts/local-mobile-test.mjs
.\runtime\node.exe scripts/local-otp-test.cjs
.\runtime\node.exe node_modules/typescript/bin/tsc --noEmit
.\runtime\node.exe scripts/local-auth.mjs --build
```

The browser tests create new synthetic accounts and drafts. The CRM check creates a one-use test staff configuration only if none exists in the isolated directory, then removes that file. The expiry test moves timestamps in a disposable in-memory database. The local production build uses .private/auth-build and does not publish anything. There is no standalone lint script.

## Changes

The previous early return in app/access.tsx replaced both forms whenever all three provider flags were off. Email OTP already used Resend but accepted only customers with verified phone and email and did not handle signup or recovery. The local inbox exercises the existing challenge and session logic without sending external mail.

- Popup and navigation — app/access.tsx, app/client.tsx, app/store.tsx, app/crm.css, app/dashboard-view.tsx
- API and storage — app/api/crm/route.ts, app/server/db.ts, app/server/identity.ts, app/server/delivery.ts, app/server/password.ts, app/server/rentals.ts, db/003_local_auth.sql
- Local setup and tests — .env.example, LOCAL_AUTH_SETUP.md, scripts/local-auth.mjs, scripts/local-inbox.mjs, scripts/local-auth-test.mjs, scripts/local-mobile-test.mjs, scripts/local-otp-test.cjs, crm-qa.mjs

