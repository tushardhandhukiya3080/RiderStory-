import { useState, useEffect, useRef, FormEvent } from "react";
import {
  MapPin,
  CalendarDays,
  Users,
  Search,
  ChevronDown,
  X,
  Clock3,
  ArrowRight,
} from "lucide-react";
import { differenceInMinutes } from "date-fns";
import dynamic from "next/dynamic";

import { cities, wa, phone, pickup, site } from "./data";
import cars from "../catalog.json";
export type Car = (typeof cars)[number];
export const blank = {
  city: cities[0],
  start: "",
  end: "",
  seats: "Any",
  point: "",
};
export type Trip = typeof blank;
export type TripProps = { trip: Trip; set: (t: Trip) => void };
import { useAccount, HeartButton, track } from "./client";
export { track };
const Auth = dynamic(() => import("./access").then((m) => m.Auth), {
  loading: () => <p role="status">Loading sign-in…</p>,
});
const Review = dynamic(() => import("./access").then((m) => m.Review));
export const india = () =>
  new Date(Date.now() + 330 * 60000).toISOString().slice(0, 16);
const stamp = (v: string) =>
  v
    ? new Date(v + "Z").toLocaleString("en-IN", {
        timeZone: "UTC",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "Select date & time";
function duration(t: Trip) {
  const minutes = differenceInMinutes(
    new Date(t.end + "Z"),
    new Date(t.start + "Z"),
  );
  if (!(minutes > 0)) return "";
  return [
    Math.floor(minutes / 1440) + "d",
    Math.floor((minutes % 1440) / 60) + "h",
    (minutes % 60) + "m",
  ]
    .filter((v) => !/^0/.test(v))
    .join(" ");
}
export function summary(t: Trip) {
  return [
    t.point || t.city,
    t.start ? "Pickup " + stamp(t.start) + " IST" : "",
    t.end ? "Return " + stamp(t.end) + " IST" : "",
    duration(t),
    t.seats === "Any" ? "Any seats" : t.seats + " seats",
  ]
    .filter(Boolean)
    .join(" · ");
}
export function SearchBar({
  trip: t,
  set,
  submit,
  label = "Find Cars",
}: TripProps & { submit: () => void; label?: string }) {
  const [err, error] = useState(""),
    [now, tick] = useState("");
  useEffect(() => {
    tick(india());
  }, []);
  function run(e: FormEvent) {
    e.preventDefault();
    if (!t.start || t.start <= india())
      return error("Choose a future pickup date and time in India.");
    if (!t.end || t.end <= t.start)
      return error("Return must be after pickup.");
    error("");
    track("dates_selected");
    submit();
  }
  return (
    <form className="searchbox" onSubmit={run} noValidate>
      <div className="fields">
        <label>
          <MapPin />
          <span>
            Pickup City
            <strong aria-hidden={true}>{t.city}</strong>
            <select
              aria-label="Pickup city"
              value={t.city}
              onChange={(e) => {
                set({ ...t, city: e.target.value, point: "" });
                track("location_selected", e.target.value);
              }}
            >
              {cities.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </span>
          <ChevronDown />
        </label>
        {(["start", "end"] as const).map((k, i) => (
          <label key={k}>
            <CalendarDays />
            <span>
              {i ? "Return" : "Pickup"} Date & Time
              <strong className={t[k] ? "" : "muted"}>{stamp(t[k])}</strong>
              <input
                aria-label={(i ? "Return" : "Pickup") + " date and time IST"}
                type="datetime-local"
                value={t[k]}
                min={i && t.start > now ? t.start : now}
                onFocus={() => tick(india())}
                onClick={(e) => {
                  try {
                    e.currentTarget.showPicker();
                  } catch {}
                }}
                onChange={(e) => {
                  const value = e.target.value;
                  set({
                    ...t,
                    [k]: value,
                    ...(k === "start" && t.end <= value ? { end: "" } : {}),
                  });
                  error("");
                }}
              />
            </span>
            <ChevronDown />
          </label>
        ))}
        <label>
          <Users />
          <span>
            Seats
            <strong aria-hidden={true}>
              {t.seats === "Any" ? t.seats : t.seats + " Seater"}
            </strong>
            <select
              aria-label="Seats"
              value={t.seats}
              onChange={(e) => set({ ...t, seats: e.target.value })}
            >
              {["Any", "4", "5", "7"].map((n) => (
                <option value={n} key={n}>
                  {n === "Any" ? n : n + " Seater"}
                </option>
              ))}
            </select>
          </span>
          <ChevronDown />
        </label>
        <button className="btn">
          {label === "Find Cars" ? <Search /> : null}
          {label}
        </button>
      </div>
      {err && <p role="alert">{err}</p>}
      {!err && t.start && t.end > t.start && (
        <div className="duration" role="status">
          <Clock3 /> Rental duration · {duration(t)} · IST
        </div>
      )}
    </form>
  );
}
export function Modal({
  children,
  close,
}: {
  children: React.ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
      el.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label="Rental options"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="panel">
        <button className="close" aria-label="Close" onClick={close}>
          <X />
        </button>
        {children}
      </div>
    </dialog>
  );
}
export const Lead = dynamic(() => import("./lead").then((m) => m.Lead));
export function Details({
  trip,
  set,
  initial,
  close,
  step = 1,
  saveError,
}: TripProps & {
  initial?: Car;
  close: () => void;
  step?: number;
  saveError?: string;
}) {
  const [stage, go] = useState(step),
    [car, choose] = useState(initial);
  const { paused, user } = useAccount();
  function proceed(c: Car) {
    choose(c);
    track("selected_vehicle", c.name);
    track("booking_start");
    sessionStorage.progress = JSON.stringify({ car: c.name, trip });
    go(user ? 5 : 4);
  }
  const matches = cars
    .filter((c) => !paused.includes(c.name))
    .filter((c) => trip.seats === "Any" || String(c.seats) === trip.seats);
  const current = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = current.current;
    if (el) {
      el.closest("dialog")!.scrollTop = 0;
      el.querySelector("h2")?.focus({ preventScroll: true });
    }
  }, [stage, car]);
  function change(c: Car) {
    choose(c);
    go(1);
    track("vehicle_detail");
  }
  return (
    <Modal close={close}>
      <div key={stage} ref={current}>
        {stage === 4 ? (
          <Auth car={car} trip={trip} done={() => go(5)} />
        ) : stage === 5 ? (
          <Review car={car!} trip={trip} back={() => go(1)} />
        ) : (
          <>
            <small>
              RENTAL ·{" "}
              {["", "TRIP DETAILS", "SELECT VEHICLE", "CONTACT DETAILS"][stage]}
            </small>
            <h2 tabIndex={-1}>
              {stage === 1
                ? car?.name || "Plan your drive"
                : stage === 2
                  ? "Choose your car"
                  : "Request a quote"}
            </h2>
            {stage === 1 ? (
              <div className={car ? "pair booking" : "plan"}>
                {car && (
                  <div>
                    <div style={{ position: "relative" }}>
                      <HeartButton name={car.name} />
                      <Gallery key={car.name} car={car} />
                    </div>
                    <Specs car={car} />
                    <details className="rental-info">
                      <summary>How much is the deposit?</summary>
                      <p>
                        The team will confirm availability, charges and any
                        refundable deposit with your quote.
                      </p>
                    </details>
                    <details className="rental-info">
                      <summary>Pickup & rental terms</summary>
                      <p>
                        {pickup} Ask about air conditioning, luggage space and
                        equipment for the exact variant.
                      </p>
                      <p>
                        Bring your Indian licence and Aadhaar in DigiLocker.
                        Confirm the 300 km daily allowance and return with the
                        original fuel level.
                      </p>
                      <a href={site + "terms-conditions/"} target="_blank">
                        Rental terms ↗
                      </a>
                    </details>
                  </div>
                )}
                <div className="stickyPanel">
                  {saveError && (
                    <p role="alert">Draft not saved. {saveError}</p>
                  )}
                  <p>
                    <Clock3 /> All times in India (IST)
                  </p>
                  {car && (
                    <p>
                      Our team confirms availability, rental price, fees and
                      deposit.
                    </p>
                  )}
                  <SearchBar
                    trip={trip}
                    set={set}
                    submit={() => {
                      if (car && matches.includes(car)) return proceed(car);
                      choose(undefined);
                      go(2);
                    }}
                    label={car ? "Confirm Car & Continue" : "Choose a car"}
                  />
                  {car && (
                    <button
                      className="quote-link"
                      onClick={() => {
                        track("request_quote");
                        go(3);
                      }}
                    >
                      Request a Quote
                    </button>
                  )}
                  <a
                    href={wa(
                      "Please quote for " +
                        (car?.name || "a car") +
                        " in " +
                        summary(trip),
                    )}
                  >
                    Get price on WhatsApp
                  </a>{" "}
                  · <a href={"tel:+91" + phone}>Call now</a>
                </div>
              </div>
            ) : (
              <>
                <button onClick={() => go(1)}>Edit trip</button>
                <p>{summary(trip)}</p>
                {stage === 2 ? (
                  <>
                    <p>The team will confirm pricing and availability.</p>
                    {matches.length === 0 && (
                      <p>No matching seats. Edit your trip to see more cars.</p>
                    )}
                    {[...matches]
                      .sort((a, b) => Number(b === car) - Number(a === car))
                      .map((c) => (
                        <button
                          key={c.name}
                          className="choice"
                          onClick={() => {
                            change(c);
                          }}
                        >
                          <img src={c.image} alt="" />
                          {c.name}{" "}
                          {c.transmission !== "Enquire" &&
                          !c.name.includes(c.transmission)
                            ? " · " + c.transmission
                            : ""}
                          <ArrowRight />
                        </button>
                      ))}
                  </>
                ) : (
                  <>
                    <button onClick={() => go(2)}>Change vehicle</button>
                    <Lead
                      car={car}
                      trip={trip}
                      subject={
                        "Self-drive rental · " +
                        car?.name +
                        " · " +
                        summary(trip)
                      }
                    />
                  </>
                )}
              </>
            )}
            {stage === 1 && car && (
              <>
                <h3>Similar cars</h3>
                {cars
                  .filter(
                    (c) =>
                      !paused.includes(c.name) &&
                      c.type === car.type &&
                      c !== car,
                  )
                  .slice(0, 3)
                  .map((c) => (
                    <button
                      className="choice"
                      key={c.name}
                      onClick={() => change(c)}
                    >
                      <img src={c.image} alt="" />
                      {c.name}
                    </button>
                  ))}
              </>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
export function Specs({ car: c }: { car: Car }) {
  return (
    <p className="spec">
      <Users />
      {[c.seats + " seats", c.fuel, c.transmission]
        .filter((v) => v !== "Enquire")
        .join(" · ")}
      {(c.fuel === "Enquire" || c.transmission === "Enquire") && (
        <span className="missing">
          Ask about{" "}
          {[
            c.fuel === "Enquire" ? "fuel" : "",
            c.transmission === "Enquire" ? "transmission" : "",
          ]
            .filter(Boolean)
            .join(" & ")}
        </span>
      )}
    </p>
  );
}

const extras: Record<string, string[]> = {
  "/auto21.webp": ["/auto22.webp", "/auto24.webp"],
  "/auto12.webp": ["/auto25.webp"],
  "/auto3.webp": ["/auto30.webp"],
  "/auto5.webp": ["/auto6.webp"],
  "/auto7.webp": ["/auto9.webp"],
  "/auto28.webp": ["/auto29.webp"],
};
function Gallery({ car }: { car: Car }) {
  const [photo, pick] = useState(car.image);
  return (
    <>
      <img className="vehicle" src={photo} alt={car.name} />
      {extras[car.image] && (
        <div className="flex gap-3 my-3">
          {[car.image, ...extras[car.image]].map((src, i) => (
            <button
              key={src}
              aria-pressed={photo === src}
              aria-label={"Photo " + (i + 1)}
              onClick={() => pick(src)}
            >
              <img width="70" src={src} alt="" />
            </button>
          ))}
        </div>
      )}
    </>
  );
}
