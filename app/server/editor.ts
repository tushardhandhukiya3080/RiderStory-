import { z } from "zod";
import { Q, audit, requireOK, tx } from "./db";
import {
  basePages,
  business,
  stages,
  kinds,
  link,
  family,
} from "../seo/business";
import { cities, pages } from "../data";
import cars from "../../catalog.json";
import legacy from "../../seo/legacy.json";
import redirects from "../../seo/redirects.json";
import { existsSync, readFileSync } from "node:fs";
import { unstable_cache, revalidateTag } from "next/cache";
import { cache } from "react";
export async function published(q: Q) {
  const rows = await q("select live from seo_pages where live is not null");
  const map = new Map(basePages.map((p) => [p.slug, p]));
  for (const { live: p } of rows)
    map.set(p.slug, { ...map.get(p.slug), ...p, canonical: link(p.slug) });
  return Array.from(map.values());
}
export const registry = cache(
  unstable_cache(() => tx(published), ["public-seo-v2"], {
    tags: ["seo"],
    revalidate: 180,
  }),
);
const route = z
  .string()
  .max(160)
  .regex(/^(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?$/);
const short = z.string().trim().max(180);
const schema = z.object({
  slug: route,
  lang: z.enum(["en", "gu", "hi"]),
  title: short,
  description: z.string().trim().max(300),
  h1: short,
  kind: z.enum(kinds),
  city: z.string().refine((x) => !x || cities.includes(x)),
  cluster: short,
  intro: z.string().max(700),
  body: z.string().max(12000),
  local: short,
  cta: short,
  image: z.string().regex(/^\/[a-zA-Z0-9_-]+\.(webp|avif)$/),
  vehicles: z.array(short).max(31),
  links: z.array(route).max(30),
  faq: z.array(z.tuple([short, z.string().max(600)])).max(12),
  author: short,
  source: z.string().max(300),
  verified: z.boolean(),
  available: z.boolean(),
  human: z.boolean(),
});
function similar(a: string, b: string) {
  const grams = (s: string) => {
    const words = s.toLowerCase().split(/\s+/);
    return new Set(words.map((w, i) => words.slice(i, i + 4).join(" ")));
  };
  const x = grams(a),
    y = grams(b);
  return (
    [...x].filter((w) => y.has(w)).length /
      Math.max(1, Math.min(x.size, y.size)) >
    0.65
  );
}
const reservations = new Set<string>([
  ...(legacy as string[]),
  ...(redirects as { from: string }[]).map((r) => r.from),
]);
export async function editor(q: Q, who: string, a: string, b: any) {
  if (a === "staffSEOExport") {
    await audit(q, who, "SEO export", short.parse(b.report));
    return { ok: true };
  }
  if (a === "staffSEO") {
    const drafts = await q(
      "select slug,draft,stage,version,updated from seo_pages order by updated desc",
    );
    const records = await q("select collection,key,data from seo_records");
    const file = (name: string, fallback: any = []) =>
      existsSync(name) ? JSON.parse(readFileSync(name, "utf8")) : fallback;
    return {
      live: await published(q),
      drafts,
      records,
      keywords: file("seo/keyword-mapping.json"),
      calendar: file("seo/content-calendar.json"),
      business,
      redirects,
      health: file("seo-reports/health.json", null),
      reviews: await q(
        "select slug,actor,stage,changed from seo_content_reviews order by changed desc limit 100",
      ),
      search: await q("select * from seo_search order by day desc limit 50000"),
      traffic: await q(
        "select visitor,page,source,medium,campaign,created from events where event='landing' order by created",
      ),
    };
  }
  if (a === "staffSEORecord") {
    const collection = z
        .enum(["keyword", "calendar", "redirect", "branch", "availability"])
        .parse(b.collection),
      key = short.min(1).parse(b.key),
      data = z.string().trim().min(1).max(2000).parse(b.data);
    if (collection === "redirect") {
      route.parse(key);
      route.parse(data);
      const publicPages = await published(q);
      requireOK(
        !publicPages.some((p) => p.slug === key) &&
          !reservations.has(key) &&
          !/^(admin|api|dashboard|login|_next)(\/|$)/.test(key) &&
          publicPages.some((p) => p.slug === data),
        "Choose an unused source and a published target.",
      );
    }
    await q(
      "insert into seo_records(collection,key,data) values($1,$2,$3) on conflict(collection,key) do update set data=excluded.data,updated=now()",
      [collection, key, JSON.stringify(data)],
    );
    await audit(q, who, "SEO " + collection, key);
    return { ok: true };
  }
  requireOK(a === "staffSEOPage", "Unknown editorial action.");
  let p = schema.parse(b.page),
    stage = z.enum([...stages, "Archived"]).parse(b.stage);
  if (!p.h1 && p.lang === "en") {
    const subject = p.kind.includes("vehicle")
      ? p.vehicles[0]
      : p.kind.includes("category")
        ? p.cluster
        : "";
    if (subject)
      p.h1 = subject + (p.city ? " Rental in " + p.city : " Self Drive Rental");
  }
  if (!p.intro && p.h1 && p.lang === "en" && p.kind.includes("vehicle"))
    p.intro =
      "Explore " +
      p.h1 +
      ". Compare the listed variant details, choose dates and ask our team to check your pickup options.";
  if (!p.title && p.h1) p.title = p.h1 + " | Rider’s Story";
  if (!p.description && p.intro) p.description = p.intro.slice(0, 160);
  await q("select pg_advisory_xact_lock(hashtext('editorial-release'))");
  const [old] = await q("select * from seo_pages where slug=$1", [p.slug]);
  requireOK(
    (old?.version || 0) === b.version,
    "Reload this record before saving.",
    409,
  );
  const list = await published(q),
    core = basePages.find((x) => x.slug === p.slug);
  requireOK(
    !/^(admin|api|dashboard|login|signup|search|booking|sitemaps|wp-admin|wp-content|otp)(\/|$)/.test(
      p.slug,
    ) && !reservations.has(p.slug),
    "Reserved path.",
  );
  requireOK(
    p.lang === (p.slug.match(/^(gu|hi)(?:\/|$)/)?.[1] || "en"),
    "Language and route must match.",
  );
  if (
    !core &&
    p.kind.includes("vehicle") &&
    p.vehicles.length &&
    p.vehicles[0]
  ) {
    const c = cars.find((x) => x.name === p.vehicles[0]);
    if (c && p.image === "/river1440.webp") p.image = c.image;
  }
  if (core && p.kind === "city" && p.vehicles.length)
    requireOK(
      p.available &&
        (
          await q(
            "select key from seo_records where collection='availability' and key=any($1::text[])",
            [p.vehicles.map((v) => p.city + " / " + v)],
          )
        ).length === p.vehicles.length,
      "Verify each local variant.",
    );
  if (core)
    requireOK(
      core.kind === p.kind && core.city === p.city && stage !== "Archived",
      "Preserve core route type and location.",
    );
  if (stage === "Archived")
    requireOK(
      !list.some(
        (x) =>
          x.slug !== p.slug &&
          (x.links.includes(p.slug) ||
            (x.lang !== "en" && family(x) === p.slug)),
      ),
      "Remove inbound links and translations first.",
    );
  else if (stage !== "Draft") {
    requireOK(
      stages.indexOf(stage) === stages.indexOf(old?.stage) + 1,
      "Complete each review in order.",
    );
    if (["Approved", "Published"].includes(stage)) {
      requireOK(
        JSON.stringify(schema.parse(old.draft)) === JSON.stringify(p),
        "Content changed. Return to Draft before approving.",
      );
      requireOK(
        p.verified &&
          p.human &&
          /^https:\/\//.test(p.source) &&
          p.title.length >= 12 &&
          p.description.length >= 45 &&
          p.h1 &&
          p.cluster &&
          existsSync("public" + p.image),
        "Check metadata, source, image and sign-offs.",
      );
      requireOK(
        p.links.every((l) => l !== p.slug && list.some((x) => x.slug === l)),
        "Link only to existing pages.",
      );
      requireOK(
        p.vehicles.every((v) => cars.some((c) => c.name === v)),
        "Unknown vehicle.",
      );
      if (!core) {
        requireOK(
          !["city", "airport", "station", "page", "hosting"].includes(p.kind) ||
            p.lang !== "en",
          "Edit the existing location or service instead.",
        );
        requireOK(
          !/\b(?:[0-9]+%|guaranteed|unlimited)\b/i.test(p.title),
          "Review promotional wording.",
        );
        requireOK(
          !p.title
            .toLowerCase()
            .split(/\s+/)
            .some(
              (w) =>
                w.length > 3 &&
                p.title
                  .toLowerCase()
                  .split(/\s+/)
                  .filter((x) => x === w).length > 2,
            ),
          "Remove repeated title keywords.",
        );

        requireOK(
          p.body.length >= 500 &&
            p.intro.length >= 50 &&
            p.author &&
            p.links.length &&
            p.cta,
          "Add original content, reviewer, links and CTA.",
        );
        if (p.lang !== "en")
          requireOK(
            list.some((x) => x.slug === family(p) && x.lang === "en") &&
              (p.lang === "hi" ? /[\u0900-\u097f]/ : /[\u0a80-\u0aff]/).test(
                p.body,
              ),
            "Check original and translated content.",
          );
        if (p.kind.includes("vehicle") || p.kind.includes("category"))
          requireOK(
            p.vehicles.length && p.available,
            "Verify inventory and availability.",
          );
        if (
          [
            "city",
            "airport",
            "station",
            "city-vehicle",
            "city-category",
          ].includes(p.kind)
        )
          requireOK(p.city && p.local, "Add verified local information.");
        if (p.city && p.vehicles.length)
          requireOK(
            p.available &&
              (
                await q(
                  "select key from seo_records where collection='availability' and key=any($1::text[])",
                  [p.vehicles.map((v) => p.city + " / " + v)],
                )
              ).length === p.vehicles.length,
            "Record local fleet evidence first.",
          );
      }
      const norm = (s: string) =>
        s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
      for (const x of list.filter((x) => x.slug !== p.slug)) {
        requireOK(
          norm(x.title) !== norm(p.title) &&
            norm(x.description) !== norm(p.description) &&
            (!x.cluster ||
              x.lang !== p.lang ||
              norm(x.cluster) !== norm(p.cluster)) &&
            !(x.body && p.body && similar(x.body, p.body)),
          "Possible duplicate of /" + x.slug + "/",
        );
      }
    }
  }
  const live =
    stage === "Published"
      ? {
          ...p,
          reviewed: new Date().toISOString().slice(0, 10),
          modified: new Date().toISOString(),
          status: stage,
        }
      : stage === "Archived"
        ? null
        : old?.live;
  await q(
    "insert into seo_pages(slug,draft,live,stage) values($1,$2,$3,$4) on conflict(slug) do update set draft=excluded.draft,live=excluded.live,stage=excluded.stage,version=seo_pages.version+1,updated=now() returning version",
    [p.slug, JSON.stringify(p), live ? JSON.stringify(live) : null, stage],
  );
  await q("insert into seo_content_reviews values($1,$2,$3,now(),$4)", [
    p.slug,
    who,
    stage,
    JSON.stringify(p),
  ]);
  await audit(q, who, "SEO " + stage, p.slug);
  return { ok: true, page: p };
}
