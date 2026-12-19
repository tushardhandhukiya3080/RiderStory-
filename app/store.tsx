"use client";
import dynamic from "next/dynamic";
const Auth = dynamic(() => import("./access").then((m) => m.Auth), {
  loading: () => <p role="status">Loading sign-in…</p>,
});
const Cover = dynamic(() => import("./access").then((m) => m.Photo));
import { Content, Links as ContextLinks } from "./seo/content";
import { AccountMenu, api, issue, useAccount, Privacy } from "./client";
import { Modal, Lead } from "./trip";
import { days, titleFor } from "./model";
import vehicles from "../catalog.json";
import { ChatDraft } from "./whatsapp";
import { useState, useEffect } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  MapPin,
  Phone,
  Menu,
  X,
  ChevronDown,
  TicketPercent,
  Check,
  ShieldCheck,
  Clock,
  Car,
} from "lucide-react";
import { Button } from "./button";

import {
  cities,
  groups,
  locations,
  tips,
  nav,
  path,
  wa,
  nri,
  offer,
  pickup,
  phone,
  email,
  site,
} from "./data";
import {
  Trip,
  blank,
  SearchBar,
  summary,
  Details,
  Car as Model,
  track,
} from "./trip";
import { Fleet, Categories } from "./fleet";
import {
  Photo,
  Links,
  benefits,
  icons,
  Difference,
  Steps,
  Places,
  Host,
  Reviews,
  Offer,
  FAQ,
  Blog,
  Contact,
} from "./sections";
const call = "tel:+91" + phone,
  chat = wa("I’d like to enquire about a self-drive rental."),
  logo = (
    <a href="/" className="logo">
      <img width="132" height="68" src="/brand.webp" alt="Rider’s Story" />
    </a>
  );
