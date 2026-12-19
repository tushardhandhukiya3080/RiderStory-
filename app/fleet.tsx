import { useAccount, HeartButton } from "./client";
import { useState, useEffect } from "react";
import { ArrowUpRight, ArrowRight, SlidersHorizontal, X } from "lucide-react";
import cars from "../catalog.json";
import {
  Car,
  TripProps,
  SearchBar,
  summary,
  Modal,
  Specs,
  track,
} from "./trip";
import { cities } from "./data";
const kinds = [
  "Hatchback",
  "Sedan",
  "SUV",
  "7 Seater",
  "Automatic",
  "CNG",
  "Luxury",
];
const matches = (c: Car, k: string) =>
  !k ||
  k === "All Cars" ||
  c.type === k ||
  (k === "7 Seater" && Number(c.seats) === 7) ||
  (k === "Automatic" && c.transmission === "Automatic") ||
  (k === "CNG" && c.fuel.includes("CNG")) ||
  (k === "Luxury" && c.name.includes("BMW"));
export function Categories() {
  return (
    <section className="wrap types">
      <h2>Find Your Kind of Drive</h2>
      <p>
        From city drives to family getaways, choose a car that fits your
        journey.
      </p>
      <div className="categories">
        {kinds.map((k, i) => (
          <a key={k} href={"/fleets/?type=" + encodeURIComponent(k)}>
            <img
              width="160"
              height="90"
              loading="lazy"
              src={"/type" + i + ".webp"}
              alt=""
            />
            {
              [
                "Hatchbacks",
                "Sedans",
                "SUVs",
                "7-Seaters",
                "Automatic",
                "CNG Cars",
                "Luxury",
              ][i]
            }{" "}
            <ArrowUpRight />
          </a>
        ))}
      </div>
    </section>
  );
}
const brand = (c: Car) =>
  c.name.startsWith("Maruti") ? "Maruti Suzuki" : c.name.split(" ")[0];
