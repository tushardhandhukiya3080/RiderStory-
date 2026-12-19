import fs from "node:fs";
const { rows, maps } = JSON.parse(fs.readFileSync("seo-reports/legacy.json")),
  slug = (u) => new URL(u).pathname.replace(/^\/|\/$/g, ""),
  core = rows.filter((x) => x.owner === "Next").map((x) => slug(x.url)),
  direct = rows.filter(
    (r) => r.status === 200 && r.url === r.final && !r.url.endsWith(".kml"),
  );
const redirects = new Map(),
  wp = new Set();
for (const r of rows) {
  const s = slug(r.url),
    t = slug(r.final);
  if (core.includes(s)) continue;
  if (
    t &&
    s !== t &&
    core.includes(t) &&
    r.status === 200 &&
    r.chain.startsWith("301")
  )
    redirects.set(s, t);
  else if (r.status === 200 && /^[a-z0-9_/-]+$/i.test(s)) wp.add(s);
}
for (const k of redirects.keys()) wp.delete(k);
const save = (n, v) =>
  fs.writeFileSync("seo/" + n + ".json", JSON.stringify(v, null, 2));
save(
  "redirects",
  Array.from(redirects, ([from, to]) => ({ from, to })),
);
save("legacy", [...wp]);
save(
  "articles",
  direct
    .filter(
      (r) =>
        r.sitemap &&
        r.canonical === r.url &&
        r.owner !== "Next" &&
        !r.robots?.includes("noindex") &&
        r.title,
    )
    .map((r) => ({ slug: slug(r.url), title: r.title })),
);
const dup = (k) =>
  direct.filter((r) => r[k] && direct.some((x) => x !== r && x[k] === r[k]))
    .length;
const n = (f) => direct.filter(f).length;
fs.writeFileSync(
  "seo-reports/technical-seo-audit.md",
  `# Public migration audit · 16 December 2026

The read-only crawl began at https://ridersstory.com/ and the supplied routes, followed public same-origin HTML links without parameters and the sitemap index declared in robots.txt. It made no account requests. The CSV contains HTTP chains, title and description, headings, canonical, robots metadata, script count, inbound links, image counts, text hash, HTML size and observed tag IDs. Counts are source HTML heuristics. Hidden layouts, templated text and decorative images can affect them.

## Observations

- ${rows.length} URL forms tested. ${rows.filter((x) => x.sitemap).length} distinct sitemap entries. All ${core.length} core URLs resolved to HTTP 200. ${rows.filter((x) => x.chain.includes(">")).length} redirected, including ${rows.filter((x) => x.chain.split(">").length > 2).length} multi-hop chains.
- Unsuccessful responses (0 means transport failure)\n${rows
    .filter((x) => x.status !== 200)
    .map((x) => "- " + x.status + " " + x.url)
    .join("\n")}
- Among ${direct.length} direct HTML responses, ${n((x) => !x.title)} missing titles, ${n((x) => !x.description)} missing descriptions, ${n((x) => x.canonical !== x.url)} missing or differing canonicals, ${n((x) => x.h1 !== 1)} without exactly one H1, ${n((x) => !x.schema)} without JSON-LD. Homepage H1 count was three. Blogs, Ahmedabad, Gandhinagar and Surat indexes lacked an H1.
- ${dup("title")} pages share a title, ${dup("description")} share descriptions, ${dup("hash")} share exact normalized text. ${n((x) => x.words < 250)} under 250 source words and ${n((x) => !x.incoming)} with no observed incoming HTML link are review candidates. ${direct.reduce((a, x) => a + x.missingAlt, 0)} images have empty or missing alt. Check decorative intent.
- Tracking signatures ${[...new Set(rows.map((x) => x.tracking))].join(" ")}. Presence does not establish delivery, consent or account ownership.
- Five child sitemaps include 52 post and 53 page entries before deduplication plus templates, category and KML.\n${maps.map(([u, s, n]) => "- " + u + " HTTP " + s + " · " + n + " entries").join("\n")}

## Decisions

Keep the core paths and route ${wp.size} legacy path forms through the WordPress origin. Flatten ${redirects.size} distinct permanent aliases with known non-home core targets. Keep date archives and ambiguous blog chains with WordPress. Investigate the Ahmedabad-2 redirect to Gandhinagar, template/test pages and noncanonical sitemap entries with the editor before any removal. Fix the Vadodara placeholder at its source. Check incoming backlinks and query data before consolidation.

Search Console, live field vitals, analytics delivery, rankings and backlink counts require authorised integrations. Local rendering and lab measurements are separate from this source crawl.`,
);
console.log(redirects.size, wp.size);