function Whats() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M12 1a11 11 0 0 0-9.5 16.5L1 23l5.7-1.5A11 11 0 1 0 12 1Zm0 2a9 9 0 1 1-4.9 16.6l-3.3.9.9-3.3A9 9 0 0 1 12 3Z" />
      <path d="M7 7q1-1 2 0l1 2.5q.1.5-1 1.5 1.2 2.5 4.1 3.5l1.3-1.4 3 1.4q.5 3-3 3Q8 16 6.5 10 6 8 7 7" />
    </svg>
  );
}
export default function Store({ slug, page }: { slug: string; page: any }) {
  const place = locations.find((l) => l.slug === slug);
  const [menu, toggle] = useState(false),
    [mega, drop] = useState(false),
    [bar, show] = useState(offer.enabled),
    [trip, save] = useState({
      ...blank,
      city: page.city || cities[0],
      point: place?.name || "",
    }),
    [dialog, open] = useState<{ car?: Model } | null>(null);
  const [saveError, report] = useState("");
  const [sheet, popup] = useState(""),
    { user, ready, offer: promo } = useAccount();
  function login(signup = false) {
    toggle(false);
    popup(signup ? "signup" : "login");
  }
  function dismiss() {
    if (sheet === "offer") localStorage.rsDismiss = String(Date.now());
    popup("");
  }
  useEffect(() => {
    if (!ready) return;
    const target = new URLSearchParams(location.search).get("account");
    if (target && days.includes(target) && !user) {
      popup("login");
      history.replaceState({}, "", location.pathname);
      sessionStorage.rsTarget = target;
    }
  }, [ready]);
  useEffect(() => {
    if (
      !ready ||
      user ||
      sheet ||
      dialog ||
      menu ||
      !promo.enabled ||
      slug !== ""
    )
      return;
    function engage() {
      if (
        sessionStorage.rsShown ||
        sessionStorage.rsSubmitted ||
        Date.now() - Number(localStorage.rsDismiss || 0) < 604800000 ||
        document.querySelector("dialog[open]") ||
        document.activeElement?.closest("form") ||
        document.hidden
      )
        return;
      if (
        scrollY >
        0.4 * (document.documentElement.scrollHeight - innerHeight)
      ) {
        sessionStorage.rsShown = "1";
        popup("offer");
      }
    }
    window.addEventListener("scroll", engage);
    return () => window.removeEventListener("scroll", engage);
  }, [ready, user, sheet, dialog, menu, promo, slug]);
  const book = () => {
    toggle(false);
    drop(false);
    const saved = JSON.parse(sessionStorage.progress || "null");
    open({ car: vehicles.find((c) => c.name === saved?.car) });
  };
  function set(t: Trip) {
    save(t);
    sessionStorage.setItem("trip", JSON.stringify(t));
  }
  useEffect(() => {
    const stored = sessionStorage.getItem("trip");
    const t = stored ? JSON.parse(stored) : blank;
    if (place) {
      set({ ...t, city: place.city, point: place.name });
      track("location_selected", place.city);
    } else if (page.city) set({ ...t, city: page.city, point: "" });
    else save(t);
    if (sessionStorage.hide) show(false);
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        drop(false);
        toggle(false);
      }
    }
    function click(e: MouseEvent) {
      const a = (e.target as Element).closest("a");
      if (!e.composedPath().includes(document.querySelector("header")!)) {
        drop(false);
        toggle(false);
      }
      if (a?.href.startsWith("tel:")) track("phone_click");
      if (a?.href.startsWith("https://wa.me")) track("whatsapp_click");
    }
    document.addEventListener("keydown", key);
    document.addEventListener("click", click);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("click", click);
    };
  }, []);
  const props = { trip, set },
    fleet = (
      <Fleet
        {...props}
        full={slug === "fleets"}
        open={(car, select) => {
          if (select) {
            sessionStorage.progress = JSON.stringify({ car: car.name, trip });

            if (user)
              void api("selection", { car: car.name, trip }).catch((e) =>
                report(issue(e)),
              );
          }
          track("vehicle_detail", car.name);
          open({ car });
        }}
      />
    );
  const search = (
    <SearchBar
      {...props}
      submit={() => {
        track("vehicle_search", trip.city);
        set(trip);
        window.location.assign("/fleets/");
      }}
    />
  );
  const actions = (
    <div className="actions">
      <a className="btn" href="/fleets/">
        Explore Our Cars <ArrowUpRight />
      </a>
      <a
        className="whats-link"
        href={
          trip.start || trip.point
            ? wa(
                "I’d like to enquire about a self-drive rental in " +
                  summary(trip),
              )
            : chat
        }
      >
        <Whats />
        Chat on WhatsApp
      </a>
    </div>
  );
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      {bar && (
        <div className="announcement">
          <TicketPercent />
          <span>{offer.text}</span>
          <a href={nri}>
            Enquire <ArrowRight />
          </a>
          <button
            aria-label="Dismiss offer"
            onClick={() => {
              show(false);
              sessionStorage.hide = "1";
            }}
          >
            <X />
          </button>
        </div>
      )}
      <header>
        <div className="wrap between">
          {logo}
          <nav className={menu ? "opened" : ""}>
            {Object.keys(nav)
              .slice(0, 6)
              .map((k) =>
                k === "locations" ? (
                  <div key={k}>
                    <button aria-expanded={mega} onClick={() => drop(!mega)}>
                      Locations <ChevronDown />
                    </button>
                    {mega && (
                      <div className="mega">
                        {groups.map((g, i) => (
                          <details key={g} open={!menu}>
                            <summary>{g}</summary>
                            <Links group={i} />
                          </details>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <a
                    key={k}
                    aria-current={slug === k ? "page" : undefined}
                    className={slug === k ? "current" : ""}
                    href={path(k)}
                  >
                    {nav[k]}
                  </a>
                ),
              )}
            {menu && <AccountMenu login={login} />}
          </nav>
          <AccountMenu login={login} />
          <a className="telephone" href={call}>
            <Phone /> +91 95127 57485
          </a>
          <Button onClick={book}>
            Book Now <ArrowUpRight />
          </Button>
          <button
            className="hamb"
            aria-label="Menu"
            aria-expanded={menu}
            onClick={() => toggle(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <main id="main">
        {slug && (
          <div className="wrap crumb">
            <a href="/">Home</a> / {place?.name || nav[slug] || page.h1}
          </div>
        )}
        {!page.core ? (
          <Content
            page={page}
            trip={trip}
            search={search}
            select={(car) => open({ car })}
          />
        ) : !slug ? (
          <>
            <link
              rel="preload"
              as="image"
              type="image/avif"
              media="(max-width:700px)"
              href="/river960.avif"
              fetchPriority="high"
            />
            <div className="hero">
              <div className="scape">
                <picture>
                  <source
                    type="image/avif"
                    media="(max-width:700px)"
                    srcSet="/river960.avif"
                  />
                  <source
                    type="image/avif"
                    srcSet="/river1440.avif 1440w, /river1984.avif 1984w"
                    sizes="92vw"
                  />
                  <img
                    width={1984}
                    height={793}
                    fetchPriority="high"
                    sizes="(max-width:700px) 150vw, 92vw"
                    srcSet="/river960.webp 960w, /river1440.webp 1440w, /river1984.webp 1984w"
                    src="/river1440.webp"
                    alt="Emerald Mahindra Thar Roxx at the Sabarmati Riverfront in Ahmedabad"
                  />
                </picture>
              </div>
              <div className="wrap heroInner">
                <div className="pitch">
                  <small>SELF-DRIVE CAR RENTALS IN GUJARAT</small>
                  <h1>
                    Your Ride.
                    <br />
                    Your Rules.
                    <br />
                    <em>Your Story.</em>
                  </h1>
                  <p>
                    Explore Gujarat at your own pace. Choose your favourite car,
                    select your dates and start your next adventure.
                  </p>
                  {actions}
                  <div className="mini">
                    <ShieldCheck /> Flexible rentals <Clock /> 24/7 support
                  </div>
                </div>
                <div className="pin">
                  <MapPin /> Ahmedabad, Gujarat
                </div>
              </div>
            </div>
            <div className="wrap floating">{search}</div>
            <div className="wrap trust">
              {benefits.slice(0, 4).map(([title], i) => {
                const Icon = icons[i];
                return (
                  <div key={title}>
                    <Icon />
                    {title}
                  </div>
                );
              })}
            </div>
            <Categories />
            <div className="tint">{fleet}</div>
            <Difference />
            <Steps />
            <Places />
            <Offer />
            <Host />
            <Reviews />
            <FAQ />
            <Blog />
          </>
        ) : place ? (
          <>
            <section className="wrap">
              <div className="pair">
                <div>
                  <small>GUJARAT · SELF-DRIVE RENTALS</small>
                  <h1>{page.h1}</h1>
                  <p>{tips[cities.indexOf(place.city)]}</p>
                  <p>
                    {place.group === 1
                      ? "Share your flight number and expected arrival time. "
                      : place.group === 2
                        ? "Send your train number and station exit. "
                        : ""}
                    {pickup}
                  </p>
                  <a href={wa("Please arrange a pickup at " + place.name)}>
                    Enquire about {place.name} ↗
                  </a>
                </div>
                <Photo id={place.city} />
              </div>
              {search}
            </section>
            {fleet}
            <FAQ />
          </>
        ) : slug === "fleets" ? (
          fleet
        ) : slug === "contact-us" ? (
          <Contact />
        ) : slug === "hosting-program" ? (
          <Host full />
        ) : slug === "blogs" ? (
          <Blog full />
        ) : (
          <>
            <Difference about />
            <Categories />
            <Places />
            <Host />
          </>
        )}
        {page.core &&
        (page.body ||
          page.faq.length > 0 ||
          page.city ||
          page.vehicles.length ||
          slug === "fleets") ? (
          <Content
            page={page}
            trip={trip}
            search={search}
            select={(car) => open({ car })}
          />
        ) : null}
        <ContextLinks page={page} />
        <section className="ending dark">
          <div className="wrap">
            <h2>
              Every Road Has a Story.
              <br />
              Start Yours Today.
            </h2>
            <div className="actions">
              <button onClick={book} className="btn light">
                Find Your Car
              </button>
              {!slug && (
                <button
                  onClick={() => {
                    track("request_quote");
                    popup("quote");
                  }}
                >
                  Request a Quote ↗
                </button>
              )}
              <a href={chat}>
                <Whats /> Chat on WhatsApp
              </a>
            </div>
          </div>
        </section>
      </main>
      <footer className="dark">
        <div className="wrap">
          <div className="foot">
            <div>
              {logo}
              <p>Self-drive car rentals across Gujarat, India.</p>
              <a href="https://www.instagram.com/_rider_story/">Instagram</a>
              <a href="https://www.facebook.com/profile.php?id=61565894307161">
                Facebook
              </a>
            </div>
            <div>
              <b>Quick links</b>
              {Object.keys(nav)
                .filter((k) => k !== "locations")
                .map((k) => (
                  <a key={k} href={path(k)}>
                    {nav[k]}
                  </a>
                ))}
            </div>
            <div>
              <b>Locations</b>
              <Links group={0} />
            </div>
            <div>
              <b>Rentals</b>
              <Links group={1} />
              <Links group={2} />
              <a href={wa("Please quote a long-term rental.")}>
                Long-term rentals
              </a>
            </div>
            <div>
              <b>Contact</b>
              <a href={call}>+91 95127 57485</a>
              <a href={chat}>WhatsApp</a>
              <a href={"mailto:" + email}>{email}</a>
              <a href="/contact-us/">Branches & directions</a>
            </div>
          </div>
          <div className="legal">
            <button onClick={() => popup("privacy")}>Privacy choices</button> ·
            © {new Date().getFullYear()} Rider’s Story ·{" "}
            <a href={site + "privacy-policy/"}>Privacy</a> ·{" "}
            <a href={site + "terms-conditions/"}>Terms & cancellation</a>
          </div>
        </div>
      </footer>
      <a className="whats" aria-label="WhatsApp" href={chat}>
        <Whats />
      </a>
      <div className="bottom">
        <a href={call}>
          <Phone /> Call Now
        </a>
        <a href={chat}>
          <Whats /> WhatsApp
        </a>
        <button className="btn" onClick={book}>
          Book Now
        </button>
      </div>
      {dialog && (
        <Details
          saveError={saveError}
          {...props}
          initial={dialog.car}
          close={() => open(null)}
        />
      )}
      {sheet && (
        <Modal close={dismiss}>
          {sheet === "quote" ? (
            <div className="compact">
              <h2>Request a quote</h2>
              <Lead trip={trip} subject="Self-drive rental" />
            </div>
          ) : sheet === "privacy" ? (
            <Privacy close={dismiss} />
          ) : sheet === "login" || sheet === "signup" ? (
            <Auth
              initialSignup={sheet === "signup"}
              trip={trip}
              done={() => {
                const t = sessionStorage.rsTarget;
                sessionStorage.removeItem("rsTarget");
                if (days.includes(t)) location.assign(titleFor(t));
                dismiss();
              }}
            />
          ) : (
            <div className="split">
              <Cover />
              <div className="compact">
                <h2>{promo.title}</h2>
                <p>{promo.copy}</p>
                <Lead welcome />
                <button className="alt" onClick={dismiss}>
                  Continue Browsing
                </button>
              </div>
            </div>
          )}
        </Modal>
      )}
      <ChatDraft />
    </>
  );
}
