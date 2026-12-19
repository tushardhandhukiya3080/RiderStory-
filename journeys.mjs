import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
const url = "http://127.0.0.1:3100";
const errors = [];
try {
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(4000);
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("**/*", (r) =>
    r.request().url().startsWith(url) ? r.continue() : r.abort(),
  );
  const links = async () => {
    for (const href of await p
      .locator("a[href^='https://wa.me/']")
      .evaluateAll((ls) => ls.map((a) => a.href))) {
      const u = new URL(href);
      assert.match(u.pathname, /^\/91(9512757485|6355682804|9327187245)$/);
      assert(u.searchParams.get("text")?.includes("Rider"));
    }
  };
  const xml = await (await fetch(url + "/sitemap.xml")).text();
  for (const [, path] of xml.matchAll(
    /<loc>https:\/\/ridersstory.com(.*?)<\/loc>/g,
  )) {
    await p.goto(url + path);
    await p.waitForTimeout(160);
    await links();
    for (const width of [320, 390, 768, 961, 1024, 1440]) {
      await p.setViewportSize({ width, height: 880 });
      const over = await p.evaluate(() => document.documentElement.scrollWidth);
      if (over > width) errors.push([path, width, over]);
    }
  }
  await p.goto(url + "/");
  await p.waitForTimeout(500);
  await p.locator("header .btn").click();
  await p.locator("dialog select").first().selectOption("Vadodara");
  await p.locator("dialog input").first().fill("2031-03-11T14:30");
  await p.locator("dialog input").last().fill("2031-03-13T15:00");
  await p.locator("dialog select").last().selectOption("7");
  await links();
  await p.locator("dialog .btn").click();
  assert.equal(await p.locator("dialog .choice").count(), 6);
  await p.locator("dialog .choice").first().click();
  assert((await p.locator("dialog").innerText()).includes("2d 30m"));
  await p.keyboard.press("Escape");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.locator(".bottom button").click();
  await p.locator("dialog .close").click();
  await p.locator(".ending button").click();
  await p.keyboard.press("Escape");
  await p.locator("article .btn").first().click();
  await p.getByLabel("Photo 2").click();
  await links();
  await p.keyboard.press("Escape");
  await p.locator("#arrive .tabs button").last().click();
  await links();
  await p.goto(url + "/contact-us/");
  for (let i = 0; i < 4; i++) {
    await p.locator(".tabs button").nth(i).click();
    await links();
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS all routes, WhatsApp URL validation, booking CTAs, vehicle gallery, branches and trip summary",
  );
} finally {
  await b.close();
}
