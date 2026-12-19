export function databaseOptions() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw Error("DATABASE_URL is required");
  const url = new URL(connectionString);
  const internal = process.env.RENDER === "true" && /^dpg-[a-z0-9-]+$/.test(url.hostname);
  // Render internal endpoints use self-signed certificates. Never apply
  // this exception to an external host or to a local development server.
  for (const key of ["sslmode","ssl","sslcert","sslkey","sslrootcert"]) url.searchParams.delete(key);
  return {connectionString:url.toString(),ssl:{rejectUnauthorized:!internal}};
}
