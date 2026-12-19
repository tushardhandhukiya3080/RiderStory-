import { chromium } from "playwright-core";
import lighthouse from "lighthouse";
import fs from "node:fs";
fs.mkdirSync('research',{recursive:true});const browser = await chromium.launch({
  channel: "chrome",
  args: ["--remote-debugging-port=9444"],
});
const results = [];
try {
  for (const formFactor of ["mobile", "desktop"]) {
    const { lhr } = await lighthouse(
      process.env.SEO_BASE || "http://127.0.0.1:3100/",
      {
        port: 9444,
        formFactor,
        ...(formFactor === "desktop"
          ? {
              screenEmulation: {
                mobile: false,
                width: 1440,
                height: 900,
                deviceScaleFactor: 1,
                disabled: false,
              },
              throttling: {
                rttMs: 40,
                throughputKbps: 10240,
                cpuSlowdownMultiplier: 1,
              },
              emulatedUserAgent: false,
            }
          : {}),
        onlyCategories: [
          "performance",
          "accessibility",
          "best-practices",
          "seo",
        ],
      },
    );
    const row = {
      formFactor,
      version: lhr.lighthouseVersion,
      time: lhr.fetchTime,
      ...Object.fromEntries(
        Object.entries(lhr.categories).map(([key, c]) => [
          key,
          Math.round(c.score * 100),
        ]),
      ),
      LCP: lhr.audits["largest-contentful-paint"].numericValue,
      CLS: lhr.audits["cumulative-layout-shift"].numericValue,
      TBT: lhr.audits["total-blocking-time"].numericValue,
    };
    results.push(row);
    console.log(row);
    fs.writeFileSync(
      "research/seo-" + formFactor + ".json",
      JSON.stringify(lhr),
    );
    fs.writeFileSync("seo-reports/lab.json", JSON.stringify(results, null, 2));
    fs.writeFileSync(
      "seo-reports/performance.md",
      "# Staging homepage performance\n\nLocal production build in Chrome. One Lighthouse lab run per profile. Mobile uses default simulation. Desktop uses 1440 × 900, 40 ms RTT, 10 Mbps and 1× CPU. Local TTFB omits deployment latency. TBT is a lab diagnostic. Field LCP, INP and CLS require real visitors or CrUX.\n\n| Device | Performance | Accessibility | Best practices | SEO | LCP ms | CLS | TBT ms |\n|---|---:|---:|---:|---:|---:|---:|---:|\n" +
        results
          .map(
            (x) =>
              "| " +
              [
                x.formFactor,
                x.performance,
                x.accessibility,
                x["best-practices"],
                x.seo,
                Math.round(x.LCP),
                x.CLS.toFixed(3),
                Math.round(x.TBT),
              ].join(" | ") +
              " |",
          )
          .join("\n") +
        "\n\nInvestigate any performance below 90, other scores below 95, LCP over 2500 ms or CLS above 0.1. Review images, script work and hosting against the field distribution after launch.\n",
    );
  }
} finally {
  await browser.close();
}
