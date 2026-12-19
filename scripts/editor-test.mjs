import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
import crypto from "node:crypto";
const dir = process.env.RIDER_DATA_DIR;
assert(/^\.private\/qa[0-9]+$/.test(dir));
const base = "http://127.0.0.1:3100",
  key = crypto.randomBytes(32).toString("hex");
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(
  dir + "/staff.json",
  JSON.stringify([
    {
      name: "operator",
      role: "admin",
      hash: crypto.createHash("sha256").update(key).digest("hex"),
    },
  ]),
);
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage();
  p.setDefaultTimeout(14000);
  p.on("pageerror", (e) => console.log(e.message));
  async function req(action, data = {}, ok = true) {
    const r = await p.request.post(base + "/api/crm/", {
      headers: { origin: base },
      data: { action, ...data },
    });
    const d = await r.json();
    assert.equal(r.ok(), ok, d.error || action);
    return d;
  }
  await req("staffSEO", {}, false);
  await req("staffLogin", { key });
  await p.goto(base + "/admin/");
  await p.locator('aside button:has-text("SEO Dashboard")').click();
  await p.locator('[aria-label="SEO tools"]').selectOption("1");
  await p.locator('h3:has-text("1441")').waitFor();
  const download = p.waitForEvent("download");
  await p.locator('button:has-text("Excel")').last().click();
  assert((await download).suggestedFilename().endsWith("xlsx"));
  await p.locator('[aria-label="SEO tools"]').selectOption("2");
  await p.locator('button:has-text("New page")').click();
  await p.locator("[name=slug]").waitFor();
  for (const width of [390, 768, 1440]) {
    await p.setViewportSize({ width, height: 900 });
    await p.screenshot({ path: "crm-review/seo" + width + ".jpg" });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  const slug = "road-trips/qa-" + Date.now(),
    page = {
      slug,
      kind: "guide",
      lang: "en",
      h1: "QA sample guide",
      title: "Temporary content quality fixture",
      description:
        "Isolated staging example for verification of the editorial publication process.",
      city: "",
      image: "/river1440.webp",
      intro:
        "This record exists only in a disposable test database for the automated publishing test.",
      body: Array.from({ length: 90 }, () =>
        crypto.randomBytes(6).toString("hex"),
      ).join(" "),
      local: "",
      cta: "Plan a drive",
      author: "Test editor",
      cluster: slug,
      source: "https://example.test/",
      verified: true,
      available: false,
      human: true,
      links: ["fleets"],
      vehicles: [],
      faq: [],
    };
  const get = async (url) =>
    p.request.get(base + url, { headers: { "user-agent": "Googlebot" } });
  const post = (stage, version, ok = true) =>
    req("staffSEOPage", { stage, page, version }, ok);
  await post("Published", 0, false);
  for (const [i, stage] of [
    "Draft",
    "Content Required",
    "Business Verification",
    "SEO Review",
    "Approved",
  ].entries())
    await post(stage, i);
  assert.equal((await get("/" + slug + "/")).status(), 404);
  await post("Published", 5);
  assert.equal((await get("/" + slug + "/")).status(), 200);
  assert(
    (await (await get("/sitemaps/travel-guides.xml")).text()).includes(slug),
  );
  await post("Archived", 6);
  assert.equal((await get("/" + slug + "/")).status(), 404);
  console.log(
    "Admin permissions, Excel, responsive editor, approval, publish, sitemap and archive PASS",
  );
} finally {
  await b.close();
}
