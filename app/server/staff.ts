import { editor } from "./editor";
import { z } from "zod";
import { Q, requireStaff, requireOK, settings, audit, staffList } from "./db";
import { bookingStates, statuses } from "../model";
import cars from "../../catalog.json";
export async function manage(q: Q, a: string, b: any) {
  const staff = await requireStaff(q);
  const { staff: who, role } = staff,
    admin = role === "admin" || role === "super_admin";
  if (!admin)
    requireOK(
      ["staffData", "staffLead", "staffBooking", "staffContact"].includes(a),
      "Administrator access required.",
      403,
    );
  if (a === "staffExport" && role !== "admin" && role !== "super_admin")
    requireOK(false, "Administrator access required.", 403);
  if (a.startsWith("staffSEO")) {
    requireOK(admin, "Administrator access required.", 403);
    return editor(q, who, a, b);
  }
  const names = staffList().map((x) => x.name);
  if (a === "staffData") {
    await audit(q, who, "CRM viewed");
    return {
      who,
      role,
      names,
      settings: admin ? await settings(q) : {},
      leads: await q("select * from leads order by created desc"),
      customers: !admin
        ? []
        : await q(
            "select id,name,email,mobile,firebase_uid,profile_image,accepted_terms_at,verified,email_verified,city,created,last_login,method,marketing,notice,status from customers order by created desc",
          ),
      bookings: await q("select * from bookings order by updated desc"),
      visitors: !admin
        ? 0
        : (await q("select count(distinct visitor)::int as n from events"))[0]
            .n,
      events: !admin
        ? []
        : await q(
            "select visitor,source,campaign,event,detail,page,created from events order by created desc",
          ),
      inbox: !admin
        ? []
        : await q("select * from outbox order by updated desc limit 200"),
      log: admin
        ? await q("select * from audit order by created desc limit 80")
        : [],
    };
  }
  const target = z
    .string()
    .max(96)
    .parse(b.id || "");
  if (a === "staffLead") {
    const d = z
      .object({
        assigned: z.string().refine((v) => !v || names.includes(v)),
        status: z.enum(statuses),
        notes: z.string().max(5000),
        followup: z.string().date().or(z.literal("")),
      })
      .parse(b);
    const [result] = await q(
      "update leads set status=$1,assigned=$2,notes=$3,followup=$4,updated=now() where id=$5 and date_trunc('milliseconds',updated)=$6 returning id",
      [d.status, d.assigned, d.notes, d.followup || null, target, b.updated],
    );
    requireOK(result, "This lead has changed. Refresh and try again.", 409);
    await audit(q, who, "Lead updated · " + d.status, target);
  } else if (a === "staffBooking") {
    const status = z.enum(bookingStates).parse(b.status);
    const amount =
      b.amount === ""
        ? null
        : z.coerce.number().min(0).max(99999999).parse(b.amount);
    const [result] = await q(
      "update bookings set status=$1,amount=$2,updated=now() where id=$3 and status not in ('Draft','Discarded') and date_trunc('milliseconds',updated)=$4 returning id",
      [status, amount, target, b.updated],
    );
    requireOK(result, "Refresh this booking first.", 409);
    if (status === "Confirmed") {
      await q(
        "update leads set status='Converted',updated=now() where booking=$1",
        [target],
      );
      await q(
        "insert into events(visitor,event,page,source,campaign,medium,detail,conversion) select visitor,'booking_confirmed','','',campaign,'',car,booking from leads where booking=$1 and visitor is not null on conflict(conversion) do nothing",
        [target],
      );
    }
    await audit(q, who, "Booking · " + status, target);
  } else if (a === "staffRead") {
    await q("update outbox set status='Read' where id=$1 and channel='Inbox'", [
      target,
    ]);
    await audit(q, who, "Notification read", target);
  } else if (a === "staffContact") {
    const [l] = await q("select channels from leads where id=$1", [target]);
    requireOK(l?.channels.includes(b.channel), "Permission unavailable.", 403);
    await audit(q, who, "Contact link · " + b.channel, target);
  } else {
    requireOK(admin, "Administrator access required.", 403);
    if (a === "staffExport") {
      const ids = z.array(z.string().max(30)).max(10000).parse(b.ids);
      const rows = await q(
        "select id,name,mobile,email,city,car,source,status,assigned,followup,created,channels from leads where id=any($1::text[])",
        [ids],
      );
      await audit(q, who, "CSV export · " + rows.length, ids.join(","));
      const quote = (v: any) => {
        const value = String(v ?? "");
        return (
          '"' +
          (/^[\s]*[=+@-]/.test(value) ? "'" : "") +
          value.replaceAll('"', '""') +
          '"'
        );
      };
      return {
        csv: [Object.keys(rows[0] || {}), ...rows.map((r) => Object.values(r))]
          .map((r) => r.map(quote).join(","))
          .join("\r\n"),
      };
    }
    if (a === "staffSettings") {
      const data = z
        .object({
          offer: z.object({
            enabled: z.boolean(),
            title: z.string().trim().min(3).max(100),
            copy: z.string().trim().min(5).max(250),
          }),
          retention: z.number().int().min(7).max(3650),
        })
        .parse(b);
      for (const [k, v] of Object.entries(data))
        await q(
          "insert into preferences values($1,$2) on conflict(key) do update set value=excluded.value",
          [k, JSON.stringify(v)],
        );
    } else if (a === "staffFleet") {
      requireOK(
        cars.some((c) => c.name === target),
        "Unknown vehicle.",
      );
      await q(
        "insert into preferences values ('paused',$1) on conflict(key) do update set value=excluded.value",
        [
          JSON.stringify(
            z
              .array(z.string().refine((n) => cars.some((c) => c.name === n)))
              .parse(b.paused),
          ),
        ],
      );
    } else if (a === "staffRetry")
      await q(
        "update outbox set status='Queued',attempts=0 where status='Failed' and (id=$1 or length($1)=0)",
        [target],
      );
    else if (a === "staffPurge") {
      await q("delete from limits where expires<now()");
      await q("delete from sessions where expires<now()");
      await q("delete from challenges where expires<now()");
      const days = (await settings(q)).retention || 90;
      for (const sql of [
        "delete from events where created<now()-$1::int*interval '1 day'",
        "delete from bookings where status in ('Draft','Discarded') and updated<now()-$1::int*interval '1 day'",
        "delete from leads where booking is null and status in ('Closed','Not Interested') and updated<now()-$1::int*interval '1 day'",
      ])
        await q(sql, [days]);
    } else requireOK(false, "Unknown action.");
    await audit(q, who, a, target);
  }
  return { ok: true };
}
