import { useState, useRef, useEffect } from "react";
import {
  MapPin,
  ArrowRight,
  Plane,
  TrainFront,
  ArrowUpRight,
  CalendarCheck,
  CarFront,
  ShieldCheck,
  Headphones,
  KeyRound,
  Route,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import type { EmblaCarouselType } from "embla-carousel";
import {
  locations,
  groups,
  tips,
  cities,
  path,
  posts,
  site,
  branches,
  wa,
  nri,
  offer,
  pickup,
  email,
} from "./data";
import { Lead } from "./trip";
import { faq } from "./faq";
export const benefits = [
  ["Flexible Rental Plans", "Ask about a day, a weekend or a longer stay."],
  ["Well-Maintained Cars", "Choose a car maintained for regular trips."],
  ["Multiple Pickup Locations", "Arrange a city, airport or station handover."],
  ["24/7 Customer Support", "Call the team at any hour during your trip."],
  [
    "Wide Range of Cars",
    "Compare compact city cars with seven-seat family options.",
  ],
  ["Easy Booking", "Send one enquiry with your route, dates and car."],
];
export const icons = [
  CalendarCheck,
  ShieldCheck,
  MapPin,
  Headphones,
  CarFront,
  KeyRound,
];
export function Photo({ id }: { id: string }) {
  return (
    <img
      width="413"
      height="412"
      loading="lazy"
      className="photo"
      alt={
        id === "trip"
          ? "Travelling through Gujarat"
          : id === "host"
            ? "Car hosting in Gujarat"
            : id === "airport"
              ? "Airport pickup"
              : id
      }
      src={"/" + id.toLowerCase() + ".webp"}
    />
  );
}
export function Difference({ about = false }: { about?: boolean }) {
  const H = about ? "h1" : "h2";
  return (
    <section className="wrap pair">
      <Photo id="trip" />
      <div>
        <small>THE RIDER’S STORY DIFFERENCE</small>
        <H>
          {about
            ? "Built for People Who Love the Open Road."
            : "More Freedom. Better Journeys."}
        </H>
        {about && (
          <p>
            Rider’s Story began in August 2023 in Gujarat. Our goal is simple.
            You decide when to leave, who travels with you and where to stop.
            Our team helps match you with a car and a convenient place to
            collect it.
          </p>
        )}
        {benefits.map(([b, d], i) => {
          const Icon = icons[i];
          return (
            <div className="benefit" key={b}>
              <Icon />
              <div>
                <b>{b}</b>
                <p>{d}</p>
              </div>
            </div>
          );
        })}
        <a className="btn" href={about ? "/contact-us/" : "/about-us/"}>
          {about ? "Contact us" : "About us"}
          <ArrowRight />
        </a>
      </div>
    </section>
  );
}
export function Steps() {
  return (
    <div className="tint">
      <section className="wrap">
        <h2>Get Behind the Wheel in 4 Easy Steps</h2>
        <div className="steps">
          {[
            ["Choose Your City", "Set your pickup city and dates."],
            ["Pick Your Car", "Compare models, seats and fuel."],
            [
              "Confirm Your Booking",
              "Check availability and pricing with the team.",
            ],
            [
              "Start Your Journey",
              "Complete the paperwork and collect your keys.",
            ],
          ].map(([b, d], i) => {
            const Icon = [MapPin, CarFront, CalendarCheck, Route][i];
            return (
              <div key={b}>
                <small>
                  <Icon /> 0{i + 1}
                </small>
                <h3>{b}</h3>
                <p>{d}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
export function Links({ group }: { group: number }) {
  return (
    <div>
      {locations
        .filter((l) => l.group === group)
        .map((l) => (
          <a key={l.slug} href={path(l.slug)}>
            {l.name}
          </a>
        ))}
    </div>
  );
}
export function Places() {
  const [tab, select] = useState(1);
  return (
    <>
      <section className="wrap">
        <h2>Where Will Your Story Begin?</h2>
        <div className="places">
          {locations.slice(0, 5).map((l) => (
            <a href={path(l.slug)} key={l.name}>
              <Photo id={l.name} />
              <div>
                <h3>{l.name}</h3>Explore Cars <ArrowUpRight />
              </div>
            </a>
          ))}
        </div>
      </section>
      <section className="wrap pair" id="arrive">
        <Photo id="airport" />
        <div>
          <h2>Arrive. Pick Up. Drive.</h2>
          <div className="tabs">
            {[1, 2].map((i) => (
              <button
                aria-pressed={tab === i}
                className={tab === i ? "active" : ""}
                onClick={() => select(i)}
                key={i}
              >
                {i === 1 ? <Plane /> : <TrainFront />} {groups[i].slice(0, -1)}{" "}
                Rentals
              </button>
            ))}
          </div>
          <Links group={tab} />
          <p>{pickup}</p>
          <a
            href={wa(
              "I’d like to plan a pickup. Please share options for " +
                groups[tab],
            )}
            className="btn"
          >
            Plan Your Pickup <ArrowRight />
          </a>
        </div>
      </section>
    </>
  );
}
export function Offer() {
  return offer.enabled ? (
    <section className="wrap dark promo">
      <small>NRI RENTALS</small>
      <h2>Coming Home to Gujarat?</h2>
      <p>
        Ask about current offers, eligibility and documents before your flight.
      </p>
      <a className="btn light" href={nri}>
        Enquire on WhatsApp
      </a>
    </section>
  ) : null;
}
export function Host({ full = false }: { full?: boolean }) {
  const H = full ? "h1" : "h2";
  return (
    <>
      <div className="dark">
        <section className="wrap pair">
          <Photo id="host" />
          <div>
            <small>RIDER’S STORY HOSTING PROGRAMME</small>
            <H>Turn Your Parked Car Into an Earning Opportunity.</H>
            <p>
              Partner with Rider’s Story and choose how often your car goes out
              on rent.
            </p>
            <div className="models">
              <div>
                <b>Monthly Hosting</b>
                <p>We manage rentals under a monthly agreement.</p>
              </div>
              <div>
                <b>Booking-Based Hosting</b>
                <p>Make your car available for individual confirmed trips.</p>
              </div>
            </div>
            <a
              className="btn light"
              href={full ? "#host" : "/hosting-program/"}
            >
              Become a Host <ArrowRight />
            </a>
          </div>
        </section>
      </div>
      {full && (
        <>
          <section className="wrap pair" id="host">
            <div>
              <h2>How hosting works</h2>
              <p>
                Share your vehicle details. Our team will review eligibility,
                discuss availability and explain the agreement before you hand
                over your car.
              </p>
              {[
                [
                  "Which vehicles qualify?",
                  "Send the make, model, city and year for an individual assessment.",
                ],
                [
                  "Who covers ordinary wear?",
                  "The owner covers normal wear, including routine tyre wear.",
                ],
                [
                  "Can I choose individual dates?",
                  "Ask about booking-based hosting to arrange individual handovers.",
                ],
              ].map(([q, a]) => (
                <details key={q}>
                  <summary>{q}</summary>
                  <p>{a}</p>
                </details>
              ))}
              <a href={site + "terms-conditions-host/"}>Host terms ↗</a>
            </div>
            <Lead subject="I’d like to host my car." host />
          </section>
          <Reviews host />
        </>
      )}
    </>
  );
}
export function Reviews({ host = false }: { host?: boolean }) {
  const ref = useRef<HTMLDivElement>(null),
    [api, set] = useState<EmblaCarouselType>();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let cancelled = false,
      carousel: EmblaCarouselType | undefined;
    const init = () =>
      import("embla-carousel").then(({ default: Embla }) => {
        if (cancelled || carousel) return;
        carousel = Embla(el, { align: "start", loop: true });
        set(carousel);
      });
    const watch = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          watch.disconnect();
          void init();
        }
      },
      { rootMargin: "600px" },
    );
    watch.observe(el);
    return () => {
      cancelled = true;
      watch.disconnect();
      carousel?.destroy();
    };
  }, []);
  return (
    <section className="wrap">
      <div className="between">
        <h2>{host ? "Meet Our Hosts" : "Stories From Our Drivers"}</h2>
        <div className="flex">
          <button aria-label="Previous" onClick={() => api?.scrollPrev()}>
            <ChevronLeft />
          </button>
          <button aria-label="Next" onClick={() => api?.scrollNext()}>
            <ChevronRight />
          </button>
        </div>
      </div>
      <div className="overflow-hidden" ref={ref}>
        <div className="flex">
          {(host
            ? [
                [
                  "Nitin Joshi",
                  "The team is highly professional and transparent in all their processes.",
                ],
                ["Vipin Goswami", "They’ve made car hosting incredibly easy."],
                [
                  "Vandit Rawal",
                  "Top-notch customer service and transparency!",
                ],
              ]
            : [
                ["Yash Jethwani", "Excellent service and clean car provided."],
                [
                  "Shivika Bhardwaj",
                  "Wonderful Service, great car, well maintained",
                ],
                ["Kshitij Varma", "Good service, with minimal charges"],
                ["Jaiwardhan Singh", "Nice cars and service"],
              ]
          ).map(([name, quote]) => (
            <blockquote key={name}>
              “{quote}”
              <p>
                {name} · {host ? "Host" : "Google review"}
              </p>
            </blockquote>
          ))}
        </div>
      </div>
    </section>
  );
}
export function FAQ() {
  return (
    <section className="wrap pair questions">
      <div>
        <small>RENTAL FAQ</small>
        <h2>Questions Before You Drive?</h2>
        <a href={site + "terms-conditions/"}>Full rental terms ↗</a>
      </div>
      <div>
        {faq.map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
export function Blog({ full = false }: { full?: boolean }) {
  const H = full ? "h1" : "h2";
  return (
    <section className="wrap">
      <H>Road Trips, Tips & Travel Stories</H>
      <div className="cards">
        {posts.map(([slug, title, date, img]) => (
          <a href={site + slug + "/"} key={slug}>
            <Photo id={img} />
            <small>TRAVEL GUIDE · {date}</small>
            <h3>{title}</h3>Read More <ArrowUpRight />
          </a>
        ))}
      </div>
      <a className="btn" href={full ? "#archive" : "/blogs/"}>
        View All Articles <ArrowRight />
      </a>
    </section>
  );
}
export function Contact() {
  const [index, choose] = useState(0),
    [name, tel, address] = branches[index],
    dest = encodeURIComponent(address);
  return (
    <section className="wrap">
      <h1>Contact Rider’s Story</h1>
      <div className="tabs">
        {branches.map(([b], i) => (
          <button
            key={b}
            aria-pressed={i === index}
            className={i === index ? "active" : ""}
            onClick={() => choose(i)}
          >
            {b}
          </button>
        ))}
      </div>
      <div className="pair">
        <div>
          <h2>{name}</h2>
          <p>{address}</p>
          <a href={"tel:+91" + tel}>+91 {tel}</a>
          {!index && (
            <>
              {" "}
              · <a href="tel:+917016597785">+91 7016597785</a>
            </>
          )}
          <br />
          <a href={"mailto:" + email}>{email}</a>
          <p>
            <a href={wa("Please help me plan a rental in " + name, tel)}>
              WhatsApp
            </a>{" "}
            ·{" "}
            <a
              href={
                "https://www.google.com/maps/dir/?api=1&destination=" + dest
              }
            >
              Get Directions ↗
            </a>
          </p>
          <iframe
            title={name + " map"}
            src={"https://maps.google.com/maps?q=" + dest + "&output=embed"}
            width="100%"
            height="270"
            loading="lazy"
          />
        </div>
        <div>
          <h3>Request pricing</h3>
          <Lead
            preferred={name}
            key={name}
            subject={"Rental estimate for " + name}
            tel={tel}
          />
        </div>
      </div>
    </section>
  );
}
