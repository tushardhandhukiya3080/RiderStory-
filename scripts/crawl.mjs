import { load } from "cheerio";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs";
import { createHash } from "node:crypto";
const origin = "https://ridersstory.com",
  base = origin + "/",
  core = [
    "",
    "about-us",
    "fleets",
    "hosting-program",
    "contact-us",
    "blogs",
    "self-drive-cars-ahmedabad",
    "self-drive-cars-gandhinagar",
    "self-drive-cars-vadodara",
    "self-drive-cars-surat",
    "self-drive-cars-anand",
    "self-car-rental-in-ahmedabad-airport-riders-story",
    "car-rental-in-vadodara-airport",
    "surat-airport",
    "ahmedabad-railway-station-kalupur",
    "car-rental-in-gandhinagar-railway-station",
    "vadodara-railway-station",
    "car-rental-in-surat-railway-station",
    "car-rental-in-anand-railway-station",
  ].map((x) => base + x + (x ? "/" : "")),
  dir = "seo-reports/";
fs.mkdirSync(dir, { recursive: true });
const all = new Set(core),
  sitemap = new Set(),
  rows = [],
  maps = [];
async function fetchPage(u) {
  try {
    const { stdout } = await promisify(execFile)(
      "curl.exe",
      ["--compressed", "-sS", "--max-time", "20", "-w", "\n%{http_code}", u],
      { maxBuffer: 8000000 },
    );
    return [stdout.slice(0, -4), +stdout.slice(-3)];
  } catch {
    return ["", 0];
  }
}
const robots = await fetchPage(base + "robots.txt");
fs.writeFileSync(dir + "legacy-robots.txt", robots[0]);
async function xml(url) {
  const [html, status] = await fetchPage(url),
    $ = load(html, { xml: true });
  maps.push([url, status, $("url>loc").length]);
  for (const el of $("sitemap>loc").toArray()) {
    const link = $(el).text();
    if (link.startsWith(base) && !maps.some((m) => m[0] === link))
      await xml(link);
  }
  $("url>loc").each((_, e) => {
    const u = $(e).text();
    if (u.startsWith(base)) {
      all.add(u);
      sitemap.add(u);
    }
  });
}
await xml(base + "sitemap_index.xml");
console.log(maps, all.size);
const normalize = (href, u) => {
  try {
    let x = new URL(href, u);
    if (
      x.origin === origin &&
      !x.search &&
      !/^\/(wp-|feed|author\/.*feed)|\.[a-z0-9]{2,6}$/i.test(x.pathname)
    )
      return origin + x.pathname;
  } catch {}
};
async function read(u) {
  let url = u,
    html,
    status,
    chain = [];
  for (let i = 0; i < 5; i++) {
    [html, status] = await fetchPage(url);
    chain.push(status);
    if (status < 300 || status > 399) break;
    const { stdout } = await promisify(execFile)("curl.exe", [
      "-s",
      "-o",
      "NUL",
      "--max-time",
      "15",
      "-w",
      "%{redirect_url}",
      url,
    ]).catch(() => ({ stdout: "" }));
    if (!stdout.startsWith(base)) break;
    url = stdout;
  }
  const $ = load(html),
    links = [
      ...new Set(
        $("a[href]")
          .toArray()
          .map((e) => normalize($(e).attr("href"), url))
          .filter(Boolean),
      ),
    ];
  const row = {
    url: u,
    chain: chain.join(">"),
    final: url,
    status,
    sitemap: sitemap.has(u),
    title: $("title").first().text().trim(),
    description: $("meta[name=description]").attr("content"),
    canonical: $("link[rel=canonical]").attr("href"),
    robots: $("meta[name=robots]").attr("content"),
    h1: $("h1").length,
    h2: $("h2").length,
    heading: $("h1").first().text().trim(),
    schema: $('script[type="application/ld+json"]').length,
    images: $("img").length,
    missingAlt: $('img:not([alt]),img[alt=""]').length,
    tracking: [
      ...new Set(html.match(/\b(?:GTM-|G-|AW-|UA-)[A-Z0-9-]{5,16}\b/g)),
    ].join(" "),
    bytes: Buffer.byteLength(html),
    links,
  };
  $("script,style,header,footer,nav,noscript").remove();
  const body = $("body").text().trim().replace(/\s+/g, " ");
  row.words = body.split(" ").length;
  row.hash = createHash("sha256").update(body).digest("hex").slice(0, 16);
  rows.push(row);
  if (status === 200) links.forEach((l) => all.add(l));
}
for (let i = 0; i < all.size && i < 500; i += 3) {
  await Promise.all([...all].slice(i, i + 3).map(read));
  await new Promise((r) => setTimeout(r, 300));
}
rows.sort((a, b) => a.url.localeCompare(b.url));
for (const r of rows) {
  r.incoming = rows.filter((x) => x !== r && x.links.includes(r.url)).length;
  r.owner = core.includes(r.url) ? "Next" : "WordPress";
  r.links = r.links.join(" ");
}
function csv(file, rows) {
  fs.writeFileSync(
    dir + file + ".csv",
    rows
      .map((row) =>
        row
          .map((x) => '"' + String(x ?? "").replaceAll('"', '""') + '"')
          .join(","),
      )
      .join("\n"),
  );
}
csv("existing-url-inventory", [
  Object.keys(rows[0]),
  ...rows.map(Object.values),
]);
csv("redirect-mapping", [
  ["From", "To", "Action", "Observed"],
  ...rows.map((r) => [
    r.url,
    r.final,
    r.status !== 200
      ? "Check manually"
      : r.url !== r.final
        ? "Preserve observed redirect"
        : "Keep " + r.owner,
    r.chain,
  ]),
]);
fs.writeFileSync(dir + "legacy.json", JSON.stringify({ maps, rows }, null, 2));
console.log(
  rows.length,
  rows.filter((r) => r.status !== 200).map((r) => r.url),
);
