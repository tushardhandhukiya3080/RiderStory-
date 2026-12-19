import nodemailer from "nodemailer";
import { z } from "zod";
const validEmail = z.string().trim().max(150).email();
export function gmailOptions(env) {
  const host = env.SMTP_HOST || "smtp.gmail.com",
    port = Number(env.SMTP_PORT || 465),
    secure = (env.SMTP_SECURE ?? "true") === "true";
  const user = validEmail.safeParse(env.SMTP_USER),
    pass = (env.SMTP_PASS || "").replace(/ /g, "");
  if (
    host !== "smtp.gmail.com" ||
    !(
      (port === 465 && secure) ||
      (port === 587 && env.SMTP_SECURE === "false")
    ) ||
    !user.success ||
    !/^\S{16}$/.test(pass)
  )
    return null;
  return {
    host,
    port,
    secure,
    requireTLS: !secure,
    tls: { rejectUnauthorized: true, minVersion: "TLSv1.2", servername: host },
    auth: { user: user.data, pass },
    connectionTimeout: 6000,
    greetingTimeout: 5000,
    socketTimeout: 10000,
    dnsTimeout: 5000,
    disableFileAccess: true,
    disableUrlAccess: true,
    logger: false,
    debug: false,
  };
}
function errorKind(e) {
  if (e?.code === "EAUTH" || e?.responseCode === 535) return "authentication";
  if (e?.code === "ETIMEDOUT") return "timeout";
  if (
    ["ETLS", "CERT_HAS_EXPIRED", "SELF_SIGNED_CERT_IN_CHAIN"].includes(e?.code)
  )
    return "tls";
  if (e?.responseCode >= 500) return "rejected";
  if (e?.responseCode >= 400) return "temporary";
  return "connection";
}
export function template(code, purpose, name = "") {
  const reset = purpose === "reset",
    signup = purpose === "signup";
  const subject = reset
    ? "Reset your Rider's Story password"
    : signup
      ? "Your Rider's Story Verification Code"
      : "Your Rider's Story Login Code";
  const heading = reset
    ? "Reset your password"
    : signup
      ? "Verify Your Email"
      : "Confirm your login";
  const safeName = /^[\p{L}\p{M} '’-]{2,60}$/u.test(name) ? name : "";
  const greeting = safeName ? "Hello " + safeName + "," : "Hello,";
  const instruction = reset
    ? "Use this code to reset your password."
    : signup
      ? "Use this code to finish creating your Rider’s Story account."
      : "Use this code to sign in to Rider’s Story.";
  const warning = "This code expires in 5 minutes. Never share it with anyone.";
  const ignore =
    "If you did not request this code, you can safely ignore this email.";
  const footer = "Happy driving!\nTeam Rider’s Story";
  const escape = (s) =>
    s
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  if (!/^\d{6}$/.test(code)) throw Error("Invalid code format");
  return {
    subject,
    text: [
      "RIDER’S STORY",
      heading,
      greeting,
      instruction,
      code,
      warning,
      ignore,
      footer,
      "https://ridersstory.com/",
    ].join("\n\n"),
    html: `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><div style="max-width:540px;margin:auto;background:white;color:#143930;font:16px/1.6 Arial,sans-serif"><div style="padding:24px;background:#004c40;border-bottom:4px solid #f9cd45;color:white;font-weight:bold;letter-spacing:3px"><img width="28" alt="" src="https://ridersstory.com/icon.png"> RIDER’S STORY</div><div style="padding:24px"><h1 style="font-size:25px">${heading}</h1><p>${escape(greeting)}</p><p>${instruction}</p><div style="background:#e5f8ef;color:#004c40;border-radius:12px;text-align:center;font:bold 32px monospace;letter-spacing:5px;padding:18px 4px">${code}</div><p>${warning}</p><p>${ignore}</p><p style="color:#405e55;font-size:14px">Happy driving!<br>Team Rider’s Story<br><a style="color:#005749" href="https://ridersstory.com/">ridersstory.com</a></p></div></div>`,
  };
}
export async function gmail(
  env,
  message = null,
  create = nodemailer.createTransport,
) {
  const opts = gmailOptions(env);
  if (!opts) return { ok: false, reason: "configuration" };
  if (message && !validEmail.safeParse(message.to).success)
    return { ok: false, reason: "recipient" };
  let transport;
  try {
    transport = create(opts);
    if (!message) {
      await transport.verify();
      return { ok: true, verified: true };
    }
    const { to, code, purpose, name } = message;
    const result = await transport.sendMail({
      from: { name: "Rider's Story", address: opts.auth.user },
      to: { address: to, name: "" },
      ...template(code, purpose, name),
    });
    if (
      result.accepted?.length !== 1 ||
      result.rejected?.length ||
      String(result.accepted[0]).toLowerCase() !== to.toLowerCase()
    )
      return { ok: false, reason: "rejected" };
    return { ok: true, accepted: true };
  } catch (e) {
    return { ok: false, reason: errorKind(e) };
  } finally {
    transport?.close();
  }
}
