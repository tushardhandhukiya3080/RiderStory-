import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
import crypto from "node:crypto";
import sharp from "sharp";
const base = "http://127.0.0.1:3100",
  dir =
    process.env.RIDER_DATA_DIR ||
    fs.readFileSync(".private/portal-dir", "utf8");
assert(
  /^\.private\/qa[0-9]+$/.test(dir) ||
    /portal-test[\\/]\.private[\\/]qa[0-9]+$/.test(dir),
  "Use isolated test database .private/qaNN",
);
fs.mkdirSync(dir, { recursive: true });
fs.mkdirSync("crm-review", { recursive: true });
const key = crypto.randomBytes(32).toString("hex"),
  agent = crypto.randomBytes(32).toString("hex");
fs.writeFileSync(
  dir + "/staff.json",
  JSON.stringify(
    [key, agent].map((k, i) => ({
      name: i ? "agent" : "operator",
      role: i ? "agent" : "admin",
      hash: crypto.createHash("sha256").update(k).digest("hex"),
    })),
  ),
);
const browser = await chromium.launch({ channel: "chrome" });
let p = await browser.newPage();
const mobile = String(7000000000 + crypto.randomInt(999999999)),
  errors = [];
p.setDefaultTimeout(20000);
p.on("pageerror", (e) => errors.push(e.message));
p.on("response", async (r) => {
  if (r.status() >= 400 && r.url().includes("/api/"))
    console.log("API", r.status(), await r.text().catch(() => ""));
});
await p.route("**/*", (r) =>
  r.request().url().startsWith(base) ? r.continue() : r.abort(),
);
const el = (s) => p.locator(s).first(),
  click = (s) => el(s).click(),
  fill = (s, v) => el(s).fill(v);
