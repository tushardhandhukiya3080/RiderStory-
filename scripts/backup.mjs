import { gzipSync, gunzipSync } from "node:zlib";
import fs from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { createCipheriv, randomBytes, scryptSync } from "node:crypto";
const dir = process.env.RIDER_DATA_DIR || ".private";
if (
  !fs.existsSync(dir + "/rental/PG_VERSION") ||
  process.env.BACKUP_KEY?.length < 24 ||
  !process.env.BACKUP_KEY
)
  throw Error(
    "Set BACKUP_KEY (24+ characters) and stop the local server first.",
  );
const db = new PGlite(dir + "/rental");
try {
  await db.waitReady;
  const raw = Buffer.from(await (await db.dumpDataDir("none")).arrayBuffer());
  const salt = randomBytes(16),
    iv = randomBytes(12),
    c = createCipheriv(
      "aes-256-gcm",
      scryptSync(process.env.BACKUP_KEY, salt, 32),
      iv,
    );
  const data = Buffer.concat([c.update(gzipSync(raw)), c.final()]);
  fs.mkdirSync("backups", { recursive: true });
  fs.writeFileSync(
    "backups/rental-" + Date.now() + ".enc",
    Buffer.concat([salt, iv, c.getAuthTag(), data]),
    { mode: 0o600, flag: "wx" },
  );
} finally {
  await db.close();
}
