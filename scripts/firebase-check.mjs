import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const base = "http://localhost:3120",
  browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  p.setDefaultTimeout(14000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const api = async (action, data = {}) =>
    p.request.post(base + "/api/crm/", {
      headers: { Origin: base },
      data: { action, ...data },
    });
  assert.equal((await api("staffData")).status(), 401);
  assert.equal((await api("me")).status(), 401);
  assert.equal(
    (await api("firebaseSession", { token: "a".repeat(120) })).status(),
    401,
  );
  assert.equal(
    (await api("staffLogin", { key: "x".repeat(32) })).status(),
    403,
  );
  await p.goto(base, { waitUntil: "domcontentloaded" });
  await p.locator("article .save-car:enabled").first().waitFor();
  await p.locator("article .car-shot").first().click();
  for (let i = 0; i < 2; i++)
    await p
      .locator("dialog input[type=datetime-local]")
      .nth(i)
      .fill(
        new Date(Date.now() + (4 + i) * 86400000).toISOString().slice(0, 16),
      );
  await p.locator("dialog .searchbox .btn").click();
  for (const width of [1440, 768, 390]) {
    await p.setViewportSize({ width, height: 880 });
    for (const i of [0, 1]) {
      await p.locator(".switch button").nth(i).click();
      await p.getByRole("button", { name: "Continue with Google" }).waitFor();
      await p.getByRole("button", { name: /Email OTP/ }).waitFor();
      assert(
        await p
          .locator("dialog[open]")
          .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
      );
    }
    console.log("PASS booking login and signup", width);
  }
  await p.locator(".switch button").first().click();
  const [popup] = await Promise.all([
    p.waitForEvent("popup", { timeout: 30000 }),
    p.getByRole("button", { name: "Continue with Google" }).click(),
  ]);
  await popup.waitForURL(url => url.hostname === "accounts.google.com", {
    waitUntil: "domcontentloaded",
    timeout: 30000,
  }).catch(() => { throw Error("Google sign-in did not load"); });
  await popup.close();
  console.log("PASS Firebase Auth opened Google sign-in");
  await p.goto(base + "/admin/", { waitUntil: "domcontentloaded" });
  await p.getByRole("button", { name: "Continue with Google" }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "PASS unauthenticated access rejected, invalid Firebase token rejected, staff gate",
  );
} finally {
  await browser.close();
}
