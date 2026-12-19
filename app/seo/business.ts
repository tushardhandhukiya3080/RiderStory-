import {
  cities,
  locations,
  site,
  email,
  phone,
  branches,
  pages,
  path,
} from "../data";
import fleet from "../../catalog.json";
export const reviewed = "2026-12-16";
export const business = {
  name: "Rider's Story",
  site,
  phone: "+91" + phone,
  email,
  instagram: "https://www.instagram.com/_rider_story/",
  currency: "INR",
  area: "Gujarat, India",
  cities,
  reviewed,
  status: "Client brief",
  source: site,
  branches: branches.map(([city, tel, address]) => ({
    city,
    tel,
    address,
    source: site + "contact-us/",
    status: "Directory only. Verify branch eligibility",
    coordinates: null,
    hours: null,
    photos: [],
    profile: null,
    reviewed,
  })),
  pickup: locations.map((l) => ({
    ...l,
    source: site + l.slug + "/",
    reviewed,
    status: "Service area only",
  })),
  fleet: fleet.map((c) => ({
    ...c,
    source: site + "fleets/",
    reviewed,
    status: "Listed variant. Verify local supply and image rights",
  })),
  pricing: null,
  promotion: null,
};
export const kinds = [
  "vehicle",
  "category",
  "city-vehicle",
  "city-category",
  "service",
  "guide",
  "article",
  "hosting",
  "city",
  "airport",
  "station",
  "page",
];
export const stages = [
  "Draft",
  "Content Required",
  "Business Verification",
  "SEO Review",
  "Approved",
  "Published",
];
export const group = (p: any) =>
  p.lang === "gu"
    ? "gujarati"
    : p.lang === "hi"
      ? "hindi"
      : (
          {
            city: "cities",
            airport: "airports",
            station: "railway-stations",
            vehicle: "vehicles",
            category: "categories",
            "city-category": "categories",
            "city-vehicle": "city-vehicles",
            service: "services",
            hosting: "services",
            guide: "travel-guides",
            article: "blogs",
          } as Record<string, string>
        )[p.kind] || "pages";
const fixed: Record<string, string[]> = {
  "": [
    "Self Drive Car Rental in Gujarat",
    "Explore cars for a self-drive trip across Ahmedabad, Gandhinagar, Vadodara, Surat and Anand. Select your dates and request a rental quote.",
  ],
  fleets: [
    "Self Drive Cars in Gujarat | Compare the Fleet",
    "Compare seating, fuel and transmission across the Rider’s Story fleet. Save favourites and ask the team about availability for your dates.",
  ],
  "about-us": [
    "About Rider’s Story in Gujarat",
    "Meet the Gujarat self-drive rental team and find city, airport and railway pickup options for your next journey.",
  ],
  "hosting-program": [
    "Host Your Car in Gujarat",
    "Compare monthly and booking-based hosting with Rider’s Story. Share your vehicle details and ask about eligibility and the hosting agreement.",
  ],
  "contact-us": [
    "Contact the Gujarat Rental Team",
    "Find branch phone numbers and directions, ask about pickup arrangements or request a personalised self-drive rental quote.",
  ],
  blogs: [
    "Gujarat Road Trips and Self Drive Guides",
    "Plan a trip from Surat or Vadodara with travel stories, weekend ideas and self-drive guides from Rider’s Story.",
  ],
};
export const basePages: any[] = pages.map((slug) => {
  const l = locations.find((x) => x.slug === slug),
    city = l?.city || "",
    name = l?.name;
  const [h1, description] = l
    ? [
        [
          l.group === 0 ? "Self Drive Car Rental in " + city : "",
          name + " Self Drive Car Rental",
          "Self Drive Cars Near " + name,
        ][l.group],
        [
          "Compare self-drive cars in " +
            city +
            ", select your dates and request a quote. Check local pickup options and plan your return.",
          "Planning to drive from " +
            name +
            "? Share your arrival time and ask Rider’s Story to confirm a meeting point, car and rental quote.",
          "Arriving at " +
            name +
            "? Arrange a self-drive rental around your train, confirm your exit and ask for a quote for your dates.",
        ][l.group],
      ]
    : fixed[slug];
  return {
    slug,
    h1,
    title: h1 + " | Rider’s Story",
    description,
    city,
    lang: "en",
    image: l
      ? "/" + l.city.toLowerCase() + ".webp"
      : slug === "hosting-program"
        ? "/host.webp"
        : "/river1440.webp",
    kind: l
      ? ["city", "airport", "station"][l.group]
      : slug === "hosting-program"
        ? "hosting"
        : "page",
    canonical: site + slug + (slug ? "/" : ""),
    links: [],
    vehicles: [],
    faq: [],
    reviewed,
    status: "Published",
    core: true,
  };
});
export const link = (slug: string) => site.slice(0, -1) + path(slug);
export function family(p: any) {
  return p.lang === "en" ? p.slug : p.slug.replace(/^(gu|hi)\/?/, "");
}
export function related(p: any, list: any[]) {
  return list
    .filter(
      (x) =>
        x.slug !== p.slug &&
        x.lang === p.lang &&
        (p.links.includes(x.slug) ||
          (p.city && p.city === x.city) ||
          x.vehicles.some((v: string) => p.vehicles.includes(v)) ||
          (!x.core &&
            ((p.slug === "blogs" && ["article", "guide"].includes(x.kind)) ||
              (p.slug === "fleets" && !["article", "guide"].includes(x.kind)) ||
              (p.slug === "" && x.kind === "service")))),
    )
    .map((x) => [x.slug, x.h1]);
}
