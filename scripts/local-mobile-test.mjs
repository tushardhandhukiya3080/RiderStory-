if(process.env.LOCAL_AUTH_INBOX!=="1")throw Error("Retired test-inbox suite. Use scripts/gmail-test.mjs for Gmail mode.");
﻿import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import crypto from "node:crypto";
const b = await chromium.launch({ channel: "chrome" }),
  base = "http://127.0.0.1:3120";
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  await p.route("**/*", (r) =>
    r
      .request()
      .url()
      .startsWith(base + "/")
      ? r.continue()
      : r.abort(),
  );
  p.setDefaultTimeout(12000);
  const el = (s) => p.locator(s).first(),
    click = (s) => el(s).click(),
    email = "mobile" + Date.now() + "@example.test";
  await p.goto(base, { waitUntil: "domcontentloaded" });
  await el("article .save-car:enabled").waitFor();
  await click("article .car-shot");
  for (let i = 0; i < 2; i++)
    await p
      .locator("dialog input[type=datetime-local]")
      .nth(i)
      .fill(
        new Date(Date.now() + (4 + i) * 86400000).toISOString().slice(0, 16),
      );
  await click("dialog .searchbox .btn");
  await click(".switch button:last-child");
  await click(".auth-option");
  assert.equal(await p.locator("dialog [name=password]").count(), 0);
  for (const [name, value] of Object.entries({
    name: "Mobile Driver",
    number: String(crypto.randomInt(7000000000, 7999999999)),
    email,
  }))
    await el("dialog [name=" + name + "]").fill(value);
  await el("dialog [name=terms]").check();
  await click(".auth-form .btn");
  await el(".digits").waitFor();
  const [inboxPage] = await Promise.all([
    p.context().waitForEvent("page"),
    p.getByRole("link", { name: /Open local test inbox/ }).click(),
  ]);
  await inboxPage.locator("article").first().waitFor();
  assert(
    (await inboxPage.locator("article").first().innerText()).includes(email),
  );
  await inboxPage.close();
  const messages = await (await fetch("http://127.0.0.1:8025/messages")).json();
  const pin = messages.find((m) => m.to === email).text.match(/\b\d{6}\b/)[0];
  await el(".digits").pressSequentially(pin);
  await click(".auth-form .btn");
  await el('dialog h2:has-text("Booking summary")').waitFor();
  assert(
    await el("dialog[open]").evaluate(
      (e) => e.scrollWidth <= e.clientWidth + 1,
    ),
  );
  console.log("PASS mobile passwordless signup and booking summary");
} finally {
  await b.close();
}
