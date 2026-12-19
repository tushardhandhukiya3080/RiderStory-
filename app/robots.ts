import { site } from "./data";
export default function robots() {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/wp-admin/", "/otp/", "/internal-search/"],
    },
    sitemap: site + "sitemap.xml",
  };
}