const req = async (client, action, data = {}, expected = 200) => {
  const r = await client.post(base + "/api/crm/", {
    headers: { origin: base },
    data: { action, ...data },
  });
  const json = await r.json();
  assert.equal(r.status(), expected, action + " " + json.error);
  return json;
};
async function snap(name) {
  for (const width of [390, 768, 1440]) {
    await p.setViewportSize({ width, height: width === 390 ? 844 : 930 });
    await p.waitForTimeout(310);
    const shot = await p.screenshot();
    await sharp(shot)
      .resize({ width: Math.min(width, 760) })
      .jpeg()
      .toFile("crm-review/" + name + width + ".jpg");
    const delta = await p.evaluate(() =>
      Math.max(
        ...[
          document.documentElement,
          ...document.querySelectorAll("dialog[open]"),
        ].map((x) => x.scrollWidth - x.clientWidth),
      ),
    );
    console.log(name, width, delta);
    if (delta > 1) errors.push(name + width + " overflow " + delta);
  }
}
try {
  assert.equal((await req(p.request, "state")).local, true);
  await req(p.request, "staffData", {}, 401);
  await p.goto(base + "/");
  await el("article .save-car:enabled").waitFor();
  await snap("home");
  await p.evaluate(() =>
    window.scrollTo({
      top: document.body.scrollHeight * 0.51,
      behavior: "instant",
    }),
  );
  await el("dialog .capture").waitFor();
  await snap("welcome");
  await click(".close");
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(400);
  assert.equal(await p.locator("dialog[open]").count(), 0);
  await p.evaluate(() => {
    sessionStorage.clear();
    localStorage.clear();
  });
  await p.reload();
  await el("article .save-car:enabled").waitFor();
  await p.evaluate(() =>
    window.scrollTo({
      top: document.body.scrollHeight * 0.51,
      behavior: "instant",
    }),
  );
  await fill("dialog [name=Name]", "QA Driver");
  await fill("dialog [name=Mobile]", mobile);
  await p.route("**/api/crm/", (r) => r.abort(), { times: 1 });
  await click("dialog .capture .btn");
  await el("dialog [role=alert]").waitFor();
  assert.equal(await el("dialog [name=Name]").inputValue(), "QA Driver");
  await click("dialog .capture .btn");
  await el("dialog .receipt").waitFor();
  await click(".close");
  await p.goto(base + "/fleets/");
  await click("article .save-car:enabled");
  await click("article .car-shot");
  const start = new Date(Date.now() + 86400000 * 4).toISOString().slice(0, 16),
    end = new Date(Date.now() + 86400000 * 6).toISOString().slice(0, 16);
  await fill("dialog input[type=datetime-local]", start);
  await p.locator("dialog input[type=datetime-local]").nth(1).fill(end);
  await snap("details");
  await click("dialog .searchbox .btn");
  await el(".switch").waitFor();
  await snap("auth");
  await click(".switch button:last-child");
  await click('button:has-text("Continue with Mobile OTP")');
  await fill("[name=name]", "QA Driver");
  await fill("#mobile", mobile);
  await fill("dialog [name=email]", `qa${mobile}@example.test`);
  await el("[name=terms]").check();
  await snap("signup");
  await click(".compact .btn");
  await el(".digits").waitFor();
  const readCode = (m) =>
    fs.readFileSync(
      dir + "/" + crypto.createHash("sha256").update(m).digest("hex") + ".otp",
      "utf8",
    );
  const otp = readCode("+91" + mobile);
  await fill(".digits", "000000");
  await click(".compact .btn");
  await el(".compact [role=alert]").waitFor();
  await fill(".digits", otp);
  await click(".compact .btn");
  await el(
    'dialog .compact .btn:has-text("Submit Booking Request"):enabled',
  ).waitFor();
  await snap("summary");
  let me = await req(p.request, "me");
  assert.equal(me.bookings[0].trip.start, start);
  assert.equal(me.bookings[0].status, "Draft");
  assert.equal(me.user.saved.length, 1);
  assert.deepEqual(me.user.marketing, []);
  await click(".close");
  await p.goto(base + "/dashboard/bookings/");
  await click('button:has-text("Resume booking")');
  await click("dialog .searchbox .btn");
  await el("dialog [name=terms]").check();
  await click("dialog .compact .btn");
  await el('dialog a[href="/dashboard/bookings/"]').waitFor();
  await click('dialog a[href="/dashboard/bookings/"]');
  await el('.board:has-text("Pending")').waitFor();
  await snap("account");
  const b = (await req(p.request, "me")).bookings[0];
  assert.equal(b.status, "Pending");
  assert.equal(
    (
      await req(p.request, "submit", {
        car: b.car,
        trip: b.trip,
        terms: true,
        channels: ["Call"],
      })
    ).booking.id,
    b.id,
  );
  const second = await browser.newContext(),
    other = second.request,
    m = "+918" + mobile.slice(1);
  const challenge = await req(other, "code", {
    mobile: m,
    signup: true,
    terms: true,
    email: `other${mobile}@example.test`,
    name: "Other test",
    city: "Ahmedabad",
  });
  await req(other, "verify", {
    mobile: m,
    challenge: challenge.challenge,
    code: readCode(m),
    signup: true,
    terms: true,
    email: `other${mobile}@example.test`,
    name: "Other test",
    city: "Ahmedabad",
  });
  assert.deepEqual(
    (await req(other, "me", { customer: me.user.id })).bookings,
    [],
  );
  await req(other, "staffLogin", { key: agent });
  await req(other, "staffExport", { ids: [] }, 403);
  const customerPage = p;
  p = await browser.newPage();
  await p.goto(base + "/admin/");
  await fill("[name=key]", key);
  await click(".gate .btn");
  await el(".metrics").waitFor();
  await snap("crm");
  await click('button:has-text("All Leads")');
  await fill('[placeholder="Search records"]', mobile);
  await p.locator("select[aria-label=source]").selectOption("Welcome Popup");
  await click("td button");
  await fill("[name=notes]", "Follow up");
  await p.locator("[name=status]").selectOption("Contacted");
  await click('button:has-text("Save changes")');
  await el('td:has-text("Contacted")').waitFor();
  const d = await req(p.request, "staffData");
  assert(d.bookings.some((x) => x.id === b.id));
  assert(
    d.leads.some(
      (x) =>
        x.mobile === "+91" + mobile &&
        x.notes === "Follow up" &&
        x.customer === null,
    ),
  );
  await req(p.request, "staffBooking", {
    id: b.id,
    updated: b.updated,
    amount: "",
    status: "Confirmed",
  });
  const staffPage = p;
  p = customerPage;
  assert.equal((await req(p.request, "me")).bookings[0].status, "Confirmed");
  const additional = { ...b.trip, start: "", end: "" };
  await req(p.request, "selection", { car: b.car, trip: additional });
  assert(
    (await req(p.request, "me")).bookings.some(
      (x) => x.step === "Selected" && x.status === "Draft",
    ),
  );
  await req(p.request, "draft", { car: b.car, trip: b.trip });
  assert(
    !(await req(p.request, "me")).bookings.some((x) => x.status === "Draft"),
  );
  const prof = {
    name: "Test profile",
    email: `qa${mobile}@example.test`,
    city: "Ahmedabad",
  };
  await req(p.request, "profile", { ...prof, marketing: ["WhatsApp"] });
  assert.deepEqual((await req(p.request, "me")).user.marketing, ["WhatsApp"]);
  await req(p.request, "profile", { ...prof, marketing: [] });
  assert.deepEqual((await req(p.request, "me")).user.marketing, []);
  await req(p.request, "privacy", {
    source: "Correction",
    details: "Test",
    key: crypto.randomUUID(),
  });
  const before = (await req(staffPage.request, "staffData")).visitors;
  await req(p.request, "consent", { enabled: true });
  await req(p.request, "event", {
    event: "landing",
    page: "",
    allow: true,
    campaign: "qa",
  });
  assert.equal(
    (await req(staffPage.request, "staffData")).visitors,
    before + 1,
  );
  await req(p.request, "consent", { enabled: false });
  assert.equal((await req(staffPage.request, "staffData")).visitors, before);
  for (const source of ["Hosting", "Contact", "Vehicle Quote"]) {
    const lead = {
      ...prof,
      car: b.car,
      source,
      details: "QA",
      mobile: "+91" + mobile,
      channels: ["Call"],
      key: crypto.randomUUID(),
      consent: true,
    };
    assert.equal(
      (await req(p.request, "lead", lead)).id,
      (await req(p.request, "lead", lead)).id,
    );
  }
  const csv = (
    await req(staffPage.request, "staffExport", { ids: [d.leads[0].id] })
  ).csv;
  assert(csv.includes(d.leads[0].id));
  await req(staffPage.request, "staffRetry");
  await req(p.request, "logout");
  await req(p.request, "me", {}, 401);
  assert.deepEqual(errors, []);
  console.log("CRM PASS");
} catch (e) {
  console.log(
    errors,
    await p.locator("dialog[open], [role=alert]").allInnerTexts(),
  );
  throw e;
} finally {
  await browser.close();
}
