import fs from "node:fs";
import { Client } from "pg";
if (!process.env.DATABASE_URL)
  throw Error("Supply the approved staging database");
const db = new Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: true },
});
await db.connect();
try {
  const list = JSON.parse(fs.readFileSync("seo/redirects.json"));
  const rows = (
    await db.query(
      "select key,data from rental.seo_records where collection='redirect'",
    )
  ).rows;
  const targets = new Set(
    (
      await db.query("select slug from rental.seo_pages where live is not null")
    ).rows.map((x) => x.slug),
  );
  for (const r of JSON.parse(
    fs.readFileSync("seo-reports/legacy.json"),
  ).rows.filter((r) => r.owner === "Next"))
    targets.add(new URL(r.url).pathname.slice(1, -1));
  const legacy = JSON.parse(fs.readFileSync("seo/legacy.json"));
  for (const { key: from, data: to } of rows) {
    if (
      !/^[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(from) ||
      legacy.includes(from) ||
      targets.has(from) ||
      !targets.has(to) ||
      /^(admin|api|dashboard|login|otp|booking|search)(\/|$)/.test(from)
    )
      throw Error("Invalid mapping " + from);
    if (!list.some((x) => x.from === from)) list.push({ from, to });
  }
  fs.writeFileSync(
    "seo-reports/proposed-redirects.json",
    JSON.stringify(list, null, 2),
  );
} finally {
  await db.end();
}
