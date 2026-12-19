import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(5000);
  p.setDefaultNavigationTimeout(45000);
  const base = "http://127.0.0.1:3100";
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("response", (r) => {
    if (r.status() >= 400 && r.url().startsWith(base)) errors.push(r.url());
  });
  await p.route("**/*", (r) =>
    r.request().url().startsWith(base) ? r.continue() : r.abort(),
  );
  for (const slug of [
    "",
    "fleets",
    "hosting-program",
    "contact-us",
    "about-us",
    "blogs",
    "self-drive-cars-gandhinagar",
    "surat-airport",
    "car-rental-in-anand-railway-station",
  ]) {
    await p.goto(base + "/" + slug + (slug ? "/" : ""));
    await p.waitForTimeout(270);
    assert.equal(await p.locator("h1").count(), 1);
    assert.equal(
      await p.locator('header a[href="tel:+919512757485"]').count(),
      1,
    );
    for (const w of [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920]) {
      await p.setViewportSize({ width: w, height: 900 });
      let x = await p.evaluate(() => document.documentElement.scrollWidth);
      if (x > w) errors.push([slug, w, x]);
    }
    if (slug === "fleets") {
      while (await p.getByText("Load more", { exact: true }).isVisible())
        await p.getByText("Load more", { exact: true }).click();
      assert.equal(await p.locator("article").count(), 31);
      await p.locator("aside select").last().selectOption("7");
      await p.waitForTimeout(120);
      assert.equal(await p.locator("article").count(), 6);
      await p.locator(".tools select").selectOption("Name");
      await p.setViewportSize({ width: 1280, height: 900 });
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(300);
      await p.screenshot({ path: "qa-fleet.jpg" });
    }
    const images = await p
      .locator("img")
      .evaluateAll((ls) => ls.map((l) => l.getAttribute("src")));
    for (const img of images) assert(fs.existsSync("public" + img), img);
    console.log(slug || "home", images.length);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
