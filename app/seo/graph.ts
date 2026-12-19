import { business, link } from "./business";
import { site, locations } from "../data";
import { faq } from "../faq";
import cars from "../../catalog.json";
export function graph(p: any) {
  const url = link(p.slug),
    org = site + "#business",
    image = site + p.image.slice(1);
  const fleet = cars.filter((c) => p.vehicles.includes(c.name));
  const list: any[] = [
    {
      "@type": ["Organization", "AutoRental"],
      "@id": org,
      name: business.name,
      url: site,
      email: business.email,
      telephone: business.phone,
      logo: site + "brand.webp",
      sameAs: [business.instagram],
      areaServed: business.cities,
    },
    {
      "@type": "WebSite",
      "@id": site + "#website",
      name: business.name,
      url: site,
      publisher: { "@id": org },
    },
    {
      "@type": "WebPage",
      "@id": url + "#page",
      name: p.title,
      url,
      description: p.description,
      inLanguage: p.lang + "-IN",
      isPartOf: { "@id": site + "#website" },
      primaryImageOfPage: { "@type": "ImageObject", url: image },
    },
  ];
  if (p.slug)
    list.push({
      "@type": "BreadcrumbList",
      itemListElement: [
        ["Home", site],
        [locations.find((x) => x.slug === p.slug)?.name || p.h1, url],
      ].map(([name, item], i) => ({
        "@type": "ListItem",
        position: i + 1,
        name,
        item,
      })),
    });
  if (["article", "guide"].includes(p.kind))
    list.push({
      "@type": p.kind === "article" ? "BlogPosting" : "Article",
      headline: p.h1,
      author: { "@type": "Person", name: p.author },
      image,
      dateModified: p.modified,
      mainEntityOfPage: url,
    });
  else if (
    p.city ||
    ["service", "hosting", "vehicle", "category"].includes(p.kind)
  )
    list.push({
      "@type": "Service",
      name: p.h1,
      provider: { "@id": org },
      areaServed: p.city || business.cities,
    });
  if (p.slug === "fleets" || fleet.length)
    list.push({
      "@type": "ItemList",
      itemListElement: (fleet.length ? fleet : cars.slice(0, 8)).map(
        (c, i) => ({
          "@type": "ListItem",
          position: i + 1,
          item: {
            "@type": "Car",
            name: c.name,
            image: site + c.image.slice(1),
            vehicleSeatingCapacity: c.seats,
            ...(c.fuel !== "Enquire" ? { fuelType: c.fuel } : {}),
            ...(c.transmission !== "Enquire"
              ? { vehicleTransmission: c.transmission }
              : {}),
          },
        }),
      ),
    });
  const questions = [...p.faq, ...(p.core && (p.city || !p.slug) ? faq : [])];
  if (questions.length)
    list.push({
      "@type": "FAQPage",
      mainEntity: questions.map(([name, text]) => ({
        "@type": "Question",
        name,
        acceptedAnswer: { "@type": "Answer", text },
      })),
    });
  return { "@context": "https://schema.org", "@graph": list };
}
