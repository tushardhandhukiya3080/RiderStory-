import MailComposer from "nodemailer/lib/mail-composer/index.js";
import { template } from "./gmail.mjs";
import { z } from "zod";
export const scope = "https://www.googleapis.com/auth/gmail.send";
const owner = process.env.ADMIN_EMAIL;
export async function mailAPI(env, to, message, request = fetch) {
  if (
    !z.string().email().safeParse(to).success ||
    !owner || env.GMAIL_SENDER_EMAIL !== owner ||
    !env.GOOGLE_REFRESH_TOKEN ||
    !env.GOOGLE_CLIENT_SECRET ||
    !env.GOOGLE_CLIENT_ID?.startsWith("209208812527-")
  )
    return { ok: false, reason: "configuration" };
  try {
    const options = {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(14000),
    };
    const token = await request("https://oauth2.googleapis.com/token", {
      ...options,
      body: new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        refresh_token: env.GOOGLE_REFRESH_TOKEN,
        grant_type: "refresh_token",
      }),
    });
    if (!token.ok) return { ok: false, reason: "oauth" };
    const { access_token, scope: granted } = await token.json();
    if (!access_token || (granted && granted !== scope))
      return { ok: false, reason: "scope" };
    const body = message.event
      ? {
          subject: "Rider’s Story · " + message.event,
          text: "Open the staff workspace to review this event.",
        }
      : template(message.code, message.purpose, message.name);
    const raw = await new MailComposer({
      ...body,
      from: { name: "Rider's Story", address: owner },
      to: { address: to, name: "" },
      disableFileAccess: true,
      disableUrlAccess: true,
    })
      .compile()
      .build();
    const result = await request(
      "https://gmail.googleapis.com/gmail/v1/users/" +
        encodeURIComponent(owner) +
        "/messages/send",
      {
        ...options,
        headers: {
          Authorization: "Bearer " + access_token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ raw: raw.toString("base64url") }),
      },
    );
    return result.ok && (await result.json()).id
      ? { ok: true }
      : { ok: false, reason: "gmail-" + result.status };
  } catch {
    return { ok: false, reason: "network" };
  }
}
export async function notifyAdmin(event) {
  if (
    process.env.ADMIN_NOTIFICATIONS !== "1" ||
    process.env.EMAIL_PROVIDER !== "gmail-api"
  )
    return;
  const r = await mailAPI(process.env, owner, { event });
  if (!r.ok) console.warn("Admin notification failed", r.reason);
}
