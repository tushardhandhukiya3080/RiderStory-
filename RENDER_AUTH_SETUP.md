# Rider’s Story authentication on Render

## Service

Use the existing riders-story web service in Singapore. The Next.js UI and API share https://riders-story-6txz.onrender.com and POST /api/crm/. No separate frontend URL, wildcard CORS, OAuth redirect handler or public API key is needed. In Render open the web service → Environment. Save the settings and deploy the latest commit. The blueprint disables automatic deployments.

Keep RIDER_MODE=production, NODE_VERSION=22, the existing generated RIDER_SECRET (at least 32 random characters), and the internal DATABASE_URL. Keep SITE_ORIGIN unset to use RENDER_EXTERNAL_URL. When switching to a verified custom domain set SITE_ORIGIN to its HTTPS origin without a trailing slash and use that host consistently. Protect and retain Postgres, including backups and a plan that does not expire. Sessions use hashed tokens in Postgres and Secure, HttpOnly, SameSite=Lax cookies. Do not set local mode or a QA directory on Render.

Build with `tar -xzf site.tar.gz && npm ci --include=dev && npm run build`. Start with `npm run migrate && npm start -- -H 0.0.0.0 -p $PORT`. The health path is /api/health/. The archive is the deployable source. Extract before running commands locally. Do not upload .env.local, staff keys, QA data or database files.

## Mobile verification (required for registration)

Create a Twilio project and Messaging Service, attach a permitted SMS sender, enable Indian destinations and check balance, account activation, trial recipient restrictions and delivery logs. Confirm the route, registered entity, sender header, approved template and DLT requirements with your SMS provider. Configure the exact approved text with {code} replacing the six digits. Do not send until provider approvals are complete.

Set TWILIO_ACCOUNT_SID (AC…), TWILIO_AUTH_TOKEN, TWILIO_MESSAGING_SERVICE_SID (MG…) and SMS_TEMPLATE. The app uses [Twilio Messages](https://www.twilio.com/docs/messaging/api/message-resource) with server-generated codes. Check delivery to a business-owned test phone. Acceptance alone does not guarantee receipt.

Alternatively set SMS_WEBHOOK and INTEGRATION_TOKEN for the existing HTTPS integration. It receives a Bearer-authenticated JSON POST with mobile (E.164), code and expiresIn (300 seconds). Return HTTP 2xx with {"accepted":true} or empty 202/204 only after acceptance. Reject failures with non-2xx. Disable request-body logging. Twilio takes priority. Never configure both for failover.

## Google Identity Services

Create a web application OAuth client in Google Cloud, configure branding, audience, support contact and consent, and add test users before publishing. Add these authorized JavaScript origins individually, only for hosts you control and serve.

- https://riders-story-6txz.onrender.com
- https://ridersstory.com when connected
- https://www.ridersstory.com only if serving the app there

Set GOOGLE_CLIENT_ID to the web client ID. Only this ID and capability flags are public. All provider keys and service credentials stay server-side. The [Google Identity Services button](https://developers.google.com/identity/gsi/web/guides/display-button) uses a JavaScript popup callback. Leave redirect URIs empty for this integration. There is no redirect callback URL or client secret. The callback posts the credential to https://riders-story-6txz.onrender.com/api/crm/ with action google. The server checks the Google signature, audience, issuer, expiry, email verification and browser nonce. New identities require mobile verification and terms. Existing accounts match by Google subject, never by email alone.

## Email

Verify a sending domain in Resend and create a sending key. Set RESEND_API_KEY and FROM_EMAIL to a permitted sender. Test [Resend delivery](https://resend.com/docs/api-reference/emails/send-email) to an owned mailbox. Only a unique active customer with an already verified email and mobile may sign in. A manually entered signup email is unverified. No SMTP password or ADMIN_EMAIL is needed for authentication.

## Acceptance checklist

Check the state action for sms, google and emailOtp after redeployment. Flags indicate configuration only. With approved test recipients, test failed delivery and retry, successful delivery, the 30-second resend cooldown, invalid codes, five failed attempts, expiry after five minutes, replay rejection, signup, duplicate accounts, CRM appearance and logout. Test Google popup login, new Google registration with mobile verification and email sign-in. Start from a selected trip, confirm summary, reload and restart the service to check session persistence. Verify logout rejects protected requests. Never record codes in logs or tickets.

For isolated browser QA use RIDER_MODE=local, a fresh RIDER_SECRET, and RIDER_DATA_DIR=.private/qa followed by unique digits for both server and test processes. Run the local server at 127.0.0.1 port 3100 then npm run test:crm and npm test. Only isolated local QA writes fixture codes to that private directory. Keep it outside public and out of Git.
