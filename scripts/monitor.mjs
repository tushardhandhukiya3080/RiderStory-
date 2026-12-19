import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { Client } from "pg";
const run = spawnSync(process.execPath, ["scripts/check.mjs"], {
  stdio: "inherit",
  timeout: 300000,
});
const dir = "seo-reports/",
  read = (p, fallback) =>
    fs.existsSync(dir + p) ? JSON.parse(fs.readFileSync(dir + p)) : fallback;
const health = read("health.json", {}),
  lab = read("lab.json", []),
  limits = JSON.parse(fs.readFileSync("seo/thresholds.json")),
  previous = read("monitor-latest.json", {});
const alerts = [...(health.failures || [])],
  date = new Date().toISOString().slice(0, 10);
if (run.status !== 0)
  alerts.push("SEO validation failed or service unavailable");
for (const r of lab)
  if (
    r.LCP > limits.lcpMs ||
    r.CLS > limits.cls ||
    r.performance < limits.performance
  )
    alerts.push(r.formFactor + " performance review required");
const summary = {
  date,
  health,
  lab,
  alerts,
  search: "Integration Required",
  traffic: "Integration Required",
};
if (process.env.DATABASE_URL) {
  const db = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: true },
  });
  await db.connect();
  try {
    summary.search = (
      await db.query(
        "select sum(impressions) as impressions,sum(clicks) as clicks from rental.seo_search where day between current_date-30 and current_date-3",
      )
    ).rows[0];
    if (!summary.search.impressions) summary.search = "Integration Required";
    summary.traffic = (
      await db.query(
        "with first_touch as (select distinct on(visitor) visitor,created,source,medium from rental.events where event='landing' order by visitor,created),organic as (select * from first_touch where medium='organic' or (coalesce(medium,'')='' and source ~* '(^|[.])(bing|google|duckduckgo|yahoo)[.]')) select count(distinct o.visitor) filter(where o.created>=now()-interval '7 days')::int as visitors,count(distinct o.visitor) filter(where o.created between now()-interval '14 days' and now()-interval '7 days')::int as prior,count(l.id) filter(where l.created>=now()-interval '7 days')::int as leads,count(l.id) filter(where l.created>=now()-interval '30 days')::int as leads30 from organic o left join rental.leads l using(visitor)",
      )
    ).rows[0];
    if (
      summary.traffic.prior >= limits.minimumSessions &&
      summary.traffic.visitors < summary.traffic.prior * (1 - limits.decline)
    )
      alerts.push("Week-on-week organic decline");
    summary.stale = (
      await db.query(
        "select slug from rental.seo_pages where live is not null and (live->>'reviewed')::date < current_date-$1::int",
        [limits.reviewDays],
      )
    ).rows;
  } finally {
    await db.end();
  }
}
const signals = read("gateway-signals.json", null);
if (signals) {
  summary.signals = signals;
  if (
    signals.errors404 >
    Math.max(limits.errors404, 2 * (previous.signals?.errors404 || 0))
  )
    alerts.push("404 increase");
  if (signals.indexingErrors > limits.indexingErrors)
    alerts.push("Indexing errors");
}
const save = (name) =>
  fs.writeFileSync(dir + name + ".json", JSON.stringify(summary, null, 2));
save("monitor-latest");
save("daily-" + date);
if (new Date().getUTCDay() === 1 || process.argv.includes("--weekly"))
  save("weekly-" + date);
if (date.endsWith("-01") || process.argv.includes("--monthly"))
  save("monthly-" + date.slice(0, 7));
if (alerts.length) {
  console.error(alerts);
  process.exitCode = 1;
}
