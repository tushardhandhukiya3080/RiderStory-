export const site = "https://ridersstory.com/",
  phone = "9512757485",
  email = "admin@ridersstory.com",
  offer = {
    enabled: false,
    text: "Visiting India? Ask about our NRI offer.",
  };
export const cities = [
  "Ahmedabad",
  "Gandhinagar",
  "Vadodara",
  "Surat",
  "Anand",
];
export const branches = [
  [
    "Ahmedabad",
    phone,
    "209, Shivam Arcade, Vasant Vihar 2, Nava Naroda, Ahmedabad, Gujarat 382330",
  ],
  [
    "Vadodara",
    "6355682804",
    "FF 24, KASPER SQUARE, opp. KALP DESIRE, Anmol Park Society, Laxmipura, Vadodara, Gujarat 390023",
  ],
  [
    "Gandhinagar",
    phone,
    "SHIVALAY RESIDENCY, 58, Gandhinagar - Kudasan Rd, Kudasan, Gandhinagar, Gujarat 382421",
  ],
  [
    "Surat",
    "9327187245",
    "236, 2nd Floor, Nishal Arcade, Nr. Nishal Circle, Pal-Adajan Road, Surat 394510",
  ],
];
export const tips = [
  "Follow the Sabarmati from the old city to the Riverfront. Allow extra time for parking near the heritage lanes.",
  "Pair a walk through Sarita Udyan with a visit to Adalaj Stepwell on your way back to Ahmedabad.",
  "Set aside a morning for Laxmi Vilas Palace before driving east towards Champaner.",
  "Start beside the Tapi and head out to Dumas Beach for an evening by the Arabian Sea.",
  "Explore the dairy capital and the tree-lined streets of Vallabh Vidyanagar on a relaxed afternoon drive.",
];
export const groups = ["Cities", "Airports", "Railway Stations"];
export const locations = [
  cities.map((c) => "self-drive-cars-" + c.toLowerCase()),
  [
    "self-car-rental-in-ahmedabad-airport-riders-story",
    "car-rental-in-vadodara-airport",
    "surat-airport",
  ],
  [
    "ahmedabad-railway-station-kalupur",
    "car-rental-in-gandhinagar-railway-station",
    "vadodara-railway-station",
    "car-rental-in-surat-railway-station",
    "car-rental-in-anand-railway-station",
  ],
].flatMap((list, i) =>
  list.map((slug) => {
    const city = cities.find((c) => slug.includes(c.toLowerCase()))!;
    return {
      slug,
      city,
      group: i,
      name: city + ["", " Airport", " Railway Station"][i],
    };
  }),
);
export const nav: Record<string, string> = {
  "": "Home",
  fleets: "Our Fleet",
  locations: "Locations",
  "hosting-program": "Host Your Car",
  "about-us": "About Us",
  "contact-us": "Contact",
  blogs: "Blogs",
};
export const pages = Object.keys(nav)
  .filter((x) => x !== "locations")
  .concat(locations.map((x) => x.slug));
export const path = (s: string) => (s ? "/" + s + "/" : "/");
export const posts = [
  [
    "adventure-places-near-vadodara",
    "Adventure places near Vadodara for a weekend outdoors",
    "5 Sep 2026",
    "vadodara",
  ],
  [
    "places-to-visit-near-surat",
    "A weekend away from Surat",
    "1 Sep 2026",
    "surat",
  ],
  [
    "road-trips-near-vadodara",
    "Road trips from Vadodara for adventure lovers",
    "28 Aug 2026",
    "trip",
  ],
];
export const wa = (msg = "", tel = phone) =>
  "https://wa.me/91" +
  tel +
  "?text=" +
  encodeURIComponent("Hello Rider's Story,\n" + msg);
export const nri = wa(
  "Please share current NRI offers, eligibility and terms.",
);
export const pickup =
  "Confirm the meeting point, handover time and any pickup charges with the team before travelling.";
