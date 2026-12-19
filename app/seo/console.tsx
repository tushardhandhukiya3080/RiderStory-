"use client";
import { useState, useEffect } from "react";
import { api, issue } from "../client";
import { kinds, stages, group } from "./business";
import { graph } from "./graph";
import { cities } from "../data";
const menus = [
  "SEO Dashboard",
  "Keyword Manager",
  "Landing Page Manager",
  "City SEO",
  "Vehicle SEO",
  "Category SEO",
  "Blog Manager",
  "Content Calendar",
  "Metadata Manager",
  "Schema Manager",
  "Redirect Manager",
  "Internal Linking",
  "Sitemap Manager",
  "Technical Audit",
  "Search Console",
  "Organic Leads",
  "SEO Reports",
  "Local evidence",
];
const initial = {
  slug: "",
  kind: "vehicle",
  lang: "en",
  h1: "",
  title: "",
  description: "",
  city: "",
  intro: "",
  body: "",
  cluster: "",
  local: "",
  author: "",
  image: "/river1440.webp",
  vehicles: [],
  faq: [],
  links: [],
  cta: "",
  verified: false,
  human: false,
  available: false,
  source: "",
};
const day = (s: string) =>
  new Date(new Date(s).getTime() + 19800000).toISOString().slice(0, 10);
