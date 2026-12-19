import fs from "node:fs";
import { randomBytes, createHash } from "node:crypto";
const [name, role = "admin"] = process.argv.slice(2);
if (
  !name ||
  !["admin", "agent"].includes(role) ||
  !/^[a-z][a-z0-9_-]{1,32}$/i.test(name)
)
  throw Error("Usage: npm run staff -- operator admin");
const token = randomBytes(24).toString("base64url");
const file = ".private/staff.json";
fs.mkdirSync(".private", { recursive: true });
const entries = fs.existsSync(file)
  ? JSON.parse(fs.readFileSync(file, "utf8"))
  : [];
const next = entries.filter((e) => e.name !== name);
next.push({
  name,
  role,
  hash: createHash("sha256").update(token).digest("hex"),
});
fs.writeFileSync(file, JSON.stringify(next), { mode: 0o600 });
console.log(
  "Local sign-in for " +
    name +
    " at /admin/ — store this access key privately. It is shown once.\n" +
    token,
);
