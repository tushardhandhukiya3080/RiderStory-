import fs from "node:fs";
const cars = JSON.parse(fs.readFileSync("catalog.json")),
  cities = ["Ahmedabad", "Gandhinagar", "Vadodara", "Surat", "Anand"],
  cityUrl = (c) => "/self-drive-cars-" + c.toLowerCase() + "/",
  slug = (s) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/-$/, "");
const rows = new Map(),
  calendar = [];
function save(name, data) {
  fs.writeFileSync("seo/" + name + ".json", JSON.stringify(data, null, 1));
  fs.writeFileSync(
    "seo-reports/" + name + ".csv",
    [Object.keys(data[0]), ...data.map(Object.values)]
      .map((a) =>
        a
          .map((x) => '"' + String(x ?? "").replaceAll('"', '""') + '"')
          .join(","),
      )
      .join("\n"),
  );
}
function add(
  keyword,
  city,
  vehicle,
  category,
  url,
  existing,
  priority = "Review",
  intent = "Commercial",
) {
  rows.set(keyword.toLowerCase(), {
    keyword,
    intent,
    language: "en",
    city,
    vehicle,
    category,
    cluster: [city, vehicle || category].filter(Boolean).join(" / "),
    url,
    existing,
    volume: null,
    difficulty: null,
    priority,
    status: url === existing ? "Existing" : "Needs verification",
  });
}
for (const c of [...cities, "Gujarat"]) {
  const u = c === "Gujarat" ? "/" : cityUrl(c);
  for (const p of [
    "self drive car rental in",
    "self drive cars",
    "car on rent without driver",
    "self drive car booking",
    "rent a car without driver in",
    "car rental without driver in",
    "self drive cars in",
  ])
    add(p + " " + c, c, "", "Rentals", u, u, "High");
  for (const model of new Set(
    cars.map((x) =>
      x.name.replace(/ (Semi-Automatic|Automatic|Hybrid|CNG)$/, ""),
    ),
  )) {
    const v = slug(model),
      dest =
        c === "Gujarat"
          ? "/cars/" + v + "/"
          : "/" + slug(c) + "/" + v + "-rental/";
    for (const p of [
      "self drive rental",
      "rent without driver",
      "self drive car hire",
      "rental price",
      "self drive booking",
      "on rent",
      "rental requirements",
      "pickup options",
    ])
      add(
        model + " " + p + " in " + c,
        c,
        model,
        "Fleet",
        dest,
        "/fleets/",
        "Review",
        p.includes("requirements") ? "Informational" : "Commercial",
      );
  }
  for (const cat of [
    "SUV",
    "7 seater",
    "automatic",
    "CNG",
    "hatchback",
    "sedan",
  ])
    for (const p of ["self drive", "rental", "hire without driver"])
      add(
        cat + " car " + p + " in " + c,
        c,
        "",
        cat,
        c === "Gujarat"
          ? "/car-rentals/" + slug(cat) + "/"
          : "/" + slug(c) + "/" + slug(cat) + "-rental/",
        "/fleets/",
      );
}
for (const [i, city] of cities.entries()) {
  const station = [
      "ahmedabad-railway-station-kalupur",
      "car-rental-in-gandhinagar-railway-station",
      "vadodara-railway-station",
      "car-rental-in-surat-railway-station",
      "car-rental-in-anand-railway-station",
    ][i],
    airport = [
      "self-car-rental-in-ahmedabad-airport-riders-story",
      "",
      "car-rental-in-vadodara-airport",
      "surat-airport",
    ][i];
  for (const [k, v] of [
    ["railway station", station],
    ["airport", airport],
  ])
    if (v)
      for (const p of [
        "self drive cars near " + city + " " + k,
        city + " " + k + " car rental",
        city + " " + k + " self drive car rental",
      ])
        add(p, city, "", k, "/" + v + "/", "/" + v + "/", "High");
}
for (const k of [
  "give my car on rent in Gujarat",
  "car hosting programme Ahmedabad",
  "list my car for rent",
  "earn money by renting my car",
  "car hosting service Gujarat",
])
  add(
    k,
    "Gujarat",
    "",
    "Hosting",
    "/hosting-program/",
    "/hosting-program/",
    "High",
  );
