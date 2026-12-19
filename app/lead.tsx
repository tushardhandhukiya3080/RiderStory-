"use client";
import { useRef, useState, FormEvent } from "react";
import {
  api,
  track,
  useAccount,
  Marketing,
  Permission,
  Preview,
  issue,
} from "./client";
import { cities, phone, wa } from "./data";
import { Car, Trip } from "./trip";
import { ArrowRight, CheckCircle2 } from "lucide-react";
export function Lead({
  subject = "",
  tel = phone,
  host = false,
  trip,
  car,
  welcome = false,
  preferred = "",
}: {
  subject?: string;
  tel?: string;
  host?: boolean;
  trip?: Trip;
  car?: Car;
  welcome?: boolean;
  preferred?: string;
}) {
  const { user, local } = useAccount(),
    [busy, wait] = useState(false),
    [error, note] = useState(""),
    [result, save] = useState<{ id: string; message: string } | null>(null);
  const key = useRef("");
  const source = host
    ? "Hosting"
    : welcome
      ? "Welcome Popup"
      : car
        ? "Vehicle Quote"
        : "Contact";
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    wait(true);
    note("");
    const data = new FormData(e.currentTarget),
      val = (k: string) => String(data.get(k) || "").trim();
    try {
      let mobile = val("Mobile").replace(/[ ()-]/g, "");
      if (/^\d{10}$/.test(mobile)) mobile = "+91" + mobile;
      if (!/^\+[1-9]\d{7,14}$/.test(mobile))
        throw Error("Enter 10 digits or include your country code.");
      if (!data.getAll("channels").length)
        throw Error("Choose a contact channel.");
      const name = val("Name"),
        city = val("city"),
        vehicle = host ? val("brand") + " " + val("model") : car?.name || "";
      const details = [
        subject,
        host ? val("year") + " · " + val("modelType") : "",
        val("Notes"),
      ]
        .filter(Boolean)
        .join("\n");
      key.current ||= crypto.randomUUID();
      const r = await api("lead", {
        key: key.current,
        name,
        mobile,
        email: val("Email"),
        city,
        car: vehicle,
        trip: trip
          ? { ...trip, city, point: city === trip.city ? trip.point : "" }
          : null,
        details,
        source,
        marketing: data.getAll("marketing"),
        channels: data.getAll("channels"),
        consent: true,
        website: val("website"),
      });
      sessionStorage.rsSubmitted = "1";
      track(host ? "hosting_enquiry" : "lead_submitted");
      save({
        id: r.id,
        message: [
          host
            ? "I’d like to host my car."
            : "I am interested in renting a self-drive car.",
          "Name: " + name,
          vehicle && "Vehicle: " + vehicle,
          city && (host ? "City: " : "Pickup City: ") + city,
          trip?.start &&
            "Pickup Date: " + trip.start.replace("T", " ") + " IST",
          trip?.end && "Return Date: " + trip.end.replace("T", " ") + " IST",
          details,
          "Please share availability and pricing.",
        ]
          .filter(Boolean)
          .join("\n"),
      });
    } catch (e) {
      note(issue(e));
    } finally {
      wait(false);
    }
  }
  if (result)
    return (
      <div className="receipt" role="status">
        <CheckCircle2 />
        <h3>{local ? "Enquiry saved locally" : "Enquiry received"}</h3>
        <p>
          {result.id} ·{" "}
          {local
            ? "No message has been sent to the rental team."
            : "The team will review your request."}
        </p>
        <a className="btn" href={wa(result.message, tel)}>
          Continue on WhatsApp <ArrowRight />
        </a>
      </div>
    );
  return (
    <form onSubmit={send} className="lead capture">
      <Preview />
      {car && <b>{car.name}</b>}
      <input name="website" hidden autoComplete="off" tabIndex={-1} />
      <label>
        Full name
        <input
          required
          name="Name"
          minLength={2}
          maxLength={90}
          defaultValue={user?.name}
          autoComplete="name"
        />
      </label>
      <label>
        Mobile number
        <input
          required
          name="Mobile"
          type="tel"
          autoComplete="tel"
          defaultValue={user?.mobile}
          placeholder="+91"
          maxLength={20}
        />
      </label>
      <label>
        Email address (optional)
        <input
          type="email"
          name="Email"
          autoComplete="email"
          defaultValue={user?.email}
        />
      </label>
      <label>
        {welcome ? "Preferred city (optional)" : host ? "City" : "Pickup city"}
        <select
          name="city"
          required={!welcome}
          defaultValue={preferred || trip?.city || user?.city || ""}
        >
          <option value="">Select city</option>
          {cities.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      {host && (
        <>
          {["Vehicle brand", "Vehicle model", "Manufacturing year"].map(
            (n, i) => (
              <label key={n}>
                {n}
                <input
                  required
                  type={i === 2 ? "number" : "text"}
                  min="1900"
                  max={new Date().getFullYear()}
                  name={["brand", "model", "year"][i]}
                />
              </label>
            ),
          )}
          <label>
            Preferred hosting model
            <select name="modelType">
              <option>Monthly hosting</option>
              <option>Booking-based hosting</option>
            </select>
          </label>
        </>
      )}
      {!welcome && (
        <label>
          Special requirements (optional)
          <textarea maxLength={1000} name="Notes" />
        </label>
      )}
      <Permission />
      <Marketing />
      {error && <div role="alert">{error}</div>}
      <button className="btn" disabled={busy}>
        {busy
          ? "Saving…"
          : welcome
            ? "Get My Best Quote"
            : host
              ? "Send hosting enquiry"
              : "Request a Quote"}
        <ArrowRight />
      </button>
    </form>
  );
}
