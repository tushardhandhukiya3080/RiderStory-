import fs from "node:fs";
import { randomBytes } from "node:crypto";
const file = ".env.local";
if (!fs.existsSync(file))
  fs.writeFileSync(
    file,
    "RIDER_MODE=local\nRIDER_SECRET=" + randomBytes(40).toString("hex") + "\n",
    { mode: 0o600, flag: "wx" },
  );
else console.log("Using existing .env.local");
fs.mkdirSync(".private", { recursive: true });
