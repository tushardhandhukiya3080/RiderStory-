if(process.env.LOCAL_AUTH_INBOX!=="1")throw Error("Retired test-inbox suite. Use scripts/gmail-test.mjs for Gmail mode.");
﻿import { chromium } from "playwright-core";
import fs from "node:fs";
import assert from "node:assert/strict";
import crypto from "node:crypto";
const base = "http://127.0.0.1:3120",
  inbox = "http://127.0.0.1:8025/messages",
  dir = ".private/local-email-db";
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({ viewport: { width: 1440, height: 960 } });
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (m) => {
  if (m.type() === "error" && !m.text().includes("Failed to load resource"))
    errors.push(m.text().slice(0, 110));
});
await p.route("**/*", (r) =>
  r
    .request()
    .url()
    .startsWith(base + "/")
    ? r.continue()
    : r.abort(),
);
p.setDefaultTimeout(16000);
const el = (s) => p.locator(s).first(),
  click = (s) => el(s).click(),
  fill = (name, value) => el("dialog [name=" + name + "]").fill(value);
const email = "qa" + Date.now() + "@example.test",
  mobile = String(crypto.randomInt(7000000000, 7999999999)),
  pass = crypto.randomBytes(15).toString("hex");
async function api(action, body = {}, status = 200) {
  const res = await p.request.post(base + "/api/crm/", {
    headers: { Origin: base },
    data: { action, ...body },
  });
  const data = await res.json();
  assert.equal(res.status(), status, action + " " + data.error);
  assert(!data.preview);
  return data;
}
async function code(to = email) {
  const mail = (await (await fetch(inbox)).json()).find((x) => x.to === to);
  assert(mail);
  return mail.text.match(/\b\d{6}\b/)[0];
}
const submit = () => click(".auth-form .btn");
async function loginForm() {
  await el("article .save-car:enabled").waitFor();
  await click(".account-actions button:visible");
  await el(".auth-form").waitFor();
  await fill("email", email);
}
async function geometry(name) {
  for (const width of [390, 768, 1440]) {
    await p.setViewportSize({ width, height: width === 390 ? 844 : 960 });
    await p.waitForTimeout(250);
    assert(
      await el("dialog[open]").evaluate(
        (e) => e.scrollWidth <= e.clientWidth + 1,
      ),
      name + " overflow " + width,
    );
    await p.screenshot({ path: ".private/auth-" + name + width + ".png" });
  }
}
try {
  await p.goto(base, { waitUntil: "domcontentloaded", timeout: 60000 });
  await el("article .save-car:enabled").waitFor();
  await loginForm();
  await el(".auth-option").waitFor();
  await geometry("login");
  await p.keyboard.press("Escape");
  await click(".account-actions button:last-child:visible");
  await el(".auth-form [name=name]").waitFor();
  await geometry("signup");
  await p.keyboard.press("Escape");
  await click("article .car-shot");
  const start = new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 16);
  const end = new Date(Date.now() + 6 * 86400000).toISOString().slice(0, 16);
  const fields = p.locator("dialog input[type=datetime-local]");
  await fields.first().fill(start);
  await fields.nth(1).fill(end);
  await click("dialog .searchbox .btn");
  await click(".switch button:last-child");
  await fill("name", "Local Driver");
  await fill("number", mobile);
  await fill("email", email);
  await fill("password", pass);
  await fill("confirm", pass);
  assert.equal(await p.locator("dialog [name=marketing]:checked").count(), 0);
  await el("dialog [name=terms]").check();
  await submit();
  await el(".digits").waitFor();
  await geometry("otp");
  const otp = await code();
  await el(".digits").fill("000000");
  await submit();
  await el(".auth-form [role=alert]").waitFor();
  await el(".digits").fill(otp);
  await submit();
  await el('dialog .compact h2:has-text("Booking summary")').waitFor();
  await el(
    'dialog .compact p:has-text("Mobile verification is required")',
  ).waitFor();
  const me = await api("me");
  assert(me.user.email_verified && !me.user.verified);
  assert.equal(me.bookings[0].trip.start, start);
  assert.equal(me.bookings[0].trip.end, end);
  console.log(
    "PASS header, tabs, booking, password signup, local inbox, wrong and correct OTP, draft, mobile layouts",
  );
  await p.reload();
  await el(".member-name:visible").waitFor();
  await click(".member-name:visible");
  await Promise.all([
    p.waitForEvent("load"),
    click(".member-pop button:visible"),
  ]);
  await el(".account-actions button:visible").waitFor();
  await loginForm();
  await fill("password", pass + "a");
  await submit();
  await el(".auth-form [role=alert]").waitFor();
  await fill("password", pass);
  await submit();
  await el(".member-name:visible").waitFor();
  console.log("PASS session refresh, logout, wrong and correct password");
  await api("logout");
  await p.reload();
  await loginForm();
  await click(".auth-option");
  await submit();
  await el(".digits").waitFor();
  await el(".digits").fill(await code());
  await submit();
  await el(".member-name:visible").waitFor();
  await api("logout");
  await p.reload();
  await loginForm();
  await click('button:has-text("Forgot Password")');
  await submit();
  await el(".digits").waitFor();
  await fill("password", pass + "b");
  await fill("confirm", pass + "b");
  await el(".digits").fill(await code());
  await submit();
  await el('button:has-text("Forgot Password")').waitFor();
  await api("passwordLogin", { email, password: pass }, 401);
  await api("passwordLogin", { email, password: pass + "b" });
  console.log("PASS email OTP login and password recovery");
  const info = {
    channel: "email",
    signup: true,
    email,
    name: "Another Driver",
    mobile: "+91" + mobile,
    terms: true,
    city: "Surat",
  };
  const dup = await api("code", info);
  assert.equal((await api("verify", { ...info, ...dup, code: await code() })).next, "login");
  const other = {
    ...info,
    email: "other" + email,
    mobile: "+918" + mobile.slice(1),
  };
  const sent = await api("code", other);
  await api("code", other, 429);
  const data = { ...other, ...sent, code: await code(other.email) };
  await api("verify", data);
  await api("verify", data, 400);
  assert.equal((await api("me")).user.email, other.email);
  const file = dir + "/staff.json",
    key = crypto.randomBytes(32).toString("hex");
  fs.writeFileSync(
    file,
    JSON.stringify([
      {
        name: "qa",
        role: "admin",
        hash: crypto.createHash("sha256").update(key).digest("hex"),
      },
    ]),
    { flag: "wx" },
  );
  try {
    await api("staffLogin", { key });
    const crm = await api("staffData");
    assert.equal(crm.customers.filter((c) => c.email === email).length, 1);
    assert(!JSON.stringify(crm).includes("verifier"));
    await api("staffLogout");
  } finally {
    fs.unlinkSync(file);
  }
  console.log("PASS duplicates, email OTP signup, cooldown, replay, CRM");
  assert.deepEqual(errors, []);
} catch (e) {
  console.log(
    "visible",
    await p
      .locator("dialog[open]")
      .innerText({ timeout: 1000 })
      .catch(() => ""),
    errors,
  );
  throw e;
} finally {
  await b.close();
}
