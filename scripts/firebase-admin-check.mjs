import { parseEnv } from "node:util";
import fs from "node:fs";
import { initializeApp, cert, applicationDefault } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { randomUUID } from "node:crypto";
const env = parseEnv(fs.readFileSync(".env.local", "utf8"));
if (
  env.FIREBASE_PROJECT_ID !== "riderstory" ||
  env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID !== "209208812527"
)
  throw Error("Project mismatch");
process.env.GOOGLE_APPLICATION_CREDENTIALS = env.GOOGLE_APPLICATION_CREDENTIALS;
const auth = getAuth(
  initializeApp({
    projectId: "riderstory",
    credential: process.env.GOOGLE_APPLICATION_CREDENTIALS
      ? cert(process.env.GOOGLE_APPLICATION_CREDENTIALS)
      : applicationDefault(),
  }),
);
try {
  const result = await auth.getUsers([{ email: env.ADMIN_EMAIL }]);
  const user = result.users[0];
  console.log(
    "Firebase Admin lookup succeeded. Admin record:",
    user
      ? {
          verified: user.emailVerified,
          disabled: user.disabled,
          role: user.customClaims?.riderRole || "none",
          google: user.providerData.some((p) => p.providerId === "google.com"),
        }
      : "not yet registered",
  );
  const custom = await auth.createCustomToken("connectivity-" + randomUUID());
  console.log("Token signed:", custom.split(".").length === 3);
} catch (e) {
  console.error("Admin check failed", e.code || "connection failure");
  process.exitCode = 1;
}
