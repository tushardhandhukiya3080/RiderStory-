import { chromium } from "playwright-core";
import sharp from "sharp";
import fs from "node:fs";
const dir = process.argv[2] || "review";
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
await Promise.all(
  [390, 768, 1440].map(async (width) => {
    const page = await browser.newPage({
      viewport: { width, height: width === 390 ? 844 : 960 },
      reducedMotion: "reduce",
    });
    await page.goto("http://127.0.0.1:3100/");
    await page.evaluate(async () => {
      document.querySelectorAll("img").forEach((i) => (i.loading = "eager"));
      await document.fonts.ready;
      await Promise.all([...document.images].map((img) => img.decode()));
    });
    await page.waitForTimeout(500);
    const save = async (n, fullPage = false, w = 820) => {
      let b = await page.screenshot({ fullPage });
      await sharp(b)
        .resize({ width: Math.min(width, w) })
        .jpeg({ quality: 85 })
        .toFile(dir + "/" + width + n + ".jpg");
    };
    await page.screenshot({ path: dir + "/" + width + ".jpg", quality: 92 });
    await save("hero");
    await save("full", true, width === 390 ? 85 : 205);
    await page.goto("http://127.0.0.1:3100/fleets/");
    await page.waitForTimeout(500);
    await save("fleet");
    await page.locator("article button").first().click();
    await page.waitForTimeout(350);
    await save("detail");
    await page.close();
  }),
);
await browser.close();
