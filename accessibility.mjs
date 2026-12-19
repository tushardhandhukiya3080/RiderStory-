import { chromium } from "playwright-core";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ reducedMotion: "reduce" });
  await p.route("**/*", (r) =>
    r.request().url().startsWith("http://127.0.0.1:3100")
      ? r.continue()
      : r.abort(),
  );
  for (const slug of [
    "",
    "fleets/",
    "contact-us/",
    "about-us/",
    "hosting-program/",
    "blogs/",
    "self-drive-cars-anand/",
  ]) {
    await p.goto("http://127.0.0.1:3100/" + slug);
    await p.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
    await p.waitForTimeout(300);
    for (const width of [390, 1440]) {
      await p.setViewportSize({ width, height: 900 });
      const results = await p.evaluate(async () =>
        (
          await window.axe.run({
            runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
          })
        ).violations.map((v) => [v.id, v.nodes[0].target, v.nodes.length]),
      );
      console.log(slug || "home", width, JSON.stringify(results));
    }
  }
} finally {
  await browser.close();
}
