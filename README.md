# Rider’s Story | Rental and CRM staging

This Next.js 15 application runs separately from the live client website. Public pages use the existing Gujarat locations, catalogue, SEO paths and client links. Staff confirm availability and amounts manually. No payment, licence upload, automatic reservation, live stock or invented rate bands. Blog, terms and privacy links may open the original domain. Get business approval for content, image rights, policies, communications and retention before launch.

## Run locally

Use only synthetic customer details. The development OTP is displayed on the verification screen. Anyone with local access can sign in as any test phone. Keep the server bound to loopback. Never point this mode at real customer data. No live notification providers run locally. Selecting an external WhatsApp link can still open a real chat.

On this PC use Start-local.cmd (port 3000) after stopping other project servers. For a fresh checkout use Node 22 and run the following in PowerShell in the project directory. The first line chooses the portable runtime if installed.

    $env:Path="$pwd\runtime;$env:Path"
    npm.cmd ci
    npm.cmd run setup:local
    npm.cmd run build
    npm.cmd start -- -H 127.0.0.1 -p 3100

Open http://127.0.0.1:3100/ and use Login / Sign Up or select a car. The customer area is /dashboard/ and staff sign in at /admin/. Use Create-staff.cmd once or run the following in a separate project terminal.

    $env:Path="$pwd\runtime;$env:Path"
    npm.cmd run staff -- operator admin
    npm.cmd run staff -- desk agent

Store each key privately when displayed. Repeating a name rotates the key. To revoke active sessions remove that staff entry and invalidate its database sessions before reusing the name. Staff keys are hashed in .private/staff.json. Agents can manage bookings, notes and enquiries. Only administrators can export, change offers, pause models, clear expired data and retry failed deliveries. Restrict staff machines and exports. Use individual identities and a staff access gateway with MFA in production.

Local PostgreSQL runs embedded through PGlite. Use only one server per data directory. The schema loads from db/001_crm.sql on startup. The default database is .private/rental. Keep .private, .env.local, backups, test screenshots and logs private. Stop the server before switching build modes or backing up. Do not serve the repository as static files.

## Workflow

A guest can save cars, request a quote, contact a branch or enquire about hosting without signing up. The homepage offers an optional enquiry after 40% scroll, at most once per session with a seven-day dismissal interval. Anonymous progress contains car and trip only. A verified account can resume a selection or a saved summary under My Bookings. Only submission creates a pending request. Staff update it in Booking Requests. The Inbox records submitted leads. Manual contact links use the customer's selected channels. A click never counts as a submitted lead or delivered message.

Privacy choices in the footer control first-party analytics. Events require opt-in. Campaign parameters must use campaign codes only. Do not put personal data in URLs. When consent is given the public site also pushes event names to an existing dataLayer if present. No live advertising tags are bundled. Validate the client's approved GTM, Ads and GA4 mappings on staging before switching traffic. Profile preferences control future promotional consent. Correction and deletion requests require staff review, identity checks and completion across approved processors. No automated marketing or abandoned draft messages run.

## Deployment checklist for an approved staging host

1. Reconcile with the existing WordPress customer and booking systems before importing anything. Do not merge leads on unverified contact fields. Review sitemap and legacy URLs, image rights, original analytics mappings and routing for live blog posts and policy pages. Keep the live site and DNS unchanged until approval.
2. Provision dedicated private PostgreSQL with TLS, encrypted storage, snapshots and point-in-time recovery. Supply DATABASE_URL to the migration process. Run npm run migrate with a dedicated owner able to create the private schema and non-login rs_member role. The server uses the schema owner for operations and switches to the restricted role inside customer transactions. Never expose rental through public database APIs. Rehearse recovery and validate access isolation with separate accounts.
3. Use .env.example as a variable list. Set RIDER_MODE=production, RIDER_SECRET to a unique high-entropy secret, SITE_ORIGIN to the exact HTTPS origin without a trailing slash, and STAFF_CONFIG to a private JSON array of objects containing name, role and SHA-256 hex hash of a random access key. Use fresh staff keys and secrets in a server secret store. Never copy the local test database or keys. Disable public access to internal ports. The trusted proxy must preserve Host and overwrite x-real-ip with the actual client IP. Enforce HTTPS, request size limits, abuse protection and no caching for private routes.
4. Configure SMS_WEBHOOK as a private HTTPS adapter with Bearer INTEGRATION_TOKEN. It accepts JSON fields mobile (international), code and expiresIn (seconds). Return 2xx only on provider acceptance. Never log codes or request bodies. Use approved sender templates and test delivery. Set GOOGLE_CLIENT_ID for a Google Identity Services web client with exact approved origins. The server verifies the ID token and requires mobile verification for new accounts.
5. For email provide RESEND_API_KEY, verified FROM_EMAIL and ADMIN_EMAIL. For optional CRM_WEBHOOK, SHEETS_WEBHOOK, ZOHO_WEBHOOK and WORDPRESS_WEBHOOK use authenticated HTTPS adapters to private destinations. Payload includes reference, source, city, car, trip, lead, name, mobile, email and channels. WHATSAPP_WEBHOOK receives reference, mobile and template for opted-in service acknowledgements. Accept Bearer INTEGRATION_TOKEN and deduplicate using Idempotency-Key. Each adapter must enforce permissions and opt-outs. No public spreadsheet links. The outbox distinguishes provider acceptance from delivery. Check the Inbox for failures and retry after fixing the provider. Add monitoring and a scheduled drain for sustained volume before launch.
6. Run npm ci, npm run build and npm start behind the gateway. Include db and server dependencies. Test approved sandbox numbers, email, Google, provider failures, staff permissions, backup restore and all mobile journeys. The Settings cleanup action is manual. It removes expired anonymous events, discarded and incomplete drafts, closed non-booking leads and expired session artifacts. Review retention separately for customers, bookings, logs, exports and backups. For rollback restore the previous application release and the corresponding tested database snapshot.

## Local encrypted recovery

Stop the local server. Supply BACKUP_KEY through the environment from a password manager (at least 24 characters). Run npm run backup. Save the encrypted file and key separately. To restore, set RIDER_DATA_DIR to a new private directory and run node scripts/restore.mjs backups/<filename>.enc with the same key. Restoration clears sessions and OTP challenges. Provision staff separately. Verify records before switching directories. Production uses managed database backups instead.

See TESTING.md for local acceptance tests and provider limitations.

## Search and publishing

Read seo-reports/operations.md before publishing or changing the proxy. The current public application renders SEO content on the server and uses a separate review database. The root legacy sitemap URL points to the generated sitemap index. npm run seo:validate checks the running preview. The release depends on restoring the WordPress origin, reviewing editorial and branch evidence, configuring analytics permissions, and validating production hosting. No crawler jobs or external deployments are installed automatically.

