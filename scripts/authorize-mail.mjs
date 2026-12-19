import { parseEnv } from "node:util";
import fs from "node:fs";
import http from "node:http";
import { randomBytes, createHash } from "node:crypto";
import { scope } from "../app/server/google-mail.mjs";
const file = ".env.local",
  env = parseEnv(fs.readFileSync(file, "utf8"));
const owner = env.ADMIN_EMAIL;
if (!owner || owner !== env.GMAIL_SENDER_EMAIL) throw Error("Configure matching admin and sender addresses");
const id = env.GOOGLE_CLIENT_ID,
  secret = env.GOOGLE_CLIENT_SECRET;
if (!id?.startsWith("209208812527-") || !secret)
  throw Error(
    "Set the RiderStory Gmail OAuth web client ID and secret in .env.local first.",
  );
const state = randomBytes(32).toString("hex"),
  verifier = randomBytes(48).toString("base64url"),
  redirect = "http://127.0.0.1:3123/oauth/callback";
const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
url.search = new URLSearchParams({
  client_id: id,
  redirect_uri: redirect,
  response_type: "code",
  scope,
  state,
  access_type: "offline",
  prompt: "consent",
  login_hint: owner,
  code_challenge_method: "S256",
  code_challenge: createHash("sha256").update(verifier).digest("base64url"),
});
let used = false;
const server = http
  .createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    const u = new URL(req.url, redirect);
    if (req.headers.host === "127.0.0.1:3123" && req.url === "/" && !used) {
      res.writeHead(302, { Location: url.href });
      return res.end();
    }
    if (
      req.headers.host !== "127.0.0.1:3123" ||
      u.pathname !== "/oauth/callback" ||
      used ||
      u.searchParams.get("state") !== state ||
      !u.searchParams.get("code")
    ) {
      res.writeHead(403);
      return res.end("Authorization not completed.");
    }
    used = true;
    try {
      const response = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(15000),
        body: new URLSearchParams({
          client_id: id,
          client_secret: secret,
          redirect_uri: redirect,
          code: u.searchParams.get("code"),
          code_verifier: verifier,
          grant_type: "authorization_code",
        }),
      });
      const t = await response.json();
      if (
        !response.ok ||
        t.scope !== scope ||
        !t.refresh_token ||
        !/^[-A-Za-z0-9_./~]+$/.test(t.refresh_token)
      )
        throw Error();
      const s = fs.readFileSync(file, "utf8"),
        line = "GOOGLE_REFRESH_TOKEN=" + t.refresh_token;
      fs.writeFileSync(
        file,
        /^GOOGLE_REFRESH_TOKEN=/m.test(s)
          ? s.replace(/^GOOGLE_REFRESH_TOKEN=.*$/m, line)
          : s + "\n" + line + "\n",
      );
      res.end("Gmail send-only consent saved locally. Restart the local app.");
    } catch {
      res.end(
        "Authorization failed. Verify the client, redirect URI and send-only permission.",
      );
    }
    server.close();
  })
  .listen(3123, "127.0.0.1", () =>
    console.log("Open this once in your browser:", "http://127.0.0.1:3123/"),
  );
setTimeout(() => server.close(), 900000).unref();
