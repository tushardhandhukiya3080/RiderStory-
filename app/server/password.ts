import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { tx, limit, requireOK, issue, audit, type Q } from "./db";
import { z } from "zod";
export const address = z.string().trim().email().max(150).toLowerCase();
export function password(b: any) {
  requireOK(
    typeof b.password === "string" &&
      b.password.length >= 12 &&
      b.password.length <= 128 &&
      b.password.trim().length >= 12,
    "Use 12 to 128 characters for your password.",
  );
  requireOK(b.password === b.confirm, "The passwords do not match.");
  return b.password as string;
}
function derive(value: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(
      value,
      salt,
      64,
      { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (e, v) => (e ? reject(e) : resolve(v)),
    ),
  );
}
export async function savePassword(q: Q, customer: string, value: string) {
  const salt = randomBytes(24).toString("hex"),
    hash = await derive(value, salt);
  await q(
    "insert into customer_passwords(customer,salt,verifier) values($1,$2,$3) on conflict(customer) do update set salt=excluded.salt,verifier=excluded.verifier",
    [customer, salt, hash.toString("hex")],
  );
}
export async function login(b: any) {
  const email = address.parse(b.email),
    value = z.string().min(1).max(128).parse(b.password);
  await limit("password" + email, 10, 900);
  const rows = await tx((q) =>
    q(
      "select c.id,p.salt,p.verifier from customers c join customer_passwords p on c.id=p.customer where lower(c.email)=$1 and c.email_verified and c.status!='Disabled'",
      [email],
    ),
  );
  const row = rows.length === 1 ? rows[0] : null;
  const hash = await derive(
    value,
    row?.salt || randomBytes(24).toString("hex"),
  );
  const invalid = "Email or password is incorrect.";
  requireOK(
    row && timingSafeEqual(hash, Buffer.from(row.verifier, "hex")),
    invalid,
    401,
  );
  const commit = await tx(async (q) => {
    const [user] = await q(
      "update customers set last_login=now() where id=$1 and lower(email)=$2 and email_verified and status!='Disabled' and exists(select 1 from customer_passwords where customer=$1 and verifier=$3) returning id",
      [row.id, email, row.verifier],
    );
    requireOK(user, invalid, 401);
    await audit(q, row.id, "Password login");
    return issue(q, row.id);
  });
  commit();
  return { ok: true };
}
