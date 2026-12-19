# Rider's Story customer and staff access

## Incident and correction

The public email OTP handler special-cased ADMIN_EMAIL. It asked for Google verification, could assign super_admin with BOOTSTRAP_OWNER, issued a staff session and returned staffSession. The customer modal then navigated to /admin/. This required a matching identity. It was not a universal localhost login. The old code also allowed both types of session to persist. The new code removes the branch, claim assignment and redirect. Existing Firebase claims have not been modified. Review any previously enrolled owners separately.

## Routes and permissions

- / and existing public SEO routes remain public. Customer sign-in closes the modal or resumes the selected booking. Only known dashboard view names resolve to account destinations. No callback URL is used.
- /dashboard/ and its bookings, saved-cars, profile and support subpages require a customer session. Profile includes preferences. Summary and confirmation remain in the booking dialog. Customers see their own data, rental status and saved cars. Unauthenticated visitors return to public sign-in.
- /admin/login/ is the only staff sign-in screen. Sign out of the customer account first. In Firebase mode sign in with a preauthorised Google account and verify the staff email code. In key mode only explicitly configured staff hashes are valid. No public role assignment exists.
- /admin/ and nested staff routes require a server-verified staff session before rendering the CRM. Customers return to /. Anonymous visitors go to staff login.
- POST /api/crm/ checks request origin. Public code and verify cannot request staff permissions. staffCode and staffVerify require fresh trusted Google credentials and an existing staff claim. Staff challenges have a different verification purpose. Invalid or missing staff sessions receive 401 for protected actions, signed-in customers and insufficient roles receive 403.
- The staff claim maps to agent. Agents may work with leads, bookings and permitted contact channels. Only admin and super_admin may use customer lists, events, inbox, audit, exports, fleet, settings, reports and SEO tools. Staff claims are managed separately from website login. No new admin credentials were created.

## Sessions and ownership

rs-member lasts seven days. rs-staff-v2 lasts eight hours and uses a separate token hash namespace. Login rotates the session and invalidates the other context. Old rs-staff cookies cannot authenticate. Cookies are HttpOnly, SameSite=Lax, Secure outside loopback development. Session records, account status and staff permissions are checked on the server. Logout invalidates the token. Sensitive responses disable caching. Tabs listen for identity changes and the CRM hides on page exit and refreshes on history restoration.

Customer operations use the session customer ID, database row policies and explicit ownership filters. Responses omit staff notes, password data, fingerprints and unrelated identifiers. No document, payment or invoice backend was added.

## Local testing

Run Start-local.cmd for http://localhost:3120/. Use localhost for Google. Restart after source changes because the launcher copies the project to an isolated working directory. Close old staff tabs before testing. The local app uses the existing private local database and configured authentication services.

For isolated tests run runtime/node.exe scripts/local-auth.mjs --portal-test in another terminal. This creates a fresh synthetic database on port 3100 with local delivery fixtures. Run these sequentially from the project folder with runtime on PATH.

    node scripts/local-otp-test.cjs
    node scripts/portal-check.mjs
    node crm-qa.mjs
    npm.cmd test
    node scripts/firebase-check.mjs
    node scripts/signup-conflict-check.mjs
    node node_modules/typescript/bin/tsc --noEmit
    node scripts/local-auth.mjs --build

Use the isolated working directory and its relative RIDER_DATA_DIR from .private/portal-dir for scripts/editor-test.mjs. The QA scripts replace synthetic staff fixtures only. Never point them at customer data.

## Verification checklist and results

- Passed synthetic customer OTP, public login with an admin destination ignored, profile, refresh, logout, admin redirects and API denials. A former staff cookie was rejected after switching to customer login.
- Passed synthetic CRM booking, second-customer isolation, agent export denial, staff login, updates, CSV and SEO editor checks. Public layout and WhatsApp checks ran on loopback.
- Passed mocked SMTP and Firebase tests for expiry, resend, replay, identical customer and staff email, purpose separation and revoked role denial.
- Passed local Google chooser launch, booking auth layouts at 390, 768 and 1440 pixels, duplicate signup simulations, type checking and production build. No standalone lint script is configured.
- Still to verify manually with an authorised test identity are actual Gmail receipt and complete Google plus OTP staff login. No real staff claims were changed. No GitHub, Render or production database updates.

## Local files changed

- app/access.tsx, app/client.tsx, app/dashboard-view.tsx, app/model.ts
- app/admin/page.tsx, app/admin/login/page.tsx, app/admin/[...path]/page.tsx, app/staff-auth.tsx, app/crm.tsx
- app/api/crm/route.ts, app/server/db.ts, app/server/firebase.ts, app/server/identity.ts, app/server/staff.ts, app/server/rentals.ts, middleware.ts
- Start-local.cmd, scripts/local-auth.mjs, .env.example, FIREBASE_AUTH_SETUP.md, CUSTOMER_ADMIN_ACCESS_CONTROL.md
- crm-qa.mjs, verify.mjs, scripts/firebase-check.mjs, scripts/local-otp-test.cjs, scripts/portal-check.mjs