export function Fleet({
  trip,
  set,
  full = false,
  open,
}: TripProps & { full?: boolean; open: (c: Car, select?: boolean) => void }) {
  const [type, kind] = useState(""),
    [q, query] = useState(""),
    [make, company] = useState(""),
    [fuel, gas] = useState(""),
    [gear, shift] = useState(""),
    [sort, order] = useState("Recommended"),
    [limit, more] = useState(9),
    [sheet, toggle] = useState(false),
    [edit, editing] = useState(false);
  useEffect(() => {
    if (full) kind(new URLSearchParams(location.search).get("type") || "");
  }, [full]);
  const { paused } = useAccount();
  let list = cars
    .filter((c) => !paused.includes(c.name))
    .filter(
      (c) =>
        matches(c, type) &&
        (!full ||
          ((trip.seats === "Any" || String(c.seats) === trip.seats) &&
            (!make || brand(c) === make) &&
            (!gear || gear === c.transmission) &&
            (!fuel || c.fuel.toLowerCase().includes(fuel.toLowerCase())) &&
            c.name.toLowerCase().includes(q.trim().toLowerCase()))),
    );
  if (sort === "Name") list.sort((a, b) => a.name.localeCompare(b.name));
  if (sort === "Most seats")
    list.sort((a, b) => Number(b.seats) - Number(a.seats));
  const reset = () => {
    kind("");
    query("");
    gas("");
    shift("");
    company("");
    set({ ...trip, seats: "Any" });
  };
  function filter(
    title: string,
    value: string,
    options: string[],
    change: (v: string) => void,
    any = true,
  ) {
    return (
      <label>
        {title}
        <select value={value} onChange={(e) => change(e.target.value)}>
          {any && <option value="">All</option>}
          {options.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      </label>
    );
  }
  const filters = (
    <div className="lead">
      <h3>Filters</h3>
      <label>
        Search by car name
        <input
          type="search"
          placeholder="e.g. Creta"
          value={q}
          onChange={(e) => query(e.target.value)}
        />
      </label>
      {filter(
        "Pickup city",
        trip.city,
        cities,
        (city) => {
          set({ ...trip, city, point: "" });
          track("location_selected");
        },
        false,
      )}
      {filter("Category", type, [...kinds, "MPV"], kind)}
      {filter("Brand", make, Array.from(new Set(cars.map(brand))), company)}
      {filter("Fuel", fuel, ["Petrol", "Diesel", "CNG", "Hybrid"], gas)}
      {filter(
        "Transmission",
        gear,
        Array.from(new Set(cars.map((c) => c.transmission))),
        shift,
      )}
      {filter(
        "Seats",
        trip.seats,
        ["Any", "4", "5", "7"],
        (seats) => set({ ...trip, seats }),
        false,
      )}
      <button onClick={reset}>Clear all filters</button>
      {sheet && (
        <button className="btn" onClick={() => toggle(false)}>
          Show {list.length} cars
        </button>
      )}
    </div>
  );
  return (
    <section id="cars" className="wrap">
      {full ? (
        <>
          <h1>Our Fleet</h1>
          <p className="itinerary">
            {summary(trip)}{" "}
            <button aria-expanded={edit} onClick={() => editing(!edit)}>
              {edit ? "Close" : "Edit search"}
            </button>
          </p>
          {edit && (
            <SearchBar trip={trip} set={set} submit={() => editing(false)} />
          )}
          <p>
            Browse models for {trip.city}. Our team confirms local availability
            and pricing for your dates.
          </p>
        </>
      ) : (
        <>
          <h2>Meet Your Next Ride</h2>
          <p>Compare fleet models. Our team confirms local availability for your dates.</p>
          <div className="tabs">
            {["All Cars", ...kinds.slice(0, 5)].map((k) => (
              <button
                className={(type || "All Cars") === k ? "active" : ""}
                key={k}
                aria-pressed={(type || "All Cars") === k}
                onClick={() => kind(k)}
              >
                {k}
              </button>
            ))}
          </div>
        </>
      )}
      <div className={full ? "listing" : ""}>
        {full && <aside>{filters}</aside>}
        <div>
          {full && (
            <>
              <div className="tools">
                <button className="mobile" onClick={() => toggle(true)}>
                  <SlidersHorizontal /> Filters
                </button>
                <b aria-live="polite">
                  {list.length} {list.length === 1 ? "car" : "cars"}
                </b>
                {filter(
                  "Sort",
                  sort,
                  ["Recommended", "Name", "Most seats"],
                  order,
                  false,
                )}
              </div>
              <div className="chips">
                {[
                  type,
                  q,
                  make,
                  fuel,
                  gear,
                  trip.seats === "Any" ? "" : trip.seats,
                ].map(
                  (v, i) =>
                    v && (
                      <button
                        key={i}
                        onClick={() =>
                          [
                            kind,
                            query,
                            company,
                            gas,
                            shift,
                            () => set({ ...trip, seats: "Any" }),
                          ][i]("")
                        }
                      >
                        {v}
                        <X />
                      </button>
                    ),
                )}
              </div>
            </>
          )}
          {sheet && <Modal close={() => toggle(false)}>{filters}</Modal>}
          <div className="cards">
            {list.slice(0, full ? limit : 6).map((c) => (
              <article key={c.name} style={{ position: "relative" }}>
                <HeartButton name={c.name} />
                <button
                  className="car-shot"
                  aria-label={"View " + c.name}
                  onClick={() => open(c)}
                >
                  <img
                    width="400"
                    height="242"
                    loading="lazy"
                    className="vehicle"
                    decoding="async"
                    src={c.image === "/auto21.webp" ? "/auto22.webp" : c.image}
                    alt={c.name}
                  />
                </button>
                <small>{c.type}</small>
                <h3>{c.name}</h3>
                <Specs car={c} />
                <div className="between">
                  <button onClick={() => open(c)}>View Details</button>
                  <button className="btn" onClick={() => open(c, true)}>
                    Select Car <ArrowRight />
                  </button>
                </div>
              </article>
            ))}
          </div>
          {!list.length && (
            <p>
              No cars match these filters.{" "}
              <button onClick={reset}>Reset filters</button>
            </p>
          )}
          <div className="text-center">
            {full ? (
              limit < list.length && (
                <button className="btn" onClick={() => more(limit + 9)}>
                  Load more
                </button>
              )
            ) : (
              <a className="btn" href="/fleets/">
                View All Cars <ArrowRight />
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
