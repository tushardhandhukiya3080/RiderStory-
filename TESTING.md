# Local acceptance report · 16 December 2026

Windows, Node 22, Next production build, Chrome via playwright-core. Only synthetic data and loopback requests were used. External navigations were intercepted in browser tests. The live website is unchanged.

## Passed

- Production build and TypeScript checks. All 19 public paths were generated. The public smoke suite visited home, fleet, hosting, contact, about, blog and three city, airport and railway pages. It checked the inventory of 31 vehicles and the seven-seat filter.
- Guest fleet access, welcome popup after engagement, dismissal, a deliberately interrupted form submission retaining entries, successful retry and unverified CRM lead creation.
- Login and registration tabs, rejected incorrect code, a successful development verification, saved car transfer and preservation of pickup time. Draft resume with authenticated bypass, pending submission, duplicate submission returning the same reference, customer dashboard, staff status update and logout.
- Selection without dates, customer profile preferences and withdrawal, privacy request creation, analytics opt-in and deletion of test activity on withdrawal. Contact, hosting and vehicle quote API submissions with retry deduplication.
- Separate customer could not retrieve the first customer's bookings. Anonymous staff data request denied. Agent export denied. Administrator sign-in, mobile search, lead source filter, notes and status update, dashboard metrics and CSV response.
- Desktop and mobile WhatsApp handoffs checked destination, message text, copy action and return to the trip. No message was sent.
- Screenshots of home, welcome offer, vehicle details, authentication, signup, summary, account and CRM captured at 390, 768 and 1440 CSS pixels. No document or dialog horizontal overflow was measured. The CRM table and mobile account navigation intentionally scroll within their own containers.
- Offline encrypted backup and restore into a separate directory retained two booking rows and removed all sessions.

## Repeat locally

Install Chrome and follow README setup. Stop the default preview first. Use two project PowerShell terminals. In both set the same unused QA directory and runtime path.

    $env:Path="$pwd\runtime;$env:Path"
    $env:RIDER_DATA_DIR='.private/qa123'

In terminal one run npm.cmd run build followed by npm.cmd start -- -H 127.0.0.1 -p 3100. In terminal two run npm.cmd run test:crm and npm.cmd test. The CRM suite creates synthetic accounts, staff credentials and bookings, replaces the QA staff file and produces screenshots under crm-review. Only run against a dedicated local QA instance. Restart without RIDER_DATA_DIR after testing.

## Outstanding external checks

Live SMS, Google sign-in, messaging templates, email delivery, hosted PostgreSQL permissions, WordPress and partner sync, real analytics destinations, physical mobile keyboards and production load remain unverified. No payment or identity upload is enabled. Price filters need a verified rate feed. This is a functional staging build, not a compliance or security audit.

## SEO staging extension

The final production build passed the integrated HTML suite for 19 core pages and 18 direct redirects. See seo-reports/validation.md and performance.md. Browser checks passed for booking, OTP, account isolation, CRM, desktop and mobile WhatsApp. The isolated admin SEO test denied anonymous access, downloaded Excel, exercised the review sequence, checked draft invisibility, published a synthetic guide, confirmed the sitemap change, archived it and verified a 404. Browser layout checks covered 390, 768 and 1440 CSS pixels, including the SEO editor, Surat city and quote preselection, archive, airport and station. The layout test dismisses the optional offer when testing the lower-page carousel. Use node scripts/seo-layout.mjs on the preview. Use npm run seo:editor-test ONLY after pointing both server and runner at the same disposable QA directory. It replaces that directory's staff credentials.

The final local mobile LCP of 2.94 s remains above the 2.5 s goal. No public rankings, conversion increases, real-user vitals, production WordPress proxy, external schema validator or native-language review were tested. The scheduled report ran locally and correctly raised the mobile performance alert. The Search Console script reported Integration Required. No scheduler was installed.

