import { gzipSync, gunzipSync } from "node:zlib";
import fs from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { createDecipheriv, scryptSync } from "node:crypto";
const target = process.env.RIDER_DATA_DIR;
if (!target || fs.existsSync(target))
  throw Error("Set RIDER_DATA_DIR to a new private directory.");
const d = fs.readFileSync(process.argv[2]),
  c = createDecipheriv(
    "aes-256-gcm",
    scryptSync(process.env.BACKUP_KEY, d.subarray(0, 16), 32),
    d.subarray(16, 28),
  );
c.setAuthTag(d.subarray(28, 44));
const data = Buffer.concat([c.update(d.subarray(44)), c.final()]);
fs.mkdirSync(target, { recursive: true });
const db = new PGlite(target + "/rental", {
  loadDataDir: new Blob([gunzipSync(data)]),
});
await db.waitReady;
await db.exec("delete from rental.sessions;delete from rental.challenges;");
await db.close();