for (const k of [
  "self drive car rental near me",
  "self drive car booking",
  "rent a car without driver",
  "self drive cars Baroda",
]) {
  const u = k.includes("Baroda") ? cityUrl("Vadodara") : "/";
  add(
    k,
    k.includes("Baroda") ? "Vadodara" : "Gujarat",
    "",
    "Rentals",
    u,
    u,
    "High",
  );
}
for (const v of [
  "Hyundai Creta",
  "Thar Roxx",
  "Swift",
  "BMW X1",
  "Innova Crysta",
  "Kia Seltos",
]) {
  const model = cars
    .find((c) => c.name.includes(v))
    .name.replace(/ Automatic$/, "");
  add(
    v + " self drive rental",
    "",
    model,
    "Fleet",
    "/cars/" + slug(model) + "/",
    "/fleets/",
  );
}
for (const cat of ["Automatic", "CNG", "SUV", "7 seater"])
  add(
    cat +
      (["SUV", "7 seater"].includes(cat)
        ? " self drive rental"
        : " car rental"),
    "",
    "",
    cat,
    "/car-rentals/" + slug(cat) + "/",
    "/fleets/",
  );
save("keyword-mapping", [...rows.values()]);
const topics = [
  [
    "How to rent a self-drive car in Ahmedabad",
    "first-time renters",
    "Compare pickup points, choose dates, request a quote",
    "branch handover process",
    cityUrl(cities[0]),
  ],
  [
    "Documents to check before collecting a rental car",
    "new drivers",
    "Prepare ID, check licence, resolve name differences",
    "current signed rental terms and legal review",
    "/fleets/",
  ],
  [
    "A Gujarat rental checklist for NRIs",
    "overseas visitors",
    "Check eligibility, plan arrival, agree on return",
    "licence rules and overseas contact procedures",
    "/contact-us/",
  ],
  [
    "Choosing a family rental car",
    "families",
    "Count people, measure bags, compare seat layouts",
    "variant-specific luggage measurements",
    "/fleets/",
  ],
  [
    "Automatic or manual for your road trip?",
    "couples",
    "Compare controls, driving preferences and traffic",
    "transmission by variant",
    "/fleets/",
  ],
  [
    "Arriving at Ahmedabad Airport by night",
    "air travellers",
    "Share flight details, arrange meeting, handle delays",
    "airport access and staffing",
    "/self-car-rental-in-ahmedabad-airport-riders-story/",
  ],
  [
    "Picking up a rental after a train to Surat",
    "rail travellers",
    "Identify exit, plan luggage transfer, confirm return",
    "current exits and parking restrictions",
    "/car-rental-in-surat-railway-station/",
  ],
  [
    "Ahmedabad to Udaipur by car",
    "weekend travellers",
    "Plan breaks, compare routes, check interstate terms",
    "road conditions, tolls, state requirements",
    cityUrl("Ahmedabad"),
  ],
  [
    "Ahmedabad to Mount Abu by car",
    "hill travellers",
    "Plan ascent, fuel stops and daylight return",
    "access, weather and parking",
    cityUrl("Ahmedabad"),
  ],
  [
    "Vadodara to the Statue of Unity",
    "day visitors",
    "Choose departure time, check tickets, plan parking",
    "opening times and official transport rules",
    cityUrl("Vadodara"),
  ],
  [
    "Surat to Saputara by car",
    "weekend travellers",
    "Compare departure windows, stops and hill driving",
    "current roads, weather and restrictions",
    cityUrl("Surat"),
  ],
  [
    "Monthly or booking-based car hosting?",
    "vehicle owners",
    "Compare models, list responsibilities, prepare questions",
    "approved hosting agreement",
    "/hosting-program/",
  ],
];
topics.forEach(([title, audience, outline, research, links], i) =>
  calendar.push({
    month: i + 1,
    title,
    primary: title.toLowerCase(),
    secondary: research,
    intent: "Informational",
    audience,
    url: (i >= 7 && i <= 10 ? "/road-trips/" : "/blogs/") + slug(title) + "/",
    outline,
    research,
    vehicles:
      i === 11
        ? "Owner vehicle"
        : i === 3
          ? "Kia Carens, Toyota Innova Crysta"
          : "Hyundai Creta",
    links,
    cta: i === 11 ? "Enquire about hosting" : "Request a quote",
    priority: i < 3 ? "High" : "Review",
    status: "Draft",
  }),
);
save("content-calendar", calendar);
console.log(rows.size);
