import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
import crypto from "node:crypto";
const dir = fs.readFileSync(".private/portal-dir", "utf8");
assert(/portal-test[\\/]\.private[\\/]qa\d+$/.test(dir));
const base = "http://127.0.0.1:3100",
  hash = (s) => crypto.createHash("sha256").update(s).digest("hex");
const key = crypto.randomBytes(32).toString("hex");
fs.writeFileSync(
  dir + "/staff.json",
  JSON.stringify([{ role: "admin", name: "operator", hash: hash(key) }]),
);
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 940 } });
  p.setDefaultTimeout(30000);
  const api = async (action, data = {}, status = 200) => {
    const r = await p.request.post(base + "/api/crm/", {
      headers: { Origin: base },
      data: { action, ...data },
    });
    assert.equal(r.status(), status, action + " " + r.status());
    const v = await r.json();
    if (status !== 200) assert.deepEqual(Object.keys(v), ["error"]);
    return v;
  };
  const tag = Date.now(),
    email = "test" + tag + "@example.test";
  const info = {
    email,
    channel: "email",
    signup: true,
    role: "super_admin",
    isAdmin: true,
    redirectTo: "/admin/",
    name: "Synthetic Driver",
    terms: true,
    city: "Surat",
    mobile: "+919" + String(tag).slice(-9),
  };
  const code = () => fs.readFileSync(dir + "/" + hash(email) + ".otp", "utf8");
  await api("staffData", {}, 401);
  await api("code", { ...info, staff: true }, 403);
  await p.goto(base + "/admin/");
  assert.equal(new URL(p.url()).pathname, "/admin/login/");
  assert.equal(await p.locator(".metrics").count(), 0);
  const { challenge } = await api("code", info);
  await api("verify", { ...info, challenge, code: code() });
  const me = await api("me");
  assert.equal(me.user.role, "customer");
  assert.equal(me.user.email, email);
  assert(
    !/staff|firebase_uid|password|audit|fingerprint|leads|super_admin/.test(
      JSON.stringify(me),
    ),
  );
  for (const a of [
    "staffData",
    "staffExport",
    "staffSEO",
    "staffSettings",
    "staffBooking",
    "staffLead",
    "staffFleet",
    "staffRead",
    "staffPurge",
    "staffLogout",
  ])
    await api(a, {}, 403);
  for (const path of ["/admin/", "/admin/login/", "/admin/customers/"]) {
    await p.goto(base + path);
    assert.equal(new URL(p.url()).pathname, "/");
    assert.equal(await p.locator(".metrics").count(), 0);
  }
  await p.goto(base + "/dashboard/");
  await p.getByText("Your next adventure is waiting.").waitFor();
  await p.reload();
  await p.getByText("Your next adventure is waiting.").waitFor();
  await p.getByRole("button", { name: "Logout" }).first().click();
  await p.waitForURL(base + "/");
  await api("me", {}, 401);
  console.log(
    "PASS customer role, OTP, profile, reload, logout, staff pages and API isolation",
  );
  await p.goto(base + "/admin/login/");
  await p.locator("[name=key]").fill(key);
  await p.locator(".gate .btn").click();
  await p.locator(".metrics").waitFor();
  assert((await api("staffData")).role === "admin");
  await p.getByRole("button", { name: "Logout" }).click();
  await p.waitForURL(base + "/admin/login/");
  await api("staffData", {}, 401);
  await p.goto(base + "/?redirectTo=/admin/");
  await p.locator("article .save-car:enabled").first().waitFor();
  await p.locator(".account-actions button:visible").first().click();
  await p.getByRole("button", { name: /Email OTP/ }).click();
  await p.locator("dialog [name=email]").fill(email);
  await p.getByRole("button", { name: "Send OTP" }).click();
  await p.locator(".digits").waitFor();
  await p.locator(".digits").fill(code());
  await p.getByRole("button", { name: /Verify & Continue/ }).click();
  await p.locator(".member-name:visible").first().waitFor();
  assert.equal(new URL(p.url()).pathname, "/");
  await api("staffData", {}, 403);
  assert(
    !(await p.context().cookies()).some((c) => c.name.startsWith("rs-staff")),
  );
  console.log(
    "PASS staff sign-in/logout, shared browser customer login, redirect isolation",
  );
  await api("staffLogin",{key});
  await api("me",{},401);
  const prior = (await p.context().cookies()).find(c=>c.name==="rs-staff-v2");
  assert(prior?.httpOnly);
  const member={channel:"email",email};
  const login=await api("code",member);
  await api("verify",{...member,challenge:login.challenge,code:code()});
  assert.equal((await api("me")).user.role,"customer");
  await api("staffData",{},403);
  const oldContext=await browser.newContext();
  await oldContext.addCookies([prior]);
  const response=await oldContext.request.post(base+"/api/crm/",{headers:{Origin:base},data:{action:"staffData"}});
  assert.equal(response.status(),401);
  await oldContext.close();
  console.log("PASS account switch invalidates previous staff session");
} finally {
  await browser.close();
}
