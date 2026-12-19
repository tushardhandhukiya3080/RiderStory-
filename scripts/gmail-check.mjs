import { gmail } from "../app/server/gmail.mjs";
import { parseEnv } from "node:util";
import fs from "node:fs";
import tls from "node:tls";
if (process.argv.includes("--tls-only")) {
  const client = tls.connect({
    host: "smtp.gmail.com",
    servername: "smtp.gmail.com",
    port: 465,
    rejectUnauthorized: true,
    minVersion: "TLSv1.2",
  });
  client.setTimeout(7000, () => client.destroy(new Error("Timeout")));
  client.once("data", (data) => {
    if (client.authorized && data.toString().startsWith("220"))
      console.log(
        "Gmail SMTP greeting and verified TLS connection on 465. No login or email attempted.",
      );
    else process.exitCode = 1;
    client.end("QUIT\r\n");
  });
  client.on("error", () => {
    console.error("Could not establish verified Gmail SMTP TLS connection.");
    process.exitCode = 1;
  });
} else {
  const env = parseEnv(fs.readFileSync(".env.local", "utf8"));
  const result = await gmail(env);
  if (result.ok) console.log("SMTP authentication verified. No message sent.");
  else {
    console.error("Gmail verification failed:", result.reason);
    process.exitCode = 1;
  }
}
