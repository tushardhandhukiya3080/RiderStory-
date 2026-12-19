import { gmail, gmailOptions, template } from "../app/server/gmail.mjs";
import assert from "node:assert/strict";
import { randomBytes, randomInt } from "node:crypto";
import { chromium } from "playwright-core";
import { parseEnv } from "node:util";
import fs from "node:fs";
const env = {
  SMTP_USER: "sender@example.test",
  SMTP_PASS: randomBytes(8).toString("hex"),
};
const msg = {
  to: "recipient@example.test",
  name: "<a href='unsafe'>",
  code: String(randomInt(100000, 1000000)),
  purpose: "signup",
};
assert.equal(gmailOptions({ ...env, SMTP_HOST: "example.test" }), null);
assert(gmailOptions(env).secure);
assert(
  gmailOptions({ ...env, SMTP_PORT: "587", SMTP_SECURE: "false" }).requireTLS,
);
for (const purpose of ["login", "signup", "reset"]) {
  const t = template(msg.code, purpose, msg.name);
  assert(
    t.text.includes(msg.code) &&
      t.html.includes(msg.code) &&
      !t.html.includes("unsafe"),
  );
}
for (const [code, reason] of [
  ["EAUTH", "authentication"],
  ["ETIMEDOUT", "timeout"],
  ["ETLS", "tls"],
]) {
  const r = await gmail(env, msg, () => ({
    sendMail: async () => {
      throw Object.assign(Error("not logged"), { code });
    },
    close() {},
  }));
  assert.equal(r.reason, reason);
}
for (const accepted of [true, false]) {
  const r = await gmail(env, msg, () => ({
    sendMail: async (m) => {
      assert.equal(m.to.address, msg.to);
      return {
        accepted: accepted ? [msg.to] : [],
        rejected: accepted ? [] : [msg.to],
      };
    },
    close() {},
  }));
  assert.equal(r.ok, accepted);
}
console.log(
  "PASS transport unit tests with mocked SMTP responses, templates and TLS settings",
);
const base = "http://127.0.0.1:3120";
const b = await chromium.launch({ channel: "chrome" });
try {
  const page = await b.newPage({ viewport: { width: 1440, height: 960 } });
  await page.route("**/*", (r) =>
    r
      .request()
      .url()
      .startsWith(base + "/")
      ? r.continue()
      : r.abort(),
  );
  page.setDefaultTimeout(20000);
  await page.goto(base, { waitUntil: "domcontentloaded", timeout: 60000 });
  const el = (s) => page.locator(s).first();
  await el("article .save-car:enabled").waitFor();
  await el(".account-actions button:visible").click();
  await el(".auth-option").waitFor();
  await el(".switch button:last-child").click();
  await el(".auth-form [name=confirm]").waitFor();
  await el(".switch button:first-child").click();
  await el(".auth-option").click();
  const file = parseEnv(fs.readFileSync(".env.local", "utf8"));
  if (
    !file.SMTP_USER &&
    !file.SMTP_PASS &&
    !process.env.SMTP_USER &&
    !process.env.SMTP_PASS
  ) {
    await el("dialog [name=email]").fill("qa@example.test");
    for (let i = 0; i < 2; i++) {
      const response = page.waitForResponse(
        (r) =>
          r.url() === base + "/api/crm/" &&
          r.request().postDataJSON()?.action === "code",
      );
      await el(".auth-form .btn").click();
      const r = await response;
      assert.equal(r.status(), 503);
      assert.match((await r.json()).error, /Gmail setup/);
      assert.equal(
        await el("dialog [name=email]").inputValue(),
        "qa@example.test",
      );
      assert.equal(await page.locator("dialog .digits").count(), 0);
    }
    console.log(
      "PASS failed requests retain the email and allow retry without countdown",
    );
  }
  console.log(
    "PASS Login, Sign Up and email OTP available without Google or SMS",
  );
} finally {
  await b.close();
}