const attr = (e: any) => {
  const s = (e.source || "").toLowerCase(),
    m = (e.medium || "").toLowerCase();
  return /cpc|paid|display|ppc/.test(m)
    ? "Paid"
    : /gbp|business.profile|google.maps/.test(s + " " + m + " " + e.campaign)
      ? "Business Profile"
      : m === "organic" ||
          (!m && /(^|\.)(google|bing|yahoo|duckduckgo)\./.test(s))
        ? "Organic"
        : /social|instagram|facebook|linkedin/.test(s + " " + m)
          ? "Social"
          : !s || s === "direct"
            ? "Direct"
            : "Referral";
};
function totals(rows: any[], key: string) {
  const map = new Map<string, number>();
  for (const r of rows)
    map.set(r[key] || "/", (map.get(r[key] || "/") || 0) + 1);
  return Array.from(map, ([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);
}
const text = (v: any) =>
  typeof v === "object" && v !== null ? JSON.stringify(v) : String(v ?? "");
function Grid({ rows, title }: { rows: any[]; title: string }) {
  const [query, search] = useState(""),
    [index, set] = useState(0);
  const data = rows.filter((x) =>
      JSON.stringify(x).toLowerCase().includes(query.toLowerCase()),
    ),
    keys = Object.keys(data[0] || {});
  async function download(excel: boolean) {
    await api("staffSEOExport", { report: title + (excel ? " XLSX" : " CSV") });
    const table = [keys, ...data.map((r) => keys.map((k) => text(r[k])))];
    let file: Blob;
    if (excel) {
      const { Workbook } = await import("exceljs");
      const w = new Workbook();
      w.addWorksheet("Report").addRows(table);
      file = new Blob([(await w.xlsx.writeBuffer()) as ArrayBuffer]);
    } else
      file = new Blob([
        table
          .map((r) =>
            r
              .map(
                (s) =>
                  '"' +
                  (/^[\s]*[+@=-]/.test(s) ? "'" : "") +
                  s.replaceAll('"', '""') +
                  '"',
              )
              .join(","),
          )
          .join("\r\n"),
      ]);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = title + (excel ? ".xlsx" : ".csv");
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  return (
    <>
      <h3>
        {title} · {data.length}
      </h3>
      <div className="seo-controls">
        <input
          aria-label={"Filter " + title}
          placeholder="Filter rows"
          value={query}
          onChange={(e) => {
            search(e.target.value);
            set(0);
          }}
        />
        <button disabled={!data.length} onClick={() => download(false)}>
          CSV ↓
        </button>
        <button disabled={!data.length} onClick={() => download(true)}>
          Excel ↓
        </button>
        <button disabled={!index} onClick={() => set(index - 1)}>
          Previous
        </button>
        <button
          disabled={data.length <= (index + 1) * 25}
          onClick={() => set(index + 1)}
        >
          Next
        </button>
      </div>
      {!!data.length && (
        <div className="records">
          <table>
            <thead>
              <tr>
                {keys.map((k) => (
                  <th key={k}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.slice(index * 25, index * 25 + 25).map((r, i) => (
                <tr key={i}>
                  {keys.map((k) => (
                    <td key={k}>{text(r[k])}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
export default function SEO({ data: d }: any) {
  const [s, update] = useState<any>(),
    [n, tab] = useState(0),
    [msg, tell] = useState(""),
    [p, edit] = useState<any>(initial),
    [stage, set] = useState("Draft"),
    [range, span] = useState("28"),
    [from, start] = useState(""),
    [to, end] = useState(""),
    [busy, wait] = useState(false);
  async function reload() {
    update(await api("staffSEO"));
  }
  useEffect(() => {
    reload().catch((e) => tell(issue(e)));
  }, []);
  if (!s) return <p>{msg || "Loading editorial records…"}</p>;
  const since =
    range === "custom"
      ? from
      : day(new Date(Date.now() - (+range - 1) * 86400000).toISOString());
  const date = (v: string) =>
    day(v) >= since && (range !== "custom" || !to || day(v) <= to);
  const sessions = new Map<string, any>();
  for (const e of s.traffic)
    if (!sessions.has(e.visitor))
      sessions.set(e.visitor, { ...e, channel: attr(e) });
  const traffic = Array.from(sessions.values()).filter((x) => date(x.created)),
    organic = traffic.filter((x) => x.channel === "Organic");
  const leads = d.leads
    .filter(
      (l: any) =>
        date(l.created) && sessions.get(l.visitor)?.channel === "Organic",
    )
    .map((l: any) => ({
      reference: l.id,
      landing: sessions.get(l.visitor).page,
      city: l.city,
      car: l.car,
      booking: l.booking,
      status:
        d.bookings.find((b: any) => b.id === l.booking)?.status || l.status,
      date: day(l.created),
    }));
  const g = s.search.filter((x: any) => date(x.day)),
    sum = (key: string) =>
      g.reduce((v: number, r: any) => v + Number(r[key]), 0),
    imp = sum("impressions"),
    clicks = sum("clicks"),
    na = "Integration Required";
  const metrics: any = {
    "Organic visitors": organic.length,
    Impressions: g.length ? imp : na,
    Clicks: g.length ? clicks : na,
    "Average position": imp
      ? (
          g.reduce((v: number, r: any) => v + r.position * r.impressions, 0) /
          imp
        ).toFixed(1)
      : na,
    CTR: imp ? ((clicks / imp) * 100).toFixed(2) + "%" : na,
    "Organic leads": leads.length,
    Requests: leads.filter((r: any) => r.booking).length,
    Confirmed: leads.filter((r: any) => r.status === "Confirmed").length,
    "Lead conversion": leads.length
      ? (
          (100 *
            leads.filter((r: any) => r.booking && r.status === "Confirmed")
              .length) /
          leads.length
        ).toFixed(1) + "%"
      : "—",
    "Pending reviews": s.drafts.filter(
      (r: any) => !["Published", "Archived"].includes(r.stage),
    ).length,
    "Missing metadata": s.live.filter((r: any) => !r.title || !r.description)
      .length,
    "Broken links": s.health?.broken ?? "Run audit",
    "Field vitals": na,
  };
  const selected = s.drafts.find((x: any) => x.slug === p.slug),
    base = s.live.find((x: any) => x.slug === p.slug);
  function choose(slug: string) {
    const row = s.drafts.find((x: any) => x.slug === slug);
    edit({
      ...initial,
      ...(row?.draft || s.live.find((x: any) => x.slug === slug) || {}),
    });
    set(row?.stage || "Draft");
    tell("");
  }
  async function save(action: string, body: any) {
    wait(true);
    tell("");
    try {
      const result = await api(action, body);
      if (result.page) edit(result.page);
      await reload();
      tell("Saved");
    } catch (e) {
      tell(issue(e));
    } finally {
      wait(false);
    }
  }
  const editor = [2, 3, 4, 5, 6, 8, 11].includes(n),
    collection = (
      { 1: "keyword", 7: "calendar", 10: "redirect", 17: "availability" } as any
    )[n];
  return (
    <div key={n}>
      <div className="seo-controls">
        <select
          aria-label="SEO tools"
          value={n}
          onChange={(e) => {
            tab(+e.target.value);
            tell("");
          }}
        >
          {menus.map((x, i) => (
            <option key={x} value={i}>
              {x}
            </option>
          ))}
        </select>
        <select
          aria-label="Report period"
          value={range}
          onChange={(e) => span(e.target.value)}
        >
          {[7, 28, 90, 365].map((v) => (
            <option key={v} value={v}>
              {v === 365 ? "Last 12 months" : "Last " + v + " days"}
            </option>
          ))}
          <option value="custom">Custom date range</option>
        </select>
        {range === "custom" && (
          <>
            <input
              type="date"
              aria-label="From"
              value={from}
              onChange={(e) => start(e.target.value)}
            />
            <input
              type="date"
              aria-label="To"
              value={to}
              onChange={(e) => end(e.target.value)}
            />
          </>
        )}
      </div>
      <p role="status">{msg}</p>
      {[0, 16].includes(n) && (
        <>
          <p>
            Opted-in sessions by first recorded landing. Conversions count
            confirmed booking requests per organic lead.
          </p>
          <Grid
            title="Performance"
            rows={Object.entries(metrics).map(([metric, value]) => ({
              metric,
              value,
            }))}
          />
          <Grid title="Channels" rows={totals(traffic, "channel")} />
          <Grid title="Organic landing pages" rows={totals(organic, "page")} />
          <Grid title="Cities" rows={totals(leads, "city")} />
          <Grid
            title="Vehicles"
            rows={totals(
              leads.filter((x: any) => x.car),
              "car",
            )}
          />
          <Grid title="Reviews" rows={s.reviews} />
        </>
      )}
      {n === 15 && <Grid rows={leads} title={menus[n]} />}
      {n === 14 &&
        (g.length ? (
          <Grid
            title="Search queries"
            rows={g.sort((a: any, b: any) => b.clicks - a.clicks)}
          />
        ) : (
          <p>{na}</p>
        ))}
      {n === 13 && (
        <pre>
          {JSON.stringify(s.health || "Run npm run seo:audit", null, 2)}
        </pre>
      )}
      {n === 12 && (
        <Grid
          title="Canonical sitemap entries"
          rows={s.live.map((x: any) => ({
            url: x.canonical,
            file: group(x) + ".xml",
            modified: x.modified,
          }))}
        />
      )}
      {n === 9 && (
        <>
          <select
            aria-label="Schema page"
            value={p.slug}
            onChange={(e) => choose(e.target.value)}
          >
            {s.live.map((x: any) => (
              <option key={x.slug} value={x.slug}>
                {x.h1}
              </option>
            ))}
          </select>
          {base && <pre>{JSON.stringify(graph(base), null, 2)}</pre>}
        </>
      )}
      {n === 17 && (
        <>
          <Grid title="Branch directory" rows={s.business.branches} />
          <Grid title="Fleet evidence" rows={s.business.fleet} />
        </>
      )}
      {collection && (
        <>
          <form
            className="board compact"
            onSubmit={(e) => {
              e.preventDefault();
              const data = Object.fromEntries(new FormData(e.currentTarget));
              save("staffSEORecord", data);
            }}
          >
            <label>
              Collection
              <select name="collection">
                <option>{collection}</option>
                {n === 17 && <option>branch</option>}
              </select>
            </label>
            <label>
              {n === 10
                ? "Source slug without slashes"
                : n === 17
                  ? "City / Exact variant name or branch city"
                  : "Keyword or calendar title"}
              <input name="key" required />
            </label>
            <label>
              {n === 10
                ? "Published target slug for release review"
                : "Review notes and source evidence"}
              <textarea name="data" required />
            </label>
            <button disabled={busy} className="btn">
              Save for review
            </button>
          </form>
          <Grid
            rows={s.records.filter(
              (x: any) =>
                x.collection === collection ||
                (n === 17 && x.collection === "branch"),
            )}
            title="Editorial records"
          />
          {n !== 17 && (
            <Grid
              title={menus[n]}
              rows={n === 1 ? s.keywords : n === 7 ? s.calendar : s.redirects}
            />
          )}
        </>
      )}
      {editor && (
        <>
          <div className="seo-controls">
            <select
              aria-label="Edit page"
              value={p.slug}
              onChange={(e) => choose(e.target.value)}
            >
              {!(base || selected) && <option value={p.slug}>New draft</option>}
              {Array.from(
                new Set<string>([...s.live, ...s.drafts].map((x) => x.slug)),
              ).map((x) => (
                <option key={x} value={x}>
                  /{x}
                </option>
              ))}
            </select>
            <button
              onClick={() => {
                choose("new/");
                edit({
                  ...initial,
                  kind:
                    (
                      {
                        3: "city",
                        4: "vehicle",
                        5: "category",
                        6: "article",
                      } as any
                    )[n] || "service",
                  slug: "new-page",
                });
              }}
            >
              New page
            </button>
          </div>
          <form
            key={p.slug + "-" + selected?.version}
            className="compact board seo-edit"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              try {
                const item: any = { ...Object.fromEntries(f) };
                for (const k of ["vehicles", "links", "faq"])
                  item[k] = JSON.parse(item[k]);
                for (const k of ["verified", "human", "available"])
                  item[k] = f.has(k);
                edit(item);
                save("staffSEOPage", {
                  page: item,
                  stage,
                  version: selected?.version || 0,
                });
              } catch {
                tell("Check JSON arrays for links, vehicles and FAQs.");
              }
            }}
          >
            <b>
              {selected?.stage || base?.status || "New draft"} ·{" "}
              {selected?.version || 0}
            </b>
            {Object.keys(initial).map((k) => {
              const v = p[k] ?? initial[k as keyof typeof initial];
              if (typeof v === "boolean")
                return (
                  <label key={k} className="check">
                    <input name={k} type="checkbox" defaultChecked={v} />
                    {
                      (
                        {
                          human: "Human editorial review complete",
                          verified: "Business verified",
                          available: "Availability verified",
                        } as any
                      )[k]
                    }
                  </label>
                );
              return (
                <label key={k}>
                  {k} {Array.isArray(v) ? "(JSON array)" : ""}
                  {["lang", "kind"].includes(k) ? (
                    <select name={k} defaultValue={v}>
                      {(k === "lang" ? ["en", "gu", "hi"] : kinds).map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  ) : ["body", "intro", "description", "faq"].includes(k) ? (
                    <textarea name={k} defaultValue={text(v)} />
                  ) : (
                    <input
                      name={k}
                      readOnly={k === "slug" && !!(base || selected)}
                      defaultValue={text(v)}
                    />
                  )}
                </label>
              );
            })}
            <label>
              Move to
              <select value={stage} onChange={(e) => set(e.target.value)}>
                {[...stages, "Archived"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <button className="btn" disabled={busy}>
              Save review
            </button>
            <span role="status">{msg}</span>
          </form>
          <Grid
            rows={s.live
              .filter((x: any) =>
                n === 3
                  ? x.city
                  : n === 4
                    ? x.kind.includes("vehicle")
                    : n === 5
                      ? x.kind.includes("category")
                      : n === 6
                        ? ["guide", "article"].includes(x.kind)
                        : true,
              )
              .map((x: any) => ({
                slug: x.slug,
                title: x.title,
                description: x.description,
                links: x.links,
              }))}
            title="Published"
          />
        </>
      )}
    </div>
  );
}
