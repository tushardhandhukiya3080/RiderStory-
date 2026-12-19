import { Client } from "pg";
import fs from "node:fs";
import { databaseOptions } from "./database.mjs";
const c = new Client(databaseOptions());
await c.connect();
try {
  for (const f of ["001_crm", "002_seo","003_local_auth","004_firebase"])
    await c.query(fs.readFileSync("db/" + f + ".sql", "utf8"));
} finally {
  await c.end();
}
