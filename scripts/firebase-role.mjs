import fs from "node:fs";
import { parseEnv } from "node:util";
import { cert, applicationDefault, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
const settings = parseEnv(fs.readFileSync(".env.local", "utf8"));
const owner = settings.ADMIN_EMAIL;
if (!owner || owner !== settings.GMAIL_SENDER_EMAIL) throw Error("Check admin and sender addresses");
if (
  settings.FIREBASE_PROJECT_ID !== "riderstory" ||
  settings.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID !== "209208812527"
)
  throw Error("Check the project");
if (settings.GOOGLE_APPLICATION_CREDENTIALS)
  process.env.GOOGLE_APPLICATION_CREDENTIALS =
    settings.GOOGLE_APPLICATION_CREDENTIALS;
const auth = getAuth(
  initializeApp({
    credential: process.env.GOOGLE_APPLICATION_CREDENTIALS
      ? cert(process.env.GOOGLE_APPLICATION_CREDENTIALS)
      : applicationDefault(),
    projectId: "riderstory",
  }),
);
const [uid, role] = process.argv.slice(2);
if (!uid || !["super_admin", "admin", "staff", "customer"].includes(role))
  throw Error(
    "Specify verified UID then super_admin, admin, staff or customer",
  );
const user = await auth.getUser(uid);
if (
  !user.emailVerified ||
  user.disabled ||
  !user.providerData.some(
    (x) => x.providerId === "google.com" && x.email === user.email,
  ) ||
  (role === "super_admin" && user.email !== owner)
)
  throw Error("Verified Google identity required");
await auth.setCustomUserClaims(uid, { ...user.customClaims, riderRole: role });
await auth.revokeRefreshTokens(uid);
console.log("Role updated. Sign in again.");
