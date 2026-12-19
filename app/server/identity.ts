import {
  active,
  managed,
  adminAuth,
  provision,
  staffIdentity,
  firebaseSession,
} from "./firebase";
import { login, password, savePassword, address } from "./password";
import { cookies } from "next/headers";
import {
  methods,
  deliverCode,
  unavailable,
  inbox,
  gmailMode,
} from "./delivery";
const googleError = "Google sign-in could not be completed. Please try again.";
import { z } from "zod";
import { randomInt, timingSafeEqual } from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";
import {
  env,
  local,
  tx,
  sign,
  digest,
  nonce,
  id,
  requireOK,
  issue,
  limit,
  audit,
  staffList,
  Refusal,
} from "./db";
import { cities } from "../data";

export const telephone = z
  .string()
  .regex(/^\+[1-9]\d{7,14}$/)
  .refine(
    (m) => !m.startsWith("+91") || /^\+91[6-9]\d{9}$/.test(m),
    "Use ten digits after +91.",
  );
export const contact = z.object({
  name: z.string().trim().min(2).max(90),
  email: z.string().trim().email().max(150).or(z.literal("")),
  city: z.string().refine((c) => !c || cities.includes(c)),
  marketing: z.array(z.enum(["SMS", "WhatsApp", "Email"])).default([]),
});
const keys = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs"),
);
async function google(token: string) {
  requireOK(methods().google, googleError, 503);
  try {
    const { payload: p } = await jwtVerify(token, keys, {
      issuer: ["accounts.google.com", "https://accounts.google.com"],
      audience: env.GOOGLE_CLIENT_ID,
      algorithms: ["RS256"],
    });
    requireOK(
      p.nonce &&
        p.nonce === (await cookies()).get("rs-gsi")?.value &&
        p.exp &&
        p.email_verified === true &&
        p.sub &&
        typeof p.email === "string",
      "Verify your Google email first.",
    );
    return {
      sub: p.sub,
      email: p.email.toLowerCase(),
      name: String(p.name || "").slice(0, 90),
    };
  } catch {
    throw new Refusal(googleError);
  }
}
export async function authenticate(a: string, b: any) {
  if (a === "firebaseSession") return firebaseSession(b);
  if (a === "passwordLogin") {
    requireOK(!active(), "Use Firebase sign-in.", 403);
    requireOK(local, "Password sign-in is not configured.", 503);
    return login(b);
  }
  if (a === "staffLogin") {
    requireOK(!active(), "Use staff verification.", 403);
    const hash = digest(z.string().min(20).max(160).parse(b.key));
    const person = staffList().find((x) =>
      timingSafeEqual(Buffer.from(x.hash), Buffer.from(hash)),
    );
    requireOK(person, "Invalid staff access key.", 401);
    const commit = await tx(async (q) => {
      await audit(q, person.name, "Staff login");
      return issue(q, null, person);
    });
    commit();
    return { ok: true };
  }
  if (a === "googleNonce") {
    requireOK(methods().google, googleError, 503);
    const value = nonce();
    (await cookies()).set("rs-gsi", value, {
      httpOnly: true,
      secure: !local,
      sameSite: "strict",
      path: "/",
      maxAge: 900,
    });
    return { nonce: value };
  }
  if (a === "google") {
    const g = await google(b.credential);
    const commit = await tx(async (q) => {
      const [p] = await q(
        "update customers set last_login=now() where google_id=$1 and verified and status!='Disabled' returning id",
        [g.sub],
      );
      if (p) return issue(q, p.id);
    });
    if (commit) {
      (await cookies()).delete("rs-gsi");
      commit();
      return { ok: true };
    }
    return { complete: g };
  }

  const staffFlow = a === "staffCode" || a === "staffVerify";
  requireOK(!b.staff && !b.ownerToken, "Use the dedicated sign-in form.", 403);
  if (staffFlow) {
    requireOK(
      active() && b.channel === "email",
      "Staff verification required.",
      403,
    );
    a = a === "staffCode" ? "code" : "verify";
  }
  const email = b.channel === "email",
    signup = b.signup === true;
  const reset = email && b.reset === true,
    withPassword = email && signup && b.withPassword === true;
  requireOK(
    !email ||
      (!b.credential && (!signup || !reset) && (!(signup || reset) || local)),
    "Invalid email request.",
  );
  if (email)
    requireOK(
      address.safeParse(b.email).success,
      "Please enter a valid email address.",
    );
  const staff = staffFlow ? await staffIdentity(b.token) : null;
  if (staff)
    requireOK(
      staff.email === address.parse(b.email) && !signup && !reset,
      "Invalid staff sign-in.",
      403,
    );
  const number = email && signup ? telephone.parse(b.mobile) : "";
  const secret = withPassword || (reset && a === "verify") ? password(b) : "";
  const mobile = email
    ? address.parse(b.email)
    : telephone.parse(String(b.mobile).replace(/[\s()-]/g, ""));
  const g = b.credential ? await google(b.credential) : null;
  requireOK(!g || signup, googleError);
  const data = signup
    ? contact
        .extend({
          email: address,
          city: z.string().refine((v) => cities.includes(v)),
          terms: z.literal(true),
        })
        .parse(b)
    : null;
  requireOK(!g || g.email === data?.email, googleError);
  const purpose = JSON.stringify([
    staffFlow ? "staff" : "member",
    email ? (gmailMode ? "gmail" : "email") : "sms",
    staff
      ? "staff:" + staff.uid
      : reset
        ? "reset"
        : signup
          ? "signup"
          : "login",
    number,
    email && data ? sign(JSON.stringify(data)) : "",
    withPassword ? sign(secret) : "",
    g?.sub || "",
    data?.email || "",
  ]);
  const key = email ? "email:" + sign(mobile) : mobile;
  if (a === "code") {
    if (email && active() && !managed())
      throw new Refusal(
        "Email verification is awaiting server authorization. Please use Google sign-in.",
        503,
      );
    if (email && (gmailMode || active())) await limit("gmail-global", 30, 3600);
    const ready = methods();
    if (!(email ? ready.emailOtp : ready.sms)) {
      console.warn("Auth provider missing", email ? "email" : "sms");
      throw new Refusal(unavailable(email), 503);
    }
    await limit("delivery" + key, 6, 900);
    const challenge = nonce(),
      code = String(randomInt(100000, 1000000));
    await tx(async (q) => {
      const [lock] = await q(
        "select pg_try_advisory_xact_lock(hashtext($1)) as ok",
        [key],
      );
      requireOK(lock.ok, "A request is in progress. Please wait.", 429);
      const [recent] = await q(
        "select id from challenges where mobile=$1 and created>clock_timestamp()-interval '60 seconds'",
        [key],
      );
      requireOK(
        !recent,
        "A code was recently sent. Please check your messages.",
        429,
      );
      await deliverCode(email, mobile, code, reset, signup, data?.name);
      await q("delete from challenges where mobile=$1 or expires<now()", [key]);
      await q(
        "insert into challenges(id,mobile,digest,expires,created) values ($1,$2,$3,clock_timestamp()+interval '5 minutes',clock_timestamp())",
        [challenge, key, sign(challenge + purpose + code)],
      );
    });
    return { challenge, localInbox: email && inbox };
  }
  const challenge = z.string().length(64).parse(b.challenge);
  const code = z
    .string()
    .regex(/^\d{6}$/)
    .parse(b.code);
  const result: {
    next?: string;
    reset?: boolean;
    error?: string;
    signup?: boolean;
    uid?: string;
    registered?: boolean;
    commit?: () => void;
  } = await tx(async (q) => {
    const [c] = await q(
      "update challenges set tries=tries+1 where id=$1 and mobile=$2 and expires>now() and tries<5 returning digest,tries",
      [challenge, key],
    );
    if (!c)
      return {
        error: "Your verification code has expired. Please request a new code.",
      };
    if (
      !timingSafeEqual(
        Buffer.from(c.digest),
        Buffer.from(sign(challenge + purpose + code)),
      )
    )
      return { error: "The verification code is incorrect. Please try again." };
    await q("delete from challenges where id=$1", [challenge]);

    if (staff) {
      await audit(q, staff.uid, "Staff Google and OTP login");
      return {
        registered: false,
        commit: await issue(
          q,
          null,
          { name: staff.uid, role: staff.role },
          staff,
        ),
      };
    }
    async function memberLogin(
      customer: string,
      identity: Awaited<ReturnType<typeof provision>>,
      registered: boolean,
    ) {
      if (!identity.privileged) return { registered, uid: identity.uid };
      // Never mint a Firebase token with staff claims for a public OTP login.
      return {
        registered,
        commit: await issue(q, customer, undefined, {
          uid: identity.uid,
          stamp: Math.floor(Date.now() / 1000),
        }),
      };
    }
    if (email) {
      await q("select pg_advisory_xact_lock(hashtext($1))", [mobile]);
      if (data) {
        const matches = await q(
          "select lower(email)=$1 as same_email, email_verified, status from customers where lower(email)=$1 or mobile=$2",
          [mobile, number],
        );
        if (matches.length) {
          const account = matches.find((row) => row.same_email);
          if (!account) return { next: "changeMobile" };
          return {
            next:
              account.email_verified && account.status !== "Disabled"
                ? "login"
                : "support",
          };
        }
        const customer = id("CU");
        const inserted = await q(
          "insert into customers(id,mobile,verified,name,email,email_verified,city,method,marketing,last_login) values($1,$2,false,$3,$4,true,$5,$6,$7,now()) on conflict (mobile) do nothing returning id",
          [
            customer,
            number,
            data.name,
            mobile,
            data.city,
            withPassword ? "Email + password" : "Email OTP",
            JSON.stringify(data.marketing),
          ],
        );
        if (!inserted.length) return { next: "changeMobile" };
        await q("update customers set accepted_terms_at=now() where id=$1", [
          customer,
        ]);
        if (active()) {
          const identity = await provision(q, customer, mobile, true, secret);
          await audit(q, customer, "Account created");
          return memberLogin(customer, identity, true);
        }
        if (withPassword) await savePassword(q, customer, secret);
        await audit(q, customer, "Account created");
        return { registered: true, commit: await issue(q, customer) };
      }
      const rows = await q(
        "select id from customers where lower(email)=$1 and email_verified and status!='Disabled' for update",
        [mobile],
      );
      if (reset) {
        if (rows.length === 1) {
          if (active()) await provision(q, rows[0].id, mobile, false, secret);
          else await savePassword(q, rows[0].id, secret);
          await q("delete from sessions where customer=$1", [rows[0].id]);
          await audit(q, rows[0].id, "Password reset");
        }
        return { reset: true };
      }
      if (rows.length !== 1)
        return {
          error:
            "Cannot sign in with this email. Check your details or sign up.",
        };
      if (active())
        return memberLogin(
          rows[0].id,
          await provision(q, rows[0].id, mobile, false),
          false,
        );
      await q("update customers set last_login=now() where id=$1", [
        rows[0].id,
      ]);
      await audit(q, rows[0].id, "Email login");
      return { registered: false, commit: await issue(q, rows[0].id) };
    }
    let [p] = await q("select * from customers where mobile=$1 for update", [
      mobile,
    ]);
    if (!p && !data) return { signup: true };
    if (p && (!p.verified || p.status === "Disabled"))
      return { error: "Please contact support." };
    if (g && p?.google_id && g.sub !== p.google_id)
      return { error: "A different Google profile is linked." };
    const registered = !p;
    if (!p && data) {
      await q("select pg_advisory_xact_lock(hashtext($1))", [data.email]);
      if (
        (
          await q(
            "select id from customers where lower(email)=$1 or google_id=$2",
            [data.email, g?.sub || null],
          )
        ).length
      )
        return {
          error:
            "Please sign in with your original account or contact support.",
        };
      const customer = id("CU");
      await q(
        "insert into customers(id,mobile,name,email,email_verified,google_id,city,method,marketing) values($1,$2,$3,$4,$5,$6,$7,$8,$9)",
        [
          customer,
          mobile,
          data.name,
          data.email,
          !!g,
          g?.sub || null,
          data.city,
          g ? "Google + OTP" : "Mobile OTP",
          JSON.stringify(data.marketing),
        ],
      );
      p = { id: customer };
    } else
      await q(
        "update customers set last_login=now(),google_id=coalesce(google_id,$1) where id=$2",
        [g?.sub || null, p.id],
      );

    await audit(q, p.id, registered ? "Account created" : "Customer login");
    return { registered, commit: await issue(q, p.id) };
  });
  if (result.next) return { next: result.next };
  if (result.reset) return { reset: true };
  if (result.error) throw new Refusal(result.error);
  if (result.signup) return { signup: true };
  if (g) (await cookies()).delete("rs-gsi");
  if (result.uid)
    return {
      customToken: await adminAuth().createCustomToken(result.uid),
      registered: result.registered,
    };
  result.commit!();
  return {
    ok: true,
    registered: result.registered,
  };
}
