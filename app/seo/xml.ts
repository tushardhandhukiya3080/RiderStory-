import { registry } from "../server/editor";
import { group, link } from "./business";
import { site } from "../data";
const response = (s: string) =>
  new Response('<?xml version="1.0" encoding="UTF-8"?>' + s, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=60",
    },
  });
const ns = 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';
export async function xml(file?: string) {
  const list = await registry(),
    groups = Array.from(new Set(list.map(group)));
  if (!file)
    return response(
      "<sitemapindex " +
        ns +
        ">" +
        groups
          .map(
            (g) =>
              "<sitemap><loc>" +
              site +
              "sitemaps/" +
              g +
              ".xml</loc></sitemap>",
          )
          .join("") +
        "</sitemapindex>",
    );
  const items = list.filter((p) => group(p) + ".xml" === file);
  if (!items.length) return new Response(null, { status: 404 });
  return response(
    "<urlset " +
      ns +
      ' xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">' +
      items
        .map(
          (p) =>
            "<url><loc>" +
            link(p.slug) +
            "</loc>" +
            (p.modified ? "<lastmod>" + p.modified + "</lastmod>" : "") +
            "<image:image><image:loc>" +
            site +
            p.image.slice(1) +
            "</image:loc></image:image></url>",
        )
        .join("") +
      "</urlset>",
  );
}
