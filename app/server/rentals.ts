import { z } from "zod";
import { Q, member, id, digest, requireOK, audit, settings } from "./db";
import { contact, telephone } from "./identity";
import { enqueue } from "./notifications";
import { cities, locations } from "../data";
import { channels, sources } from "../model";
import catalog from "../../catalog.json";
export const known = (n: string) => catalog.some((c) => c.name === n);
const tripSchema = z.object({
  city: z.string().refine((c) => cities.includes(c)),
  point: z.string().max(100),
  start: z.string().max(16),
  end: z.string().max(16),
  seats: z.enum(["Any", "4", "5", "7"]),
});
const date = (v: string) => {
  const ms = Date.parse(v + "Z");
  requireOK(
    Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 16) === v,
    "Check trip dates.",
  );
  return ms;
};
const choices = z.array(z.enum(channels)).min(1).max(4);
const json = JSON.stringify;
async function newLead(
  q: Q,
  b: any,
  customer: string | null,
  booking: string | null = null,
) {
  const c = contact.parse(b),
    mobile = telephone.parse(b.mobile);
  const source = z.enum(sources).parse(b.source),
    requestKey = z.string().min(12).max(100).parse(b.key);
  const permissions = choices.parse(b.channels);
  requireOK(
    !b.website &&
      b.consent === true &&
      (!permissions.includes("Email") || c.email),
    "Check your contact choices and consent.",
  );
  const trip = b.trip ? tripSchema.parse(b.trip) : null;
  const car = z
    .string()
    .trim()
    .max(100)
    .parse(b.car || "");
  const details = z
    .string()
    .max(1800)
    .parse(b.details || "");
  if (source === "Hosting")
    requireOK(car && c.city && details, "Enter vehicle details.");
  if (source === "Vehicle Quote")
    requireOK(known(car) && c.city, "Select a car and city.");
  if (!booking)
    requireOK(
      ["Welcome Popup", "Hosting", "Vehicle Quote", "Contact"].includes(
        source,
      ) ||
        (customer && ["Correction", "Deletion"].includes(source)),
      "Incorrect lead source.",
    );
  const ref = id("LD"),
    visitor = b.visitor || null;
  const campaign = visitor
    ? (
        await q(
          "select campaign from events where visitor=$1 and campaign<>'' order by created limit 1",
          [visitor],
        )
      )[0]?.campaign
    : "";
  const [created] = await q(
    "insert into leads(id,request_key,customer,booking,source,name,mobile,email,city,car,trip,details,status,channels,marketing,campaign,visitor) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) on conflict(request_key) do nothing returning id",
    [
      ref,
      requestKey,
      customer,
      booking,
      source,
      c.name,
      mobile,
      c.email,
      c.city,
      car,
      trip ? json(trip) : null,
      details,
      booking ? "Booking Requested" : "New Lead",
      json(permissions),
      json(c.marketing),
      campaign || "",
      visitor,
    ],
  );
  if (!created) {
    const [previous] = await q(
      "select id from leads where request_key=$1 and mobile=$2 and source=$3",
      [requestKey, mobile, source],
    );
    requireOK(previous, "Please refresh this enquiry.", 409);
    return previous.id;
  }
  await enqueue(
    q,
    ref,
    !!c.email && permissions.includes("Email"),
    permissions.includes("WhatsApp"),
  );
  return ref;
}
export async function rental(q: Q, a: string, b: any, customer?: string) {
  if (a === "lead") {
    let owner = null;
    if (customer) {
      const [p] = await q("select mobile from customers where id=$1", [
        customer,
      ]);
      if (p?.mobile === b.mobile) owner = customer;
    }
    return { id: await newLead(q, b, owner) };
  }
  requireOK(customer, "Please log in to continue.", 401);
  const paused = (await settings(q)).paused || [];
  await member(q, customer);
  const [p] = await q(
    "select id,name,mobile,email,verified,email_verified,city,marketing,status,saved from customers where id=$1",
    [customer],
  );
  requireOK(p && p.status !== "Disabled", "Please log in again.", 401);
  if (a === "me")
    return {
      user: {
        name: p.name,
        mobile: p.mobile,
        email: p.email,
        verified: p.verified,
        email_verified: p.email_verified,
        city: p.city,
        marketing: p.marketing,
        saved: p.saved,
        role: "customer",
      },
      bookings: await q(
        "select id,car,trip,minutes,amount,status,step,created,updated,submitted from bookings where customer=$1 order by updated desc",
        [customer],
      ),
    };
  if (a === "save") {
    const names = z.array(z.string().refine(known)).max(40).parse(b.saved);
    await q("update customers set saved=$1 where id=$2", [
      json([...new Set(names)]),
      customer,
    ]);
    return { ok: true };
  }
  if (a === "profile") {
    const data = contact.parse(b);
    requireOK(
      !p.email_verified || data.email === p.email,
      "Keep your verified sign-in email.",
    );
    await q(
      "update customers set name=$1,city=$2,email_verified=(email=$3 and email_verified),email=$3,marketing=$4 where id=$5",
      [data.name, data.city, data.email, json(data.marketing), customer],
    );
    await q("reset role");
    await q("update leads set marketing=$1,updated=now() where customer=$2", [
      json(data.marketing),
      customer,
    ]);
    await audit(q, customer, "Profile & preferences updated");
    return { ok: true };
  }
  if (a === "privacy") {
    const deletion = b.source === "Deletion";
    if (deletion)
      await q(
        "update customers set status='Deletion requested',marketing='[]' where id=$1",
        [customer],
      );
    await q("reset role");
    if (deletion)
      await q("update leads set marketing='[]' where customer=$1", [customer]);
    const ref = await newLead(
      q,
      {
        ...p,
        key: b.key,
        marketing: [],
        source: deletion ? "Deletion" : "Correction",
        details: b.details,
        channels: ["Call"],
        consent: true,
      },
      customer,
    );
    await audit(q, customer, "Privacy request", ref);
    return { id: ref };
  }
  if (a === "cancel") {
    const [found] = await q(
      "update bookings set step='Cancellation requested',updated=now() where id=$1 and customer=$2 and status in ('Pending','Confirmed') and step!='Cancellation requested' returning id",
      [b.id, customer],
    );
    requireOK(found, "Cancellation request unavailable.");
    await q("reset role");
    await audit(q, customer, "Cancellation requested", found.id);
    return { id: found.id };
  }
  if (a === "discard") {
    const [found] = await q(
      "update bookings set status='Discarded',updated=now() where id=$1 and customer=$2 and status='Draft' returning id",
      [b.id, customer],
    );
    requireOK(found, "Draft unavailable.");
    return { ok: true };
  }
  requireOK(
    a === "draft" || a === "submit" || a === "selection",
    "Invalid action.",
  );
  const car = catalog.find((c) => c.name === b.car),
    trip = tripSchema.parse(b.trip);
  requireOK(
    car && !paused.includes(car.name),
    "This model is paused. Select another vehicle.",
  );
  requireOK(
    trip.seats === "Any" || String(car.seats) === trip.seats,
    "Check seating preference.",
  );
  requireOK(
    !trip.point ||
      locations.some((l) => l.city === trip.city && l.name === trip.point),
    "Choose a pickup point in this city.",
  );
  const selection = digest(json(["selection", car.name]));
  if (a === "selection") {
    const minutes =
      trip.start && trip.end
        ? Math.max(0, (date(trip.end) - date(trip.start)) / 60000)
        : 0;
    await q(
      "insert into bookings(id,customer,car,trip,minutes,step,fingerprint) values($1,$2,$3,$4,$5,'Selected',$6) on conflict(customer,fingerprint) do update set trip=excluded.trip,minutes=excluded.minutes,status='Draft',updated=now()",
      [id("RS"), customer, car.name, json(trip), minutes, selection],
    );
    return { ok: true };
  }
  await q(
    "update bookings set status='Discarded' where customer=$1 and fingerprint=$2 and status='Draft'",
    [customer, selection],
  );
  const minutes = (date(trip.end) - date(trip.start)) / 60000;
  requireOK(
    minutes > 0 && date(trip.start) > Date.now() + 330 * 60000,
    "Choose future pickup and return dates in India.",
  );
  const finger = digest(json([car.name, trip.city, trip.start, trip.end]));
  const [book] = await q(
    "insert into bookings(id,customer,car,trip,minutes,step,fingerprint) values($1,$2,$3,$4,$5,'Summary',$6) on conflict(customer,fingerprint) do update set updated=case when bookings.status in ('Draft','Discarded') then now() else bookings.updated end, status=case when bookings.status='Discarded' then 'Draft' else bookings.status end,trip=case when bookings.status in ('Draft','Discarded') then excluded.trip else bookings.trip end returning id,car,trip,minutes,amount,status,step,created,updated,submitted",
    [id("RS"), customer, car.name, json(trip), minutes, finger],
  );
  if (a === "draft" || book.status !== "Draft") return { booking: book };
  requireOK(
    b.terms === true && p.verified && p.name && p.email,
    "Accept the rental terms and complete your profile.",
  );
  const [submitted] = await q(
    "update bookings set submitted=now(),step='Submitted',status='Pending',terms='rental-v1' where id=$1 and customer=$2 returning id,car,trip,minutes,amount,status,step,created,updated,submitted",
    [book.id, customer],
  );
  await q("reset role");
  await newLead(
    q,
    {
      ...p,
      key: book.id,
      source: "Booking",
      car: book.car,
      city: trip.city,
      trip,
      channels: b.channels,
      consent: true,
      visitor: b.visitor,
    },
    customer,
    book.id,
  );
  return { booking: submitted };
}
