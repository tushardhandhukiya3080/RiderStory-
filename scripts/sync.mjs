import { Client } from "pg";
const { DATABASE_URL, GSC_PROPERTY, GSC_TOKEN } = process.env;
if (!DATABASE_URL || !GSC_PROPERTY || !GSC_TOKEN) {
  console.log(
    "Integration Required — PostgreSQL, GSC_PROPERTY and a read-only GSC_TOKEN",
  );
  process.exit(0);
}
const day = (n) =>
  new Date(Date.now() - 86400000 * n).toISOString().slice(0, 10);
const db = new Client({
  connectionString: DATABASE_URL,
  ssl: { rejectUnauthorized: true },
});
await db.connect();
try {
  for (let n = 3; n <= Math.min(365, Number(process.env.GSC_DAYS || 5)); n++) {
    const d = day(n),
      rows = [];
    for (let i = 0; i < 2; i++) {
      const r = await fetch(
        "https://www.googleapis.com/webmasters/v3/sites/" +
          encodeURIComponent(GSC_PROPERTY) +
          "/searchAnalytics/query",
        {
          method: "POST",
          redirect: "error",
          headers: {
            Authorization: "Bearer " + GSC_TOKEN,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            startDate: d,
            endDate: d,
            type: "web",
            dimensions: ["query", "page"],
            rowLimit: 25000,
            startRow: i * 25000,
          }),
        },
      );
      if (!r.ok) throw Error("Search Console HTTP " + r.status);
      const data = await r.json();
      for (const {
        keys: [query, url],
        clicks,
        impressions,
        position,
      } of data.rows || []) {
        const u = new URL(url);
        if (
          u.hostname !== "ridersstory.com" ||
          u.search ||
          /^\/(admin|dashboard|api|login|booking|otp)\b/.test(u.pathname) ||
          /@|[0-9]{7}/.test(query)
        )
          continue;
        rows.push({
          term: query,
          page: u.pathname,
          clicks,
          impressions,
          pos: position,
        });
      }
      if (!data.rows || data.rows.length < 25000) break;
    }
    await db.query("begin");
    await db.query("delete from rental.seo_search where day=$1", [d]);
    await db.query(
      "insert into rental.seo_search select $1,term,page,clicks,impressions,pos from jsonb_to_recordset($2::jsonb) as t(term text,page text,clicks int,impressions int,pos real)",
      [d, JSON.stringify(rows)],
    );
    await db.query("commit");
    console.log(d, rows.length);
  }
} finally {
  await db.end();
}
