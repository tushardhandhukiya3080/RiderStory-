import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";
import { databaseOptions } from "../../scripts/database.mjs";
import { readFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
export const env = process.env,
  local = env.RIDER_MODE === "local" && env.RENDER !== "true";
export const root = path.resolve(env.RIDER_DATA_DIR || ".private");
export const digest = (v: string) =>
  createHash("sha256").update(v).digest("hex");
export const sign = (v: string) =>
  createHmac("sha256", env.RIDER_SECRET!).update(v).digest("hex");
export const nonce = () => randomBytes(32).toString("hex");
export const id = (prefix: string) =>
  prefix + "-" + randomBytes(8).toString("hex").toUpperCase();
export class Refusal extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function requireOK(
  value: unknown,
  message: string,
  status = 400,
): asserts value {
  if (!value) throw new Refusal(message, status);
}
export async function allowed(write = false) {
  const h = await headers(),
    host = h.get("host") || "";
  const origin = local
    ? "http://" + host
    : env.SITE_ORIGIN || env.RENDER_EXTERNAL_URL;
  requireOK(
    local
      ? /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)
      : env.RIDER_MODE === "production" &&
          origin === "https://" + host &&
          env.DATABASE_URL,
    "CRM service is disabled.",
    503,
  );
  requireOK(
    (env.RIDER_SECRET?.length || 0) >= 32,
    "Run local setup before using the CRM.",
    503,
  );
  if (write)
    requireOK(
      h.get("origin") === origin,
      "Please use the original website.",
      403,
    );
}
type Raw = { query: (sql: string, args?: any[]) => Promise<{ rows: any[] }> };
export type Q = (sql: string, args?: any[]) => Promise<any[]>;
const shared = globalThis as typeof globalThis & {
  rentalDB?: Promise<PGlite | Pool>;
};
async function connect() {
  if (!local)
    return new Pool({
      ...databaseOptions(),
      max: 8,
    });
  mkdirSync(root, { recursive: true });
  const db = new PGlite(path.join(root, "rental"));
  await db.exec(
    readFileSync(path.join(process.cwd(), "db/001_crm.sql"), "utf8"),
  );
  await db.exec(
    readFileSync(path.join(process.cwd(), "db/002_seo.sql"), "utf8"),
  );
  await db.exec(
    readFileSync(path.join(process.cwd(), "db/003_local_auth.sql"), "utf8"),
  );
  await db.exec(
    readFileSync(path.join(process.cwd(), "db/004_firebase.sql"), "utf8"),
  );
  return db;
}
export async function tx<T>(fn: (q: Q) => Promise<T>): Promise<T> {
  const db = await (shared.rentalDB ??= connect());
  async function run(c: Raw) {
    const q: Q = async (sql, params = []) => (await c.query(sql, params)).rows;
    await q("set local search_path to rental,pg_catalog");
    return fn(q);
  }
  if (db instanceof Pool) {
    const c = await db.connect();
    try {
      await c.query("begin");
      const r = await run(c);
      await c.query("commit");
      return r;
    } catch (e) {
      await c.query("rollback");
      throw e;
    } finally {
      c.release();
    }
  }
  return db.transaction((t) => run(t));
}
export async function member(q: Q, customer: string) {
  requireOK(customer, "Sign in to continue.", 401);
  await q("set local role rs_member");
  await q("select set_config('rental.identity',$1,true)", [customer]);
}
export function staffList(): { name: string; role: string; hash: string }[] {
  try {
    return JSON.parse(
      local
        ? readFileSync(path.join(root, "staff.json"), "utf8")
        : env.STAFF_CONFIG || "[]",
    ).filter(
      (x: any) =>
        ["admin", "agent"].includes(x.role) && /^[a-f0-9]{64}$/.test(x.hash),
    );
  } catch {
    return [];
  }
}
export const sessionHash = (key: string, token: string) =>
  digest(key === "rs-staff-v2" ? "staff-v2:" + token : token);
