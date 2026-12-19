import Image from "next/image";
import { site, phone, branches, path, wa } from "../data";
import cars from "../../catalog.json";
import { Lead, Car, Trip } from "../trip";

export function Links({ page: p }: { page: any }) {
  const langs = Object.entries(p.languages).filter(([k]) => k !== "x-default");
  return (
    <>
      {langs.length > 1 && (
        <div className="wrap route-links">
          {langs.map(([lang, url]) => (
            <a key={lang} href={new URL(String(url)).pathname} hrefLang={lang}>
              {
                (
                  {
                    "en-IN": "English",
                    "gu-IN": "ગુજરાતી",
                    "hi-IN": "हिन्दी",
                  } as any
                )[lang]
              }
            </a>
          ))}
        </div>
      )}
      {p.links.length > 0 && (
        <section className="wrap">
          <h2>{p.city ? "Explore " + p.city : "Related pages"}</h2>
          <div className="route-links">
            {p.links.map(([s, t]) => (
              <a key={s} href={path(s)}>
                {t} ↗
              </a>
            ))}
          </div>
        </section>
      )}
      {p.slug === "blogs" && (
        <section id="archive" className="wrap">
          <h2>More from the archive</h2>
          <div className="route-links">
            {p.archive.map((x: any) => (
              <a key={x.slug} href={site + x.slug + "/"}>
                {x.title}
              </a>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
export function Content({
  page: p,
  trip,
  select,
  search,
}: {
  page: any;
  trip: Trip;
  select: (c: Car) => void;
  search: React.ReactNode;
}) {
  const branch = branches.find((x) => x[0] === p.city),
    tel = branch?.[1] || phone,
    models = cars.filter((c) => p.vehicles.includes(c.name));
  const article = ["article", "guide"].includes(p.kind);
  return (
    <>
      {!p.core && (
        <section className="wrap">
          <div className="pair">
            <div>
              <small>RIDER’S STORY · {p.city || "GUJARAT"}</small>
              <h1>{p.h1}</h1>
              <p>{p.intro}</p>
            </div>
            <Image
              src={p.image}
              width={960}
              height={540}
              sizes="(max-width:760px) 94vw,45vw"
              style={{ width: "100%", height: "auto", borderRadius: 18 }}
              alt={p.h1}
              priority
            />
          </div>
          {!article && search}
        </section>
      )}
      {(p.body ||
        models.length > 0 ||
        p.faq.length > 0 ||
        p.city ||
        p.slug === "fleets") && (
        <section className="wrap guide">
          {p.core && p.intro && <p>{p.intro}</p>}
          {p.body && (
            <article>
              {p.body
                .split("\n")
                .map((line: string, i: number) =>
                  line.startsWith("## ") ? (
                    <h2 key={i}>{line.slice(3)}</h2>
                  ) : (
                    <p key={i}>{line}</p>
                  ),
                )}
              <small>
                {p.author} · {p.reviewed}
              </small>
            </article>
          )}
          {p.local && <p>{p.local}</p>}
          {p.core && p.city && (
            <article>
              <h2>Before you set off</h2>
              <p>
                {
                  (
                    {
                      Ahmedabad:
                        "For an old-city visit, choose where you’ll park before heading into the heritage lanes. If one traveller arrives at Kalupur and another by air, agree on one collection point before requesting a quote.",
                      Surat:
                        "If Dumas Beach is your last stop before a flight, work backwards from check-in and leave a separate window for the vehicle handover. Ask whether pickup and return at different points are possible.",
                      Gandhinagar:
                        "For a visit to Adalaj Stepwell on the way to Ahmedabad, tell the team which city you plan to finish in. Confirm the return location before organising your onward train.",
                      Anand:
                        "For a train arrival followed by a visit to Vallabh Vidyanagar, send the station exit and luggage count with your request. Anand is a service area. Arrange the handover directly with the team.",
                      Vadodara:
                        "If you plan to visit Laxmi Vilas Palace and Champaner on the same day, check visiting hours before choosing a pickup slot. Include the time you need to be back at the station or airport.",
                    } as Record<string, string>
                  )[p.city]
                }
              </p>
              <p>
                Check{" "}
                <a href={site + "terms-conditions/"}>rental requirements</a> and
                ask about the daily distance allowance before choosing a route.
              </p>
            </article>
          )}
          {models.length > 0 && (
            <>
              <h2>Compare variants</h2>
              {models.map((c) => (
                <button
                  className="choice"
                  key={c.name}
                  onClick={() => select(c)}
                >
                  <Image width={110} height={78} src={c.image} alt={c.name} />
                  {[c.name, c.seats + " seats", c.fuel, c.transmission]
                    .filter((x) => x !== "Enquire")
                    .join(" · ")}{" "}
                  ↗
                </button>
              ))}
            </>
          )}
          {p.faq.length > 0 && (
            <>
              <h2>{p.city || "Rental"} questions</h2>
              {p.faq.map(([q, a]) => (
                <details className="rental-info" key={q}>
                  <summary>{q}</summary>
                  <p>{a}</p>
                </details>
              ))}
            </>
          )}
          {article && (
            <div className="route-links">
              <a href="/fleets/">{p.cta || "Compare cars"}</a>
            </div>
          )}
          {!article && (
            <div className="pair quote-section">
              <div>
                <small>PLAN YOUR PICKUP</small>
                <h2>{p.cta || "Request a quote"}</h2>
                <p>
                  Tell us your dates and preferred car. We’ll check local
                  options before you make plans.
                </p>
                {branch && (
                  <p>
                    <a
                      href={
                        "https://www.google.com/maps/search/?api=1&query=" +
                        encodeURIComponent(branch[2])
                      }
                    >
                      {branch[2]} ↗
                    </a>
                  </p>
                )}
                <div className="route-links">
                  <a href={"tel:+91" + tel}>Call +91 {tel}</a>
                  <a
                    href={wa(
                      "Please help me plan a rental " +
                        (p.city ? "in " + p.city : "") +
                        " " +
                        (models[0]?.name || ""),
                    )}
                  >
                    WhatsApp
                  </a>
                  <a href="/fleets/">Compare cars</a>
                </div>
              </div>
              <Lead
                trip={trip}
                preferred={p.city}
                car={models.length === 1 ? models[0] : undefined}
                subject={p.h1}
                host={p.kind === "hosting"}
              />
            </div>
          )}
        </section>
      )}
    </>
  );
}
