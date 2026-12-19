import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  for (const mobile of [false, true]) {
    const p = await b.newPage(
      mobile
        ? {
            userAgent: "Mozilla/5.0 (Linux; Android 14) Mobile",
            viewport: { width: 390, height: 844 },
          }
        : {},
    );
    p.setDefaultTimeout(5000);
    await p.addInitScript(() => {
      window.open = (href) => (window.opened = href);
      Object.defineProperty(navigator, "clipboard", {
        value: { writeText: async (t) => (window.copied = t) },
      });
    });
    await p.route("**/*", (r) =>
      r.request().url().startsWith("http://127.0.0.1:3100/")
        ? r.continue()
        : r.abort(),
    );
    await p.goto("http://127.0.0.1:3100/");
    await p.waitForTimeout(550);
    await p.locator(".whats-link").click();
    const draft = p.locator(".chat-draft");
    await draft.waitFor();
    const u = new URL(await p.evaluate(() => window.opened));
    assert.equal(u.hostname, mobile ? "wa.me" : "web.whatsapp.com");
    assert.equal(
      mobile ? u.pathname.slice(1) : u.searchParams.get("phone"),
      "919512757485",
    );
    assert.equal(
      await draft.locator("textarea").inputValue(),
      u.searchParams.get("text"),
    );
    await draft.getByText("Copy message").click();
    assert.equal(
      await p.evaluate(() => window.copied),
      u.searchParams.get("text"),
    );
    await draft.locator(".close").click();
    await p.locator("header .btn").click();
    await p.locator(".stickyPanel a").first().click();
    await draft.waitFor();
    assert(
      (await draft.locator("textarea").inputValue()).includes("Ahmedabad"),
    );
    await p.keyboard.press("Escape");
    await p.locator("dialog[open] .fields").waitFor();
    console.log("PASS", u.hostname, "draft, number, copy and return to trip");
    await p.close();
  }
} finally {
  await b.close();
}
