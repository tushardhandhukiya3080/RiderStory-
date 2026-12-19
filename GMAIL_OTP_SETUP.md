# Rider’s Story Gmail OTP on this computer

Open http://127.0.0.1:3120/ after startup. The local launcher now selects Gmail exclusively for email codes. It disables the old inbox and does not fall back to Resend, SMS or test files on failure. Existing local data stays in .private/local-email-db. Keep the service bound to loopback.

## Configure the sender later

1. Sign in to the intended sending Google account and enable 2-Step Verification under Security.
2. Open [Google App Passwords](https://myaccount.google.com/apppasswords), create a password named Rider’s Story local and copy the 16-character code. Do not use a normal Google password or share the app password in chat. If unavailable, see [Google's guidance](https://support.google.com/accounts/answer/185833). Managed accounts, Advanced Protection and certain two-step setups can restrict this feature. Keep protections enabled. [OAuth2 with Nodemailer](https://nodemailer.com/smtp/oauth2) is an alternative requiring a separate OAuth client and token setup, which this password-based integration does not implement.
3. In the project root edit only SMTP_USER and SMTP_PASS in the ignored .env.local file. The rest of the settings are already present. Leave the existing RIDER_SECRET alone.

```dotenv
RIDER_MODE=local
EMAIL_PROVIDER=gmail
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=
SMTP_PASS=
```

Use the complete sender email and app password without grouping spaces. The From address is SMTP_USER and the name is Rider's Story. Port 587 with SMTP_SECURE=false requires STARTTLS. Both modes enforce certificate validation. Do not add these values to frontend variables, source files, screenshots or Git.

4. From the project root in PowerShell run the following commands. The first checks only TLS. The second checks Gmail login without sending a message.

```powershell
.\runtime\node.exe scripts/gmail-check.mjs --tls-only
.\runtime\node.exe scripts/gmail-check.mjs
```

5. Stop the previous local app before restarting. If it is running in a terminal use Ctrl+C. If Codex started it, ask Codex to restart the local Gmail app after saving the file. The launcher reads settings at startup and runs Next, the API and embedded database together.

```powershell
.\runtime\node.exe scripts/local-auth.mjs
```

## Verify actual delivery

Use only a designated test address. Select Sign Up, complete the details and submit. Gmail acceptance opens the code screen. Confirm actual receipt separately in the recipient inbox, including spam. Enter the newest code to finish. Check the booking summary, refresh, log out and try Login → Continue with Email OTP. Test Forgot Password with the same verified account. Each send is a real message. Never forward a code or put one in chat.

Codes expire after five minutes and allow five attempts. Resend becomes available after 30 seconds. Only accepted sends replace a challenge. Limits apply by address and shared local client. A recipient address comes from the validated form. Email ownership and phone ownership remain separate. Final booking submission still needs mobile verification.

For configuration errors check the two private fields and restart. Authentication failures may require regenerating an app password. For TLS or timeout errors check the network, system time and allowed ports. For Gmail limits or rejections wait and confirm sender and recipient eligibility. Do not disable TLS. Revoke the app password when it is no longer needed.

## Safe checks

```powershell
.\runtime\node.exe scripts/gmail-test.mjs
.\runtime\node.exe scripts/local-otp-test.cjs
.\runtime\node.exe node_modules/typescript/bin/tsc --noEmit
.\runtime\node.exe scripts/local-auth.mjs --build
```

Transport unit tests mock SMTP. The browser checks the tabs and tests failed requests only with empty credentials. The isolated OTP test uses in-memory tables. None proves real inbox delivery. The former inbox-only browser suites are guarded against accidental use.

## Local files

- package.json, package-lock.json, .env.local, .env.example
- app/server/gmail.mjs, app/server/delivery.ts, app/server/identity.ts, app/access.tsx
- scripts/local-auth.mjs, scripts/gmail-check.mjs, scripts/gmail-test.mjs, scripts/local-otp-test.cjs, scripts/local-auth-test.mjs, scripts/local-mobile-test.mjs
- LOCAL_AUTH_SETUP.md and GMAIL_OTP_SETUP.md
