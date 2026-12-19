"use client";

import { useEffect, useState } from "react";
import { api, issue } from "./client";
import { statuses, bookingStates, defaultOffer, formatDate } from "./model";
import { Modal, summary } from "./trip";
import cars from "../catalog.json";
import dynamic from "next/dynamic";
const SEO = dynamic(() => import("./seo/console"));
const sections = [
  "Dashboard",
  "All Leads",
  "Customers",
  "Booking Requests",
  "Incomplete Bookings",
  "Fleet Management",
  "Hosting Enquiries",
  "Follow-ups",
  "Reports",
  "Settings",
  "Inbox",
  "SEO Dashboard",
];
const day = (d: string) =>
  d ? new Date(+new Date(d) + 19800000).toISOString().slice(0, 10) : "";
const fields = [
  "id",
  "name",
  "mobile",
  "email",
  "city",
  "car",
  "trip",
  "source",
  "status",
  "assigned",
  "followup",
  "created",
];
function display(k: string, v: any): string {
  return !v && v !== false
    ? "—"
    : k === "trip"
      ? summary(v)
      : ["created", "last_login", "submitted", "updated"].includes(k)
        ? formatDate(v)
        : Array.isArray(v)
          ? v.join(", ") || "None"
          : String(v);
}
function Chart({ d }: any) {
  const [n, set] = useState(0),
    [selected, show] = useState("");
  const options = [
    "Daily leads",
    "Monthly requests",
    "Popular vehicles",
    "Cities",
    "Traffic sources",
    "Conversion funnel",
  ];
  const m = new Map<string, number>();
  for (const row of [
    d.leads,
    d.bookings.filter((x: any) => x.submitted),
    d.leads,
    d.leads,
    d.events.filter((x: any) => x.event === "landing"),
    [],
  ][n]) {
    const k =
      [
        day(row.created),
        day(row.submitted).slice(0, 7),
        row.car,
        row.city,
        row.source,
      ][n] || "Unknown";
    m.set(k, (m.get(k) || 0) + 1);
  }
  if (n === 5)
    for (const [label, test] of [
      ["All leads", () => true],
      ["Booking requests", (x: any) => x.booking],
      ["Converted requests", (x: any) => x.booking && x.status === "Converted"],
    ] as const)
      m.set(label, d.leads.filter(test).length);
  return (
    <div className="board">
      <select
        aria-label="Report"
        value={n}
        onChange={(e) => {
          set(+e.target.value);
          show("");
        }}
      >
        {options.map((v, i) => (
          <option value={i} key={v}>
            {v}
          </option>
        ))}
      </select>
      <p>
        {selected ||
          (!m.size
            ? "No records yet."
            : "Select a bar for its share of the total.")}
      </p>
      {Array.from(m).map(([k, v]) => (
        <button
          key={k}
          className="graph"
          onClick={() =>
            show(
              k +
                " · " +
                (
                  (100 * v) /
                  ((n === 5
                    ? d.leads.length
                    : Array.from(m.values()).reduce((s, x) => s + x, 0)) || 1)
                ).toFixed(1) +
                "%",
            )
          }
        >
          {k}
          <i style={{ width: (100 * v) / Math.max(1, ...m.values()) + "%" }} />
          {v}
        </button>
      ))}
    </div>
  );
}
export default function CRM({
  signed,
  local,
}: {
  signed: boolean;
  local: boolean;
}) {
  const [d, update] = useState<any>(),
    [n, tab] = useState(0),
    [row, open] = useState<any>(),
    [msg, tell] = useState(""),
    [filters, set] = useState<Record<string, string>>({});
  async function load() {
    try {
      const data = await api("staffData");
      update(data);
      const ref = new URL(location.href).searchParams.get("lead");
      if (ref) {
        tab(1);
        open(data.leads.find((x: any) => x.id === ref));
        history.replaceState({}, "", location.pathname);
      }
    } catch (e) {
      tell(issue(e));
    }
  }
  useEffect(() => {
    if (signed) void load();
    const conceal = () => {
      document.body.hidden = true;
    };
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    const sync = (e: StorageEvent) => {
      if (e.key === "rs-sync") {
        conceal();
        location.replace("/");
      }
    };
    window.addEventListener("pagehide", conceal);
    window.addEventListener("pageshow", restore);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("pagehide", conceal);
      window.removeEventListener("pageshow", restore);
      window.removeEventListener("storage", sync);
    };
  }, []);
  async function run(a: string, b: any = {}) {
    try {
      tell("");
      const r = await api(a, b);
      if (["staffLogin", "staffLogout"].includes(a)) {
        update(undefined);
        open(null);
        localStorage.setItem("rs-sync", String(Date.now()));
        location.replace("/admin/login/");
        return;
      }
      if (a === "staffExport") {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(
          new Blob([r.csv], { type: "text/csv" }),
        );
        link.download = "rental-enquiries.csv";
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 2000);
        return;
      }
      if (a === "staffContact") {
        location.href = (
          {
            Email: "mailto:" + row.email,
            WhatsApp: "https://wa.me/" + row.mobile.slice(1),
            Call: "tel:" + row.mobile,
            SMS: "sms:" + row.mobile,
          } as any
        )[b.channel];
        return;
      }
      open(null);
      tell("Saved");
      await load();
    } catch (e) {
      tell(issue(e));
    }
  }
  if (!d)
    return (
      <main className="compact">
        {msg || "Loading workspace…"}
        <button onClick={() => location.reload()}>Reload</button>
      </main>
    );
  const admin = d.role === "admin" || d.role === "super_admin",
    leads: any[] = d.leads,
    requests = d.bookings.filter((x: any) => x.submitted),
    drafts = d.bookings.filter((x: any) => x.status === "Draft"),
    due = leads
      .filter(
        (x) =>
          (x.followup || x.status === "Follow-up Required") &&
          !["Closed", "Converted", "Not Interested"].includes(x.status),
      )
      .sort((a, b) => String(a.followup).localeCompare(String(b.followup))),
    offer = d.settings.offer || defaultOffer,
    paused = d.settings.paused || [];
  const metrics = [
    d.visitors,
    leads.filter((x) => x.status === "New Lead").length,
    d.customers.length,
    requests.length,
    due.length,
    requests.filter((x: any) => x.status === "Confirmed").length,
    drafts.length,
    (
      (100 * leads.filter((x) => x.status === "Converted").length) /
      (leads.length || 1)
    ).toFixed(1) + "%",
  ];
  const isLead = [1, 6, 7].includes(n);
  const rows: any[] =
    n === 2
      ? d.customers
      : n === 3
        ? requests
        : n === 4
          ? drafts
          : n === 6
            ? leads.filter((x) => x.source === "Hosting")
            : n === 7
              ? due
              : n === 10
                ? d.inbox
                : leads;
  const visible = rows.filter((x) =>
    Object.entries(filters).every(
      ([k, v]) =>
        !v ||
        (k === "search"
          ? JSON.stringify(x).toLowerCase().includes(v.toLowerCase())
          : k === "created"
            ? day(x.created) === v
            : x[k] === v),
    ),
  );
  const cols = isLead
    ? fields
    : Object.keys(rows[0] || {}).filter(
        (k) => !["fingerprint", "terms"].includes(k),
      );
  function input(k: string, v: string) {
    set({ ...filters, [k]: v });
  }
  function go(i: number) {
    tab(i);
    set({});
    tell("");
    open(null);
  }
  return (
    <main className="workspace">
      <aside>
        <a href="/">Rider’s Story ↗</a>
        {sections.map((s, i) =>
          [2, 5, 8, 9, 10, 11].includes(i) && !admin ? null : (
            <button
              key={s}
              aria-current={n === i ? "page" : undefined}
              onClick={() => go(i)}
            >
              {s}{" "}
              {(i === 10 &&
                d.inbox.filter(
                  (x: any) => x.channel === "Inbox" && x.status !== "Read",
                ).length) ||
                ""}
            </button>
          ),
        )}
        <button onClick={() => run("staffLogout")}>Logout</button>
      </aside>
      <div className="desk">
        <small>
          {local ? "LOCAL DEVELOPMENT" : "OPERATIONS"} / {d.who} · {d.role}
        </small>
        <h1>{sections[n]}</h1>
        <button onClick={load}>Refresh ↻</button>{" "}
        <span role="status">{msg}</span>
        {n === 11 && admin ? (
          <SEO data={d} />
        ) : [0, 8].includes(n) ? (
          <>
            <div className="metrics">
              {[
                "Visitors · opted in",
                "New leads",
                "Customers",
                "Requests",
                "Follow-ups",
                "Confirmed",
                "Incomplete",
                "Conversion",
              ].map((k, i) => (
                <button
                  className="board"
                  key={k}
                  onClick={() => go([8, 1, 2, 3, 7, 3, 4, 8][i])}
                >
                  {k}
                  <strong>{metrics[i]}</strong>
                </button>
              ))}
            </div>
            <Chart d={d} />
          </>
        ) : n === 5 ? (
          cars.map((c) => (
            <div className="fleet-row" key={c.name}>
              <img src={c.image} width="90" alt="" />
              {c.name}
              <button
                disabled={!admin}
                onClick={() =>
                  run("staffFleet", {
                    id: c.name,
                    paused: paused.includes(c.name)
                      ? paused.filter((v: string) => v !== c.name)
                      : [...paused, c.name],
                  })
                }
              >
                {paused.includes(c.name) ? "Resume" : "Pause"}
              </button>
            </div>
          ))
        ) : n === 9 ? (
          admin ? (
            <>
              <form
                className="board compact"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  run("staffSettings", {
                    offer: {
                      enabled: f.has("enabled"),
                      title: f.get("title"),
                      copy: f.get("copy"),
                    },
                    retention: Number(f.get("days")),
                  });
                }}
              >
                <label className="check">
                  <input
                    defaultChecked={offer.enabled}
                    type="checkbox"
                    name="enabled"
                  />
                  Welcome popup
                </label>
                <label>
                  Headline
                  <input name="title" defaultValue={offer.title} />
                </label>
                <label>
                  Approved copy
                  <textarea name="copy" defaultValue={offer.copy} />
                </label>
                <label>
                  Inactive data retention · days
                  <input
                    type="number"
                    min="7"
                    max="3650"
                    name="days"
                    defaultValue={d.settings.retention || 90}
                  />
                </label>
                <button className="btn">Save settings</button>
              </form>
              <button
                onClick={() => {
                  if (
                    confirm(
                      "Permanently delete expired activity, drafts and closed or uninterested leads without bookings?",
                    )
                  )
                    run("staffPurge");
                }}
              >
                Clear expired records
              </button>
              <h3>Audit history</h3>
              {d.log.map((x: any, i: number) => (
                <p key={i}>{Object.values(x).join(" · ")}</p>
              ))}
            </>
          ) : (
            <p>Administrator access required.</p>
          )
        ) : (
          <>
            <div className="tools">
              <input
                placeholder="Search records"
                aria-label="Search records"
                value={filters.search || ""}
                onChange={(e) => input("search", e.target.value)}
              />
              {isLead && (
                <>
                  <input
                    type="date"
                    aria-label="Created on"
                    value={filters.created || ""}
                    onChange={(e) => input("created", e.target.value)}
                  />
                  {["city", "source", "car", "status"].map((k) => (
                    <select
                      aria-label={k}
                      key={k}
                      value={filters[k] || ""}
                      onChange={(e) => input(k, e.target.value)}
                    >
                      <option value="">All · {k}</option>
                      {Array.from(
                        new Set(rows.map((x) => x[k]).filter(Boolean)),
                      ).map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  ))}
                  {admin && (
                    <button
                      disabled={!visible.length}
                      onClick={() =>
                        run("staffExport", { ids: visible.map((x) => x.id) })
                      }
                    >
                      Export CSV ↓
                    </button>
                  )}
                </>
              )}
              <button onClick={() => set({})}>Reset</button>
            </div>
            <p>{visible.length} records</p>
            <div className="records">
              <table>
                <thead>
                  <tr>
                    <th>Actions</th>
                    {cols.map((k) => (
                      <th key={k}>{k}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visible.map((x) => (
                    <tr key={x.id}>
                      <td>
                        <button
                          onClick={() => {
                            tell("");
                            open(x);
                          }}
                        >
                          View details
                        </button>
                      </td>
                      {cols.map((k) => (
                        <td key={k}>{display(k, x[k])}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        {row && (
          <Modal close={() => open(null)}>
            <div className="compact">
              <small>{row.id}</small>
              <h2>{row.name || row.car || row.channel}</h2>
              <div role="status">{msg}</div>
              {isLead && (
                <div className="tools">
                  {row.channels.map((channel: string) => (
                    <button
                      key={channel}
                      onClick={() =>
                        run("staffContact", { channel, id: row.id })
                      }
                    >
                      {channel}
                    </button>
                  ))}
                </div>
              )}
              {(isLead || n === 3) && (
                <form
                  className="compact"
                  onSubmit={(e) => {
                    e.preventDefault();
                    run(isLead ? "staffLead" : "staffBooking", {
                      id: row.id,
                      updated: row.updated,
                      ...Object.fromEntries(new FormData(e.currentTarget)),
                    });
                  }}
                >
                  <label>
                    Status
                    <select name="status" defaultValue={row.status}>
                      {(isLead ? statuses : bookingStates).map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                  {isLead ? (
                    <>
                      <label>
                        Assigned to
                        <select name="assigned" defaultValue={row.assigned}>
                          <option value="">Unassigned</option>
                          {d.names.map((v: string) => (
                            <option key={v}>{v}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Follow-up
                        <input
                          type="date"
                          name="followup"
                          defaultValue={day(row.followup)}
                        />
                      </label>
                      <label>
                        Internal notes
                        <textarea name="notes" defaultValue={row.notes} />
                      </label>
                    </>
                  ) : (
                    <label>
                      Verified amount · ₹
                      <input
                        name="amount"
                        type="number"
                        step=".01"
                        min="0"
                        defaultValue={row.amount}
                      />
                    </label>
                  )}
                  <button className="btn">Save changes</button>
                </form>
              )}
              {n === 10 && row.channel === "Inbox" && (
                <button onClick={() => run("staffRead", { id: row.id })}>
                  Mark read
                </button>
              )}
              {Object.keys(row)
                .filter(
                  (k) => !["fingerprint", "request_key", "visitor"].includes(k),
                )
                .map((k) => (
                  <div key={k}>
                    <b>{k}</b> · {display(k, row[k])}
                  </div>
                ))}
              {(row.customer || n === 2) && (
                <>
                  <h3>Customer history</h3>
                  {[...leads, ...d.bookings]
                    .filter(
                      (x) => x.customer === (n === 2 ? row.id : row.customer),
                    )
                    .map((x) => (
                      <p key={x.id}>
                        {formatDate(x.created)} · {x.id} · {x.car || x.source} ·{" "}
                        {x.status}
                      </p>
                    ))}
                </>
              )}
              {row.visitor &&
                d.events
                  .filter((x: any) => x.visitor === row.visitor)
                  .map((x: any, i: number) => (
                    <p key={i}>
                      {formatDate(x.created)} · {x.event} · {x.detail}
                    </p>
                  ))}
            </div>
          </Modal>
        )}
        {n === 10 && admin && !local && (
          <button onClick={() => run("staffRetry")}>
            Retry failed notifications
          </button>
        )}
      </div>
    </main>
  );
}
