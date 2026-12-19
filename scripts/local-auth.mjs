import { parseEnv } from "node:util";
import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
const build = process.argv.includes("--build");
const qa = process.argv.includes("--portal-test");
const cwd = path.resolve(
  ".private",
  qa ? "portal-test" : build ? "auth-build" : "auth-web",
);
fs.mkdirSync(cwd, { recursive: true });
for (const name of [
  "app",
  "public",
  "scripts",
  "db",
  "seo",
  "catalog.json",
  "middleware.ts",
  "next-env.d.ts",
  "next.config.mjs",
  "postcss.config.mjs",
  "tsconfig.json",
  "package.json",
]) {
  fs.cpSync(name, path.join(cwd, name), { recursive: true });
}
const key = path.resolve(".private/auth-local-key");
if (!fs.existsSync(key))
  fs.writeFileSync(key, randomBytes(40).toString("hex"), {
    mode: 0o600,
    flag: "wx",
  });
const settings = qa ? {} : parseEnv(fs.readFileSync(".env.local", "utf8"));
const smtp = Object.fromEntries(
  ["SMTP_HOST", "SMTP_PORT", "SMTP_SECURE", "SMTP_USER", "SMTP_PASS"].map(
    (k) => [k, settings[k] ?? process.env[k] ?? ""],
  ),
);
const env = {
  ...process.env,
  RIDER_MODE: "local",
  ...smtp,
  EMAIL_PROVIDER: settings.EMAIL_PROVIDER || "gmail-api",
  LOCAL_AUTH_INBOX: "0",
  RIDER_DATA_DIR: path.resolve(".private/local-email-db"),
  RIDER_SECRET: fs.readFileSync(key, "utf8"),
  NEXT_TELEMETRY_DISABLED: "1",
};
for (const k of Object.keys(env))
  if (
    /^(RENDER|DATABASE_URL|SITE_ORIGIN|TWILIO_|SMS_|RESEND_|INTEGRATION_TOKEN|GOOGLE_CLIENT|NEXT_PUBLIC_|FROM_EMAIL|ADMIN_EMAIL|STAFF_CONFIG|WORDPRESS_|GSC_|NODE_ENV)/.test(
      k,
    )
  )
    delete env[k];
for (const [key, value] of Object.entries(settings))
  if (
    /^(NEXT_PUBLIC_FIREBASE_|FIREBASE_|GOOGLE_CLIENT_|GOOGLE_REFRESH_TOKEN|GMAIL_SENDER_EMAIL|ADMIN_EMAIL|ADMIN_NOTIFICATIONS|GOOGLE_APPLICATION_CREDENTIALS)/.test(
      key,
    )
  )
    env[key] = value;
if (qa) {
  for (const k of Object.keys(env))
    if (
      /^(FIREBASE_|GOOGLE_|SMTP_|ADMIN_|GMAIL_|STAFF_|RENDER|DATABASE_URL)/.test(
        k,
      )
    )
      delete env[k];
  Object.assign(env, {
    RIDER_DATA_DIR: ".private/qa" + Date.now(),
    RIDER_SECRET: randomBytes(40).toString("hex"),
    EMAIL_PROVIDER: "fixture",
  });
  fs.writeFileSync(
    path.resolve(".private/portal-dir"),
    path.resolve(cwd, env.RIDER_DATA_DIR),
  );
}
const child = spawn(
  process.execPath,
  [
    path.resolve("node_modules/next/dist/bin/next"),
    ...(build
      ? ["build"]
      : ["dev", "-H", "127.0.0.1", "-p", qa ? "3100" : "3120"]),
  ],
  { env, cwd, stdio: "inherit" },
);
child.on("exit", (code) => (process.exitCode = code ?? 1));
