import { NextRequest, NextResponse } from "next/server";
import redirects from "./seo/redirects.json";
import legacy from "./seo/legacy.json";
export function middleware(req: NextRequest) {
  const u = req.nextUrl.clone(),
    s = u.pathname.replace(/^\/|\/$/g, ""),
    target =
      s === "sitemap_index.xml"
        ? { to: "sitemap.xml" }
        : redirects.find((r) => r.from === s);
  const production = process.env.RIDER_MODE === "production",
    origin = production ? process.env.SITE_ORIGIN || process.env.RENDER_EXTERNAL_URL : u.origin;
  const preview = production && !!origin && new URL(origin).hostname.endsWith(".onrender.com");
  if (s === "api/health") return NextResponse.next();
  if (production && (!origin || !origin.startsWith("https://")))
    return new NextResponse("Origin configuration required", { status: 503 });
  const host = req.headers.get("host"),
    proto = req.headers.get("x-forwarded-proto") || u.protocol.slice(0, -1);
  if (
    (production && origin !== proto + "://" + host) ||
    target ||
    (s &&
      !s.includes(".") &&
      !u.pathname.endsWith("/") &&
      !s.startsWith("api/"))
  ) {
    const dest = new URL(origin!);
    dest.pathname =
      "/" + (target?.to || s) + (s && !s.includes(".") ? "/" : "");
    dest.search = u.search;
    return NextResponse.redirect(dest, 301);
  }
  if (legacy.includes(s)) {
    if (!["GET", "HEAD"].includes(req.method))
      return new NextResponse(null, { status: 405 });
    const wp = process.env.WORDPRESS_ORIGIN;
    if (
      wp &&
      wp.startsWith("https://") &&
      new URL(wp).hostname !== host?.split(":")[0]
    ) {
      const h = new Headers();
      h.set("accept", "text/html");
      return NextResponse.rewrite(new URL("/" + s + "/", wp), {
        request: { headers: h },
      });
    }
    if (!production || preview)
      return NextResponse.redirect("https://ridersstory.com/" + s + "/", 307);
    return new NextResponse("Legacy origin required", { status: 503 });
  }
  const h = new Headers(req.headers);
  h.set("x-rs-language", s.match(/^(gu|hi)(?:\/|$)/)?.[1] || "en");
  const res = NextResponse.next({ request: { headers: h } });
  if (/^(admin|dashboard)(\/|$)/.test(s)) {
    res.headers.set("Cache-Control","private, no-store, max-age=0");
    res.headers.set("X-Robots-Tag","noindex, nofollow");
  }
  if (preview) res.headers.set("X-Robots-Tag","noindex, nofollow");
  if (
    /^(admin|dashboard|api|login|signup|otp|booking|search)(\/|$)/.test(s) ||
    ["type", "sort", "date", "start", "end", "seats", "filter", "account"].some(
      (k) => u.searchParams.has(k),
    )
  )
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
}
export const config = {
  matcher: "/((?!_next/|favicon.ico|.*\\.(?:avif|png|jpg|webp|woff2|svg)$).*)",
};
