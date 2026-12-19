import { notifyAdmin } from "../../server/google-mail.mjs";
import { methods } from "../../server/delivery";
import { revalidateTag } from "next/cache";
import { NextResponse, after } from "next/server";
import { cookies, headers } from "next/headers";
import { z } from "zod";
import {
  env,
  local,
  tx,
  session,
  requireStaff,
  allowed,
  Refusal,
  requireOK,
  limit,
  settings,
  sign,
  sessionHash,
  nonce,
  audit,
} from "../../server/db";
import { authenticate } from "../../server/identity";
import { manage } from "../../server/staff";
import { rental, known } from "../../server/rentals";
import { deliver } from "../../server/notifications";
import { events, defaultOffer } from "../../model";
import { pages, cities } from "../../data";
export const runtime = "nodejs";
const response = (b: unknown, status = 200) =>
  NextResponse.json(b, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const clean = (v: unknown) =>
  typeof v === "string" &&
  /^[a-z0-9_ .-]{1,64}$/i.test(v) &&
  !/[0-9]{7}/.test(v)
    ? v
    : "";
export async function POST(req: Request) {
  try {
    await allowed(true);
    requireOK(
      req.headers.get("content-type")?.startsWith("application/json") &&
        Number(req.headers.get("content-length")) < 24000,
      "Unsupported request.",
    );
    const text = await req.text();
    requireOK(text.length < 24000, "Request too large.");
    const b = JSON.parse(text),
      a = z.string().max(32).parse(b.action);
    const jar = await cookies(),
      h = await headers(),
      visitor = jar.get("rs-activity")?.value;
    b.visitor =
      visitor && b.allow === true && jar.get("rs-consent")?.value === "yes"
        ? sign(visitor)
        : null;
    const ip = local
      ? "localhost"
      : env.RENDER === "true"
        ? h.get("cf-connecting-ip") ||
          h.get("x-real-ip") ||
          h.get("x-forwarded-for")?.split(",").at(-1)?.trim()
        : h.get("x-real-ip");
    requireOK(ip, "Configure the trusted gateway.", 503);
    if (a === "consent") {
      const enable = b.enabled === true;
      jar.set("rs-consent", enable ? "yes" : "no", {
        sameSite: "lax",
        secure: !local,
        maxAge: 180 * 86400,
        path: "/",
      });
      if (enable)
        jar.set("rs-activity", nonce(), {
          httpOnly: true,
          sameSite: "lax",
          secure: !local,
          path: "/",
        });
      else {
        jar.delete("rs-activity");
        if (visitor)
          await tx(async (q) => {
            await q("delete from events where visitor=$1", [sign(visitor)]);
            await q(
              "update leads set visitor=null,campaign='' where visitor=$1",
              [sign(visitor)],
            );
          });
      }
      return response({ ok: true });
    }
    if (a === "event" && !b.visitor) return response({ ok: false });
    await limit("request" + ip, local ? 1800 : 240, 60);
    if (
      a === "firebaseSession" ||
      a === "passwordLogin" ||
      a === "staffCode" ||
      a === "staffVerify" ||
      a === "staffLogin" ||
      a === "code" ||
      a === "lead" ||
      a === "google" ||
      a === "verify"
    )
      await limit(a + ip, local && !env.FIREBASE_PROJECT_ID ? 100 : 15, 300);
    if (
      [
        "firebaseSession",
        "passwordLogin",
        "code",
        "verify",
        "googleNonce",
        "google",
        "staffLogin",
        "staffCode",
        "staffVerify",
      ].includes(a)
    ) {
      const login: any = await authenticate(a, b);
      if (login.registered || (login.ok && a === "staffVerify"))
        after(() =>
          notifyAdmin(
            login.registered ? "Customer registration" : "Staff login",
          ),
        );
      return response(login);
    }
    if (a === "logout" || a === "staffLogout") {
      if (a === "staffLogout") await tx((q) => requireStaff(q));
      const key = a === "staffLogout" ? "rs-staff-v2" : "rs-member";
      await tx(async (q) => {
        const [s] = await q("delete from sessions where token=$1 returning *", [
          sessionHash(key, jar.get(key)?.value || ""),
        ]);
        if (s) await audit(q, s.customer || s.staff, "Logout");
      });
      jar.delete(key);
      if (a === "logout") jar.delete("rs-activity");
      return response({ ok: true });
    }
    const result = await tx(async (q) => {
      if (a.startsWith("staff")) return manage(q, a, b);
      if (a === "event") {
        requireOK(
          events.includes(b.event) &&
            typeof b.page === "string" &&
            (pages.includes(b.page) ||
              (
                await q(
                  "select slug from seo_pages where slug=$1 and live is not null",
                  [b.page],
                )
              ).length),
          "Invalid event.",
        );
        const detail =
          cities.includes(b.detail) || known(b.detail) ? b.detail : "";
        await q(
          "insert into events(visitor,event,page,source,campaign,medium,detail)values($1,$2,$3,$4,$5,$6,$7)",
          [
            b.visitor,
            b.event,
            b.page,
            clean(b.source),
            clean(b.campaign),
            clean(b.medium),
            detail,
          ],
        );
        return { ok: true };
      }
      const s = await session(q);
      if (a === "state") {
        const cfg = await settings(q);
        return {
          local,
          ...methods(),
          user: s ? (await rental(q, "me", b, s.customer)).user : null,
          offer: cfg.offer || defaultOffer,
          paused: cfg.paused || [],
          consent: jar.get("rs-consent")?.value || "",
        };
      }
      return rental(q, a, b, s?.customer);
    });
    if (["lead", "submit", "cancel"].includes(a))
      after(() =>
        notifyAdmin(
          a === "lead"
            ? b.source === "Hosting"
              ? "New car hosting enquiry"
              : "New contact enquiry"
            : a === "submit"
              ? "New booking enquiry"
              : "Cancellation request",
        ),
      );
    if (["lead", "submit", "privacy", "staffRetry"].includes(a) && !local)
      after(deliver);
    if (a === "staffSEOPage") revalidateTag("seo");
    return response(result);
  } catch (e) {
    if (e instanceof Refusal) return response({ error: e.message }, e.status);
    if ((e as any)?.code === "23505") {
      console.warn("CRM duplicate", (e as any).constraint);
      return response(
        {
          error:
            "A matching record already exists. Check your details before submitting again.",
        },
        409,
      );
    }
    if (e instanceof z.ZodError || e instanceof SyntaxError)
      return response(
        {
          error: "Check the required fields, phone number, email and consent.",
        },
        400,
      );
    console.error("CRM error", (e as any)?.code || "unavailable");
    return response(
      {
        error:
          "Unable to save right now. Your entries are still here. Please try again.",
      },
      503,
    );
  }
}