export async function session(q: Q, staff = false) {
  const token = (await cookies()).get(
    staff ? "rs-staff-v2" : "rs-member",
  )?.value;
  if (!token) return;
  const [s] = await q(
    "select * from sessions where token=$1 and expires>now()",
    [sessionHash(staff ? "rs-staff-v2" : "rs-member", token)],
  );
  if (!s) return;
  if (staff) {
    if (
      s.customer ||
      !s.staff ||
      !["agent", "admin", "super_admin"].includes(s.role)
    )
      return;
  } else if (
    s.staff ||
    s.role !== "customer" ||
    !s.customer ||
    !(
      await q(
        "select id from customers where id=$1 and status!='Disabled' and (firebase_uid is null or firebase_uid=$2)",
        [s.customer, s.firebase_uid],
      )
    ).length
  )
    return;
  if (s?.firebase_uid) {
    if (staff !== !!s.staff) return;
    const role = await (
      await import("./firebase")
    ).allowedRole(s.firebase_uid, Number(s.auth_time), staff);
    if (!role || (staff && role !== s.role)) return;
    return s;
  }
  if (env.FIREBASE_PROJECT_ID) return;
  if (staff)
    return s?.staff &&
      staffList().find((x) => x.name === s.staff && x.role === s.role)
      ? s
      : undefined;
  return s?.customer ? s : undefined;
}
export async function requireStaff(q: Q) {
  const staff = await session(q, true);
  if (!staff)
    throw new Refusal(
      "Staff sign-in required.",
      (await session(q)) ? 403 : 401,
    );
  return staff;
}
export async function issue(
  q: Q,
  customer: string | null,
  staff?: { name: string; role: string },
  fb?: { uid: string; stamp: number },
) {
  const key = staff ? "rs-staff-v2" : "rs-member",
    seconds = staff ? 28800 : 604800;
  const cookiesJar = await cookies(),
    old = cookiesJar.get(key)?.value;
  if (old)
    await q("delete from sessions where token=$1", [sessionHash(key, old)]);
  const other = staff ? "rs-member" : "rs-staff-v2";
  for (const name of [other, "rs-staff"]) {
    const previous = cookiesJar.get(name)?.value;
    if (previous)
      await q("delete from sessions where token=$1", [
        sessionHash(name, previous),
      ]);
  }
  const token = nonce();
  await q(
    "insert into sessions(token,customer,staff,role,expires,firebase_uid,auth_time) values ($1,$2,$3,$4,now()+$5::int*interval '1 second',$6,$7)",
    [
      sessionHash(key, token),
      customer,
      staff?.name || null,
      staff?.role || "customer",
      seconds,
      fb?.uid || null,
      fb?.stamp || null,
    ],
  );
  return () => {
    cookiesJar.delete(other);
    cookiesJar.delete("rs-staff");
    cookiesJar.set(key, token, {
      path: "/",
      httpOnly: true,
      secure: !local,
      sameSite: "lax",
      maxAge: seconds,
    });
  };
}
export async function protectedSession(staff = false) {
  try {
    await allowed();
    return await tx((q) => session(q, staff));
  } catch {
    return null;
  }
}
export async function limit(key: string, n: number, seconds: number) {
  const bucket = sign(key + Math.floor(Date.now() / 1000 / seconds));
  const count = await tx(
    async (q) =>
      (
        await q(
          "insert into limits(bucket,expires) values ($1,now()+$2::int*interval '1 second') on conflict(bucket) do update set hits=limits.hits+1 returning hits",
          [bucket, seconds],
        )
      )[0].hits,
  );
  requireOK(count <= n, "Please wait before trying again.", 429);
}
export async function audit(q: Q, who: string, what: string, object = "") {
  await q("insert into audit(actor,action,target) values($1,$2,$3)", [
    who,
    what,
    object,
  ]);
}
export async function settings(q: Q) {
  return Object.fromEntries(
    (await q("select * from preferences")).map((x) => [x.key, x.value]),
  );
}
