import { load } from "cheerio";
import fs from "node:fs";
const json = (p) => JSON.parse(fs.readFileSync(p)),
  root = "https://ridersstory.com",
  base = process.env.SEO_BASE || "http://127.0.0.1:3100",
  dir = "seo-reports/";
const aliases = json("seo/redirects.json"),
  legacy = json("seo/legacy.json"),
  fleet = json("catalog.json"),
  core = json(dir + "legacy.json")
    .rows.filter((x) => x.owner === "Next")
    .map((x) => new URL(x.url).pathname);
const failures = [],
  report = [],
  titles = new Set(),
  descriptions = new Set(),
  seen = new Map(),
  incoming = new Set(),
  links = new Set();
const check = (ok, why) => {
  if (!ok) failures.push(why);
};
const get = async (path) => {
  const start = performance.now(),
    r = await fetch(base + path, {
      redirect: "manual",
      headers: { "User-Agent": "Mozilla/5.0" },
    });
  const html = await r.text();
  return { r, html, ms: Math.round(performance.now() - start), $: load(html) };
};
const xml = async (path) => {
  const { r, html } = await get(path);
  check(
    r.status === 200 && r.headers.get("content-type")?.includes("xml"),
    path + " invalid XML response",
  );
  return load(html, { xml: true })("loc")
    .map((i, e) => e.children[0].data)
    .get();
};
const urls = [];
for (const index of await xml("/sitemap.xml")) {
  check(index.startsWith(root + "/sitemaps/"), "Bad child " + index);
  urls.push(...(await xml(new URL(index).pathname)));
}
for (const path of core)
  check(urls.includes(root + path), "Missing sitemap entry " + path);
check(new Set(urls).size === urls.length, "Duplicate sitemap URL");
for (const u of urls) {
  const path = new URL(u).pathname,
    { r, $, ms, html } = await get(path);
  check(
    u === root + path &&
      !/^\/(admin|api|dashboard|login|otp|search|booking)\b/.test(path),
    "Private or parameterized URL " + path,
  );
  const meta = (k) => $('head meta[name="' + k + '"]').attr("content"),
    title = $("title").text(),
    description = meta("description"),
    canonical = $("link[rel=canonical]").attr("href");
  const test = (ok, why) => check(ok, path + " " + why);
  test(r.status === 200, "HTTP " + r.status);
  test(
    !/noindex/i.test((meta("robots") || "") + r.headers.get("x-robots-tag")),
    "unexpected noindex",
  );
  test(
    $("title").length === 1 && title && !titles.has(title),
    "missing or duplicate title",
  );
  titles.add(title);
  test(
    description && !descriptions.has(description),
    "missing or duplicate description",
  );
  descriptions.add(description);
  test(
    canonical === u && $("link[rel=canonical]").length === 1,
    "canonical conflict " + canonical,
  );
  test(
    $("h1").length === 1 && $("main").text().length > 150,
    "critical HTML or H1 missing",
  );
  test(!$("dialog[open]").length, "blocking dialog");
  test(
    meta("twitter:card") && $('meta[property="og:image"]').length,
    "missing social metadata",
  );
  const nodes = $('script[type="application/ld+json"]');
  test(nodes.length === 1, "missing or duplicate structured data");
  nodes.each((i, e) => {
    try {
      const graph = JSON.parse($(e).text())["@graph"];
      test(
        graph.some((g) => g["@type"] === "WebPage" && g.url === u),
        "invalid page schema",
      );
      for (const g of graph) {
        if (g["@type"] === "ItemList")
          for (const it of g.itemListElement)
            test(
              fleet.some((x) => x.name === it.item.name),
              "unknown vehicle",
            );
        if (g["@type"] === "Service" && typeof g.areaServed === "string")
          test(
            ["Ahmedabad", "Vadodara", "Anand", "Surat", "Gandhinagar"].includes(
              g.areaServed,
            ),
            "unsupported city",
          );
      }
    } catch {
      test(false, "invalid JSON-LD");
    }
  });
  test(
    !/rs-member|rs-staff|[\w.-]+@(?!ridersstory\.com)|(?:RS|CU|LD)-[A-F0-9]{16}/i.test(
      [title, description, nodes.text()].join(" "),
    ),
    "sensitive metadata",
  );
  const langs = $("link[hreflang]")
    .toArray()
    .map((e) => $(e).attr("href"));
  seen.set(u, langs);
  test(langs.includes(u), "missing self language");
  $("a[href]").each((_, e) => {
    const href = $(e).attr("href");
    if (!href.startsWith("/")) return;
    const target = new URL(href, root).pathname;
    if (target !== path) incoming.add(target);
    links.add(target);
  });
  $("img[src]").each((_, e) => {
    const src = $(e).attr("src");
    if (src.startsWith("/") && !src.includes("_next/"))
      test(fs.existsSync("public" + src), "missing image " + src);
  });
  report.push({
    path,
    title,
    ms,
    bytes: Buffer.byteLength(html),
    links: $("a").length,
  });
}
for (const [u, alts] of seen) {
  for (const alt of alts)
    check(seen.get(alt)?.includes(u), u + " language conflict " + alt);
  if (u !== root + "/") check(incoming.has(new URL(u).pathname), "Orphan " + u);
}
for (const link of links)
  if (!seen.has(root + link) && !legacy.includes(link.slice(1, -1)))
    check(false, "Broken link " + link);
for (const a of aliases) {
  const { r } = await get("/" + a.from + "/");
  check(
    r.status === 301 &&
      new URL(r.headers.get("location") || "/", base).pathname ===
        "/" + a.to + "/" &&
      seen.has(root + "/" + a.to + "/"),
    "Bad redirect " + a.from,
  );
}
for (const path of ["/admin/", "/dashboard/", "/fleets/?type=SUV"]) {
  const { r, $ } = await get(path);
  check(
    /noindex/.test(
      r.headers.get("x-robots-tag") ||
        $("meta[name=robots]").attr("content") ||
        "",
    ),
    "Missing exclusion " + path,
  );
}
for (const p of ["/no-such-rental-inventory-xyz/", "/sitemaps/invalid.xml"])
  check((await get(p)).r.status === 404, "Wrong 404 " + p);
const summary = {
  time: new Date().toISOString(),
  pages: report.length,
  redirects: aliases.length,
  links: links.size,
  broken: failures.filter((x) => x.includes("Broken link")).length,
  failures,
};
fs.writeFileSync(dir + "health.json", JSON.stringify(summary, null, 2));
fs.writeFileSync(
  dir + "validation.md",
  "# Local SEO validation\n\n" +
    summary.time +
    " · " +
    report.length +
    " pages · " +
    aliases.length +
    " aliases · " +
    failures.length +
    " failures\n\n" +
    failures.join("\n\n") +
    "\n\n| Page | HTTP retrieval ms | HTML bytes | Links |\n|---|---:|---:|---:|\n" +
    report
      .map((x) => "| " + [x.path, x.ms, x.bytes, x.links].join(" | ") + " |")
      .join("\n"),
);
console.log(summary);
if (failures.length) process.exitCode = 1;
