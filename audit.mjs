import { chromium } from "playwright-core";
import lighthouse from "lighthouse";
import fs from "node:fs";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--remote-debugging-port=9444"],
});
try {
  const { lhr } = await lighthouse("http://127.0.0.1:3100/", {
    port: 9444,
    onlyCategories: ["accessibility", "performance", "seo"],
  });
  fs.mkdirSync("research", { recursive: true });
  fs.writeFileSync("research/report.json", JSON.stringify(lhr));
  console.log(
    Object.values(lhr.categories).map((c) => [c.title, c.score]),
    lhr.audits["largest-contentful-paint"].displayValue,
    lhr.audits["cumulative-layout-shift"].displayValue,
  );
} finally {
  await browser.close();
}
