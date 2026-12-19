import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const url = "http://127.0.0.1:3100";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  await page.route("**/*", (r) =>
    r.request().url().startsWith(url) ? r.continue() : r.abort(),
  );
  page.on("pageerror", (e) => console.error(e.message));
  await page.goto(url);
  await page.waitForTimeout(550);
  for (const width of [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 920 });
    await page.waitForTimeout(130);
    console.log(
      width,
      await page.evaluate(() => document.documentElement.scrollWidth),
    );
    if ([390, 1440, 1024, 1920].includes(width))
      await page.screenshot({ path: "qa-" + width + ".jpg", quality: 82 });
  }
  const click = (t) => page.getByText(t, { exact: true }).first().click();
  await click("Locations");
  assert(await page.locator(".mega").isVisible());
  await click("Locations");
  await click("Find Cars");
  assert(await page.locator("p[role=alert]").isVisible());
  await page.locator(".fields select").first().selectOption("Surat");
  await page.locator(".fields input").first().fill("2030-01-02T10:00");
  await page.locator(".fields input").last().fill("2030-01-01T10:00");
  await click("Find Cars");
  assert(await page.locator("p[role=alert]").isVisible());
  await page.locator(".fields input").last().fill("2030-01-03T10:00");
  await click("Find Cars");
  await page.waitForURL("**/fleets/");
  await page.waitForTimeout(550);
  await page.locator("aside input").fill("creta");
  await page.waitForTimeout(250);
  assert.equal(await page.locator("article").count(), 2);
  await click("View Details");
  await click("Request Booking");
  await page.locator(".choice").first().click();
  const lead = page.locator(".lead").last();
  await lead.locator("[name=Name]").fill("Test User");
  await lead.locator("[name=Mobile]").fill("123");
  await lead.locator("[type=checkbox]").check();
  await click("Continue to WhatsApp");
  await page.getByText(/valid mobile/).waitFor();
  await page.evaluate(() => {
    window.open = (u) => (window.testURL = u);
  });
  await lead.locator("[name=Mobile]").fill("9999999999");
  await click("Continue to WhatsApp");
  await page.locator(".chat-draft .close").click();
  const msg = decodeURIComponent(await page.evaluate(() => window.testURL));
  assert(msg.includes("Surat") && msg.includes("Creta") && msg.includes("1d"));
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByLabel("Menu", { exact: true }).click();
  await page.locator("nav.opened").waitFor();
  await page.getByLabel("Menu", { exact: true }).click();
  await page.locator(".tools button").click();
  await page.locator("dialog[open]").waitFor();
  await page.keyboard.press("Escape");
  for (const path of ["hosting-program", "contact-us"]) {
    await page.goto(url + "/" + path + "/");
    await page.waitForTimeout(400);
    if (path === "contact-us")
      await page.locator(".tabs button").last().click();
    await page.evaluate(() => {
      window.open = (u) => (window.testURL = u);
    });
    await page.locator("[name=Name]").fill("Test User");
    await page.locator("[name=Mobile]").fill("9999999999");
    if (path === "hosting-program")
      for (const [n, v] of Object.entries({
        City: "Surat",
        "Vehicle brand": "BMW",
        "Vehicle model": "X1",
        "Manufacturing year": "2022",
      }))
        await page.locator('[name="' + n + '"]').fill(v);
    console.log(path);
    await page.locator("[type=checkbox]").scrollIntoViewIfNeeded();
    await page.waitForTimeout(350);
    await page.screenshot({ path: "qa-" + path + ".jpg" });
    await page.locator("[type=checkbox]").check();
    await click("Continue to WhatsApp");
    assert(
      decodeURIComponent(await page.evaluate(() => window.testURL)).includes(
        "Surat",
      ),
    );
  }
  const xml = await (await fetch(url + "/sitemap.xml")).text();
  for (const [, p] of xml.matchAll(
    /<loc>https:\/\/ridersstory.com(.*?)<\/loc>/g,
  ))
    assert.equal((await fetch(url + p)).status, 200, p);
  console.log("PASS", xml.match(/<loc>/g)?.length);
} finally {
  await browser.close();
}
