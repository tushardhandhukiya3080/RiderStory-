import http from "node:http";
import fs from "node:fs";
import { randomBytes } from "node:crypto";
import { parseEnv } from "node:util";
import { gmail } from "../app/server/gmail.mjs";
const origin = "http://127.0.0.1:3122",
  token = randomBytes(32).toString("hex");
let busy = false,
  last = 0;
http
  .createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Referrer-Policy", "same-origin");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
    );
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    const deny = () => {
      res.writeHead(403);
      res.end("Open the setup page directly on this computer.");
    };
    if (req.headers.host !== "127.0.0.1:3122" || req.url !== "/") return deny();
    function page(message = "", done = false) {
      res.end(
        `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><title>Rider’s Story · Gmail setup</title><style>body{background:#edf6f2;color:#103e32;font:16px/1.55 system-ui;margin:6vh auto;max-width:510px;padding:18px}main{background:white;border-radius:22px;padding:30px}a{color:#005342}input,button{font:inherit;padding:12px;border:1px solid #98b9ae;border-radius:10px;width:100%;box-sizing:border-box;margin:6px 0 18px}button{background:#004c40;color:white;cursor:pointer}small{letter-spacing:2px}h1{line-height:1.2}strong{display:block;margin:15px 0}</style><main><small>RIDER’S STORY · LOCAL ONLY</small><h1>Connect Gmail</h1><strong>${message}</strong>${done ? '<a href="http://127.0.0.1:3120/">Open Rider’s Story</a>' : `<p>Open <a target="_blank" rel="noreferrer" href="https://myaccount.google.com/apppasswords">Google App Passwords ↗</a> for the sender account. Create one named Rider’s Story. Google may require 2-Step Verification.</p><form method="post" autocomplete="off"><input type="hidden" name="token" value="${token}"><label>Sending Gmail address<input name="user" type="email" required></label><label>Google App Password<input type="password" name="pass" required autocomplete="new-password" maxlength="32" placeholder="16 characters"></label><button>Verify and save locally</button></form><p>Never enter your regular password. This checks Gmail sign-in and saves the app password in the project's private .env.local file. No email is sent by this check.</p>`}</main>`,
      );
    }
    if (req.method === "GET") return page();
    if (
      req.method !== "POST" ||
      req.headers.origin !== origin ||
      req.headers["content-type"] !== "application/x-www-form-urlencoded" ||
      !(Number(req.headers["content-length"]) <= 2048)
    )
      return deny();
    let locked = false;
    try {
      let body = "";
      for await (const part of req) body += part;
      const data = new URLSearchParams(body);
      if (data.get("token") !== token) return deny();
      if (busy || Date.now() - last < 3000)
        return page("Wait a moment and retry.");
      busy = locked = true;
      last = Date.now();
      const file = ".env.local",
        before = fs.readFileSync(file, "utf8"),
        env = parseEnv(before);
      if (env.SMTP_PASS)
        return page("A sender is already configured. No changes made.");
      const user = data.get("user")?.trim(),
        pass = data.get("pass")?.replaceAll(" ", "");
      if (
        !/^[A-Za-z0-9._+-]+@[a-z0-9.-]+$/i.test(user || "") ||
        !/^[a-zA-Z0-9]{16}$/.test(pass || "")
      )
        return page(
          "Enter the sender address and the 16-character Google App Password.",
        );
      const result = await gmail({ ...env, SMTP_USER: user, SMTP_PASS: pass });
      if (!result.ok)
        return page(
          "Gmail verification failed (" +
            result.reason +
            "). Check the account and App Password.",
        );
      const next = before
        .replace(/^SMTP_USER=[^\r\n]*/m, "SMTP_USER=" + user)
        .replace(/^SMTP_PASS=[^\r\n]*/m, "SMTP_PASS=" + pass);
      if (
        parseEnv(next).SMTP_PASS !== pass ||
        parseEnv(next).SMTP_USER !== user ||
        fs.readFileSync(file, "utf8") !== before
      )
        return page("Settings changed. Please retry.");
      fs.writeFileSync(file, next, { mode: 0o600 });
      page(
        "Gmail verified and saved. You can now request a code on the local site.",
        true,
      );
    } catch {
      page("Setup could not finish. Please check your local settings.");
    } finally {
      if (locked) busy = false;
    }
  })
  .listen(3122, "127.0.0.1", () => console.log(origin));
