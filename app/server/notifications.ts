import { env, local, tx, id, Q } from "./db";
const hooks = [
  "CRM_WEBHOOK",
  "WHATSAPP_WEBHOOK",
  "SHEETS_WEBHOOK",
  "ZOHO_WEBHOOK",
  "WORDPRESS_WEBHOOK",
];
export async function enqueue(
  q: Q,
  ref: string,
  customerAck: boolean,
  whatsapp: boolean,
) {
  const targets = ["Inbox"];
  if (!local) {
    if (env.RESEND_API_KEY && env.FROM_EMAIL && env.ADMIN_EMAIL)
      targets.push("Staff email");
    if (customerAck && env.RESEND_API_KEY && env.FROM_EMAIL)
      targets.push("Customer email");
    targets.push(
      ...hooks.filter(
        (key) =>
          (key !== "WHATSAPP_WEBHOOK" || whatsapp) &&
          env[key] &&
          env.INTEGRATION_TOKEN,
      ),
    );
  }
  for (const channel of targets)
    await q("insert into outbox(id,ref,channel,status) values($1,$2,$3,$4)", [
      id("NT"),
      ref,
      channel,
      channel === "Inbox" ? "Unread" : "Queued",
    ]);
}
export async function deliver() {
  if (local) return;
  const jobs = await tx((q) =>
    q(
      "update outbox set status='Sending',updated=now(),attempts=attempts+1 where id in (select id from outbox where channel!='Inbox' and (status='Queued' or (status='Sending' and updated<now()-interval '5 minutes')) and attempts<4 limit 12 for update skip locked) returning *",
    ),
  );
  for (const job of jobs) {
    let status = "Failed";
    try {
      const [l] = await tx((q) =>
        q("select * from leads where id=$1", [job.ref]),
      );
      if (!l) throw Error();
      const base = {
        reference: l.booking || l.id,
        source: l.source,
        city: l.city,
        car: l.car,
        trip: l.trip,
      };
      let url = env[job.channel],
        token = env.INTEGRATION_TOKEN,
        payload: any;
      const ack = job.channel === "Customer email";
      if (ack || job.channel === "Staff email") {
        url = "https://api.resend.com/emails";
        token = env.RESEND_API_KEY;
        payload = {
          from: env.FROM_EMAIL,
          to: [ack ? l.email : env.ADMIN_EMAIL],
          subject:
            "Rider’s Story · " +
            (ack ? "Request received" : l.source) +
            " · " +
            base.reference,
          text: ack
            ? "Your request " +
              base.reference +
              " has been received. The team will confirm availability and pricing."
            : "New " +
              l.source +
              " · " +
              base.reference +
              "\n" +
              l.name +
              "\n" +
              l.mobile +
              "\n" +
              l.email +
              "\n" +
              l.city +
              " · " +
              (l.car || "") +
              "\n" +
              (l.trip?.start || "") +
              " – " +
              (l.trip?.end || "") +
              "\n" +
              (env.SITE_ORIGIN || env.RENDER_EXTERNAL_URL) +
              "/admin/?lead=" +
              l.id,
        };
      } else if (job.channel === "WHATSAPP_WEBHOOK") {
        if (!l.channels.includes("WhatsApp")) throw Error();
        payload = {
          reference: base.reference,
          mobile: l.mobile,
          template: "request_received",
        };
      } else
        payload = {
          ...base,
          lead: l.id,
          name: l.name,
          mobile: l.mobile,
          email: l.email,
          channels: l.channels,
        };
      if (!url?.startsWith("https://") || !token) throw Error();
      const r = await fetch(url, {
        method: "POST",
        redirect: "error",
        headers: {
          Authorization: "Bearer " + token,
          "Idempotency-Key": job.id,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(7000),
      });
      if (r.ok) status = "Accepted";
    } catch {}
    await tx((q) =>
      q("update outbox set status=$1,updated=now() where id=$2", [
        status,
        job.id,
      ]),
    );
  }
}
