export default {
  htmlLimitedBots: /.*/,
  trailingSlash: true,
  skipTrailingSlashRedirect: true,
  images: { formats: ["image/avif", "image/webp"] },
  experimental: { cpus: 3 },
  devIndicators: false,
  serverExternalPackages: ["@electric-sql/pglite", "pg","firebase-admin"],
};
