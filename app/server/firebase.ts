import {
  getApps,
  initializeApp,
  cert,
  applicationDefault,
} from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { z } from "zod";
import { requireOK, Refusal, env, tx, issue, id, audit, type Q } from "./db";
import { contact, telephone } from "./identity";
import { cities } from "../data";
export const active = () =>
  env.FIREBASE_PROJECT_ID === "riderstory" &&
  env.NEXT_PUBLIC_FIREBASE_APP_ID ===
    "1:209208812527:web:7abe66aa038a23f3870c1a";
export const managed = () =>
  active() &&
  Boolean(env.GOOGLE_APPLICATION_CREDENTIALS || env.FIREBASE_MANAGED === "1");
export function adminAuth() {
  requireOK(active(), "Google sign-in is unavailable.", 503);
  return getAuth(
    getApps().find((x) => x.name === "riderstory") ||
      initializeApp(
        {
          projectId: "riderstory",
          credential: process.env.GOOGLE_APPLICATION_CREDENTIALS
            ? cert(process.env.GOOGLE_APPLICATION_CREDENTIALS)
            : applicationDefault(),
        },
        "riderstory",
      ),
  );
}
const fail = "Please sign in again using your original method.";
export async function checked(token: string) {
  const t = await adminAuth()
    .verifyIdToken(z.string().min(100).max(12000).parse(token), managed())
    .catch(() => null);
  requireOK(
    t?.email_verified &&
      t.email &&
      t.auth_time > Date.now() / 1000 - 600 &&
      ["google.com", "custom", "password"].includes(
        t.firebase.sign_in_provider,
      ),
    fail,
    401,
  );
  return t;
}
export async function allowedRole(uid: string, stamp: number, staff = false) {
  if (!managed()) return !staff && active() && Date.now() / 1000 - stamp < 3600;
  const u = await adminAuth()
    .getUser(uid)
    .catch(() => null);
  if (
    !u ||
    u.disabled ||
    !u.emailVerified ||
    Date.parse(u.tokensValidAfterTime || "") / 1000 > stamp
  )
    return false;
  if (!staff) return true;
  return (
    (
      { super_admin: "super_admin", admin: "admin", staff: "agent" } as Record<
        string,
        string
      >
    )[String(u.customClaims?.riderRole)] || false
  );
}
export async function staffIdentity(token: string) {
  requireOK(managed(), "Staff verification is unavailable.", 503);
  const t = await checked(token);
  requireOK(t.firebase.sign_in_provider === "google.com", fail, 403);
  const role = await allowedRole(t.uid, t.auth_time, true);
  requireOK(
    typeof role === "string" &&
      ["admin", "super_admin", "agent"].includes(role),
    fail,
    403,
  );
  return {
    uid: t.uid,
    stamp: t.auth_time,
    email: t.email!.toLowerCase(),
    role,
  };
}
export async function provision(
  q: Q,
  customer: string,
  email: string,
  signup: boolean,
  secret?: string,
) {
  requireOK(managed(), "Firebase Admin authorization is required.", 503);
  const auth = adminAuth();
  const [row] = await q(
    "select firebase_uid,name from customers where id=$1 for update",
    [customer],
  );
  let u = await auth.getUserByEmail(email).catch((e) => {
    if (e.code === "auth/user-not-found") return null;
    throw new Refusal("Identity service unavailable.", 503);
  });
  if (!u) {
    requireOK(!row.firebase_uid, fail);
    u = await auth.createUser({
      email,
      emailVerified: true,
      displayName: row.name,
      ...(secret ? { password: secret } : {}),
    });
  } else {
    requireOK(
      !u.disabled &&
        u.emailVerified &&
        !u.multiFactor?.enrolledFactors.length &&
        (!u.customClaims?.riderRole ||
          u.customClaims.riderRole === "customer" ||
          !secret) &&
        (!row.firebase_uid || row.firebase_uid === u.uid),
      fail,
    );
    if (secret) {
      if (signup) throw new Refusal("Use your existing sign-in method.");
      await auth.updateUser(u.uid, { password: secret });
      await auth.revokeRefreshTokens(u.uid);
    }
  }
  await q("update customers set firebase_uid=$1 where id=$2", [
    u.uid,
    customer,
  ]);
  return {
    uid: u.uid,
    privileged:
      !!u.customClaims?.riderRole && u.customClaims.riderRole !== "customer",
  };
}
export async function firebaseSession(b: any) {
  const t = await checked(b.token);
  const email = t.email!.toLowerCase(),
    google = t.firebase.sign_in_provider === "google.com";
  const result = await tx(async (q) => {
    await q("select pg_advisory_xact_lock(hashtext($1))", [email]);
    const rows = await q(
      "select id,email,email_verified,firebase_uid,status from customers where firebase_uid=$1 or lower(email)=$2 for update",
      [t.uid, email],
    );
    let customer = rows[0]?.id;
    if (!customer) {
      requireOK(google, fail);
      if (!b.signup) return { complete: { email, name: t.name || "" } };
      const d = contact
        .extend({
          city: z.string().refine((c) => cities.includes(c)),
          terms: z.literal(true),
          mobile: telephone,
        })
        .parse(b);
      requireOK(d.email.toLowerCase() === email, fail);
      customer = id("CU");
      const inserted = await q(
        "insert into customers(id,mobile,verified,name,email,email_verified,city,method,marketing,accepted_terms_at,firebase_uid) values($1,$2,false,$3,$4,true,$5,'Google',$6,now(),$7) on conflict (mobile) do nothing returning id",
        [
          customer,
          d.mobile,
          d.name,
          email,
          d.city,
          JSON.stringify(d.marketing),
          t.uid,
        ],
      );
      requireOK(
        inserted.length,
        "This mobile number is already in use. Enter another number or select Login and use your original email.",
        409,
      );
    } else {
      const c = rows[0];
      requireOK(
        rows.length === 1 &&
          c.status !== "Disabled" &&
          c.email_verified &&
          c.email.toLowerCase() === email &&
          (c.firebase_uid === t.uid || (!c.firebase_uid && google)),
        fail,
      );
    }
    await q(
      "update customers set firebase_uid=$1,profile_image=$2,last_login=now() where id=$3",
      [t.uid, t.picture || null, customer],
    );
    await audit(q, customer, "Firebase login");
    return {
      commit: await issue(q, customer, undefined, {
        uid: t.uid,
        stamp: t.auth_time,
      }),
      registered: !rows.length,
    };
  });
  if (result.complete) return { complete: result.complete };
  result.commit!();
  return { ok: true, registered: result.registered };
}
