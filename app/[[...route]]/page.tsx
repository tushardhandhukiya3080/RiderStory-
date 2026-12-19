import archive from "../../seo/blogs.json";
import { notFound } from "next/navigation";
import { registry } from "../server/editor";
import { family, link, related } from "../seo/business";
import { graph } from "../seo/graph";
import Store from "../store";
import { site, locations, branches } from "../data";
type Props = { params: Promise<{ route?: string[] }> };
async function record({ params }: Props) {
  const slug = (await params).route?.join("/") || "",
    list = await registry(),
    p = list.find((x) => x.slug === slug);
  if (!p) notFound();
  const languages: Record<string, string> = {};
  for (const v of list)
    if (family(v) === family(p)) languages[v.lang + "-IN"] = link(v.slug);
  languages["x-default"] = link(family(p));
  return { p, list, languages };
}
export async function generateMetadata(props: Props) {
  const { p, languages } = await record(props),
    { title, description } = p,
    url = link(p.slug),
    images = [site + p.image.slice(1)];
  return {
    title,
    description,
    alternates: { canonical: url, languages },
    robots: { index: true, follow: true },
    openGraph: {
      type: ["article", "guide"].includes(p.kind) ? "article" : "website",
      siteName: "Rider’s Story",
      title,
      description,
      url,
      locale: p.lang + "_IN",
      images,
    },
    twitter: { card: "summary_large_image", title, description, images },
    verification: {
      google: process.env.GSC_VERIFICATION,
      other: process.env.BING_VERIFICATION
        ? { "msvalidate.01": process.env.BING_VERIFICATION }
        : undefined,
    },
  };
}
export default async function Page(props: Props) {
  const { p, list, languages } = await record(props),
    place = locations.find((l) => l.slug === p.slug),
    branch = branches.find((x) => x[0] === p.city);
  const { source, verified, human, available, cluster, ...safe } = p;
  const page = {
    ...safe,
    archive: p.slug === "blogs" ? archive : [],
    links: related(p, list),
    languages,
    faq: [...p.faq],
  };
  if (place) {
    const pickup = locations
      .filter((l) => l.city === p.city && l.group)
      .map((l) => l.name)
      .join(" and ");
    page.faq.push(
      [
        place.group
          ? "Where do I meet the team at " + place.name + "?"
          : "Where can I collect a car in " + p.city + "?",
        place.group === 1
          ? "Share your flight number and arrival time. Ask for the exact meeting point before leaving the terminal."
          : place.group === 2
            ? "Send your train number and planned station exit. Confirm the handover location before you leave the platform."
            : "Ask about pickup in " +
              p.city +
              " or near " +
              pickup +
              ". Confirm the time and any charges before setting off.",
      ],
      [
        "Can I choose a specific car in " + p.city + "?",
        "Yes. Send your dates and preferred model. The team checks availability and pricing before confirming your request.",
      ],
    );
  }
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(graph(page)).replace(/</g, "\\u003c"),
        }}
      />
      <Store slug={p.slug} page={page} />
    </>
  );
}
