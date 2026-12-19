"use client";
import { useState, useEffect } from "react";
import {
  useAccount,
  api,
  Marketing,
  issue,
  HeartButton,
  Preview,
} from "./client";
import { days, titleFor, dashboardNames, Rental, rupees } from "./model";
import { Trip, Details, blank, summary, Car } from "./trip";
import { cities, wa, phone } from "./data";
import cars from "../catalog.json";
import { ChatDraft } from "./whatsapp";
export default function Dashboard({ view }: { view: string }) {
  const { user, refresh, logout, favs, paused } = useAccount(),
    [items, set] = useState<Rental[]>([]),
    [trip, save] = useState<Trip>(blank),
    [car, open] = useState<Car>(),
    [note, tell] = useState(""),
    index = days.indexOf(view);
  function load() {
    api("me")
      .then((d) =>
        set(d.bookings.filter((r: Rental) => r.status !== "Discarded")),
      )
      .catch((e) => tell(issue(e)));
  }
  useEffect(load, []);
  async function act(action: string, data: any) {
    try {
      let r = await api(action, data);
      await refresh();
      load();
      tell(r.id ? "Request recorded · " + r.id : "Changes saved.");
    } catch (e) {
      tell(issue(e));
    }
  }
  return (
    <main className="workspace">
      <aside>
        <a href="/">Rider’s Story ↗</a>
        {days.map((d, i) => (
          <a
            aria-current={view === d ? "page" : undefined}
            key={d}
            href={titleFor(d)}
          >
            {dashboardNames[i]}
          </a>
        ))}
        <button onClick={logout}>Logout</button>
      </aside>
      <div className="desk" id="settings">
        <Preview />
        <small>MY ACCOUNT</small>
        <h1>
          {index === 0 && user
            ? "Welcome, " + user.name.split(" ")[0]
            : dashboardNames[index]}
        </h1>
        <p role="status">{note}</p>
        {user && index < 2 && (
          <>
            <p>
              {user.name} · {user.mobile} · {user.email}
            </p>
            {!items.length && (
              <>
                <h3>Your next adventure is waiting.</h3>
                <p>Explore our cars and start planning your journey.</p>
              </>
            )}
            <a className="btn" href="/fleets/">
              Find a car →
            </a>
            {["Pending", "Upcoming", "Incomplete", "Previous"].map(
              (label, i) => {
                const rows = items.filter((b) =>
                  [
                    ["Pending"],
                    ["Confirmed", "Active"],
                    ["Draft"],
                    ["Completed", "Cancelled", "Declined"],
                  ][i].includes(b.status),
                );
                return (
                  <div key={label}>
                    <h3>
                      {label} · {rows.length}
                    </h3>
                    {rows.map((b) => (
                      <div className="board" key={b.id}>
                        <small>
                          {b.id} / {b.status}
                        </small>
                        <h3>{b.car}</h3>
                        <p>{summary(b.trip)}</p>
                        {b.amount && <b>{rupees(b.amount)}</b>}
                        {["Pending", "Confirmed"].includes(b.status) &&
                          (b.step === "Cancellation requested" ? (
                            <p>Cancellation requested</p>
                          ) : (
                            <button onClick={() => act("cancel", { id: b.id })}>
                              Request cancellation
                            </button>
                          ))}
                        {i === 2 && (
                          <div className="actions">
                            <button
                              className="btn"
                              onClick={() => {
                                save(b.trip);
                                open(cars.find((c) => c.name === b.car));
                              }}
                            >
                              Resume booking
                            </button>
                            <button
                              onClick={() => act("discard", { id: b.id })}
                            >
                              Discard
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                );
              },
            )}
          </>
        )}
        {index === 2 && (
          <>
            {!favs.length && (
              <a className="btn" href="/fleets/">
                Explore cars to save →
              </a>
            )}
            {cars
              .filter((c) => favs.includes(c.name))
              .map((c) => (
                <div className="board" key={c.name}>
                  <HeartButton name={c.name} />
                  <button
                    disabled={paused.includes(c.name)}
                    onClick={() => open(c)}
                  >
                    <img width="180" src={c.image} alt="" />
                    {c.name} ·{" "}
                    {paused.includes(c.name) ? "Paused" : "View details →"}
                  </button>
                </div>
              ))}
          </>
        )}
        {index === 3 && user && (
          <>
            <form
              className="board compact"
              onSubmit={(e) => {
                e.preventDefault();
                const d = new FormData(e.currentTarget);
                act("profile", {
                  ...Object.fromEntries(d),
                  marketing: d.getAll("marketing"),
                });
              }}
            >
              <b>
                {user.mobile} ·{" "}
                {user.verified ? "Verified" : "Mobile verification pending"}
              </b>
              <label>
                Full name
                <input name="name" defaultValue={user.name} required />
              </label>
              <label>
                Email
                <input
                  name="email"
                  type="email"
                  readOnly={user.email_verified}
                  defaultValue={user.email}
                  required
                />
              </label>
              <label>
                City
                <select name="city" defaultValue={user.city}>
                  {cities.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <Marketing selected={user.marketing} />
              <button className="btn">Save preferences</button>
            </form>
            <form
              className="compact"
              onSubmit={(e) => {
                e.preventDefault();
                act("privacy", {
                  ...Object.fromEntries(new FormData(e.currentTarget)),
                  key: crypto.randomUUID(),
                });
              }}
            >
              <h3>Account requests</h3>
              <label>
                Request
                <select name="source">
                  <option>Correction</option>
                  <option>Deletion</option>
                </select>
              </label>
              <label>
                Details
                <textarea required name="details" maxLength={500} />
              </label>
              <p>
                Our team may call your contact number to review your request.
              </p>
              <button className="btn">Request review</button>
            </form>
          </>
        )}
        {index === 4 && (
          <div className="actions">
            <a className="btn" href={"tel:+91" + phone}>
              Call support
            </a>
            <a href={wa("I need help with my rental.")}>WhatsApp ↗</a>
            <a href="/contact-us/">Branches</a>
          </div>
        )}
        {car && (
          <Details
            trip={trip}
            set={save}
            initial={car}
            close={() => {
              open(undefined);
              load();
            }}
          />
        )}
        <ChatDraft />
      </div>
    </main>
  );
}
