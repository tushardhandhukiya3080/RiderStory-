import http from "node:http";
const mail = [];
const escape = (s) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
http
  .createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
    );
    const deny = () => {
      res.writeHead(403);
      res.end();
    };
    if (
      req.headers.host !== "127.0.0.1:8025" ||
      req.headers.origin ||
      req.headers["sec-fetch-site"] === "cross-site"
    )
      return deny();
    if (
      req.method === "POST" &&
      req.url === "/deliver" &&
      req.headers["content-type"] === "application/json"
    ) {
      try {
        let body = "";
        for await (const part of req) {
          body += part;
          if (body.length > 16000) return deny();
        }
        const { to, text, subject } = JSON.parse(body);
        if (![to, text, subject].every((x) => typeof x === "string"))
          return deny();
        mail.unshift({ to, text, subject });
        mail.splice(50);
        res.writeHead(202);
        res.end();
        return;
      } catch {
        return deny();
      }
    }
    if (req.method !== "GET") return deny();
    if (req.url === "/messages") {
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(mail));
      return;
    }
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(
      `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><title>Rider’s Story | Local inbox</title><style>body{background:#eef5f2;color:#093931;font:16px/1.6 system-ui;max-width:620px;margin:auto;padding:20px}article{background:white;border-radius:18px;padding:24px;margin:20px 0;overflow-wrap:anywhere}pre{white-space:pre-wrap;font:inherit}a{color:#00654d}strong{font-size:28px;letter-spacing:5px}</style><h1>Local test inbox</h1><a href="/">Refresh messages</a>` +
        mail
          .map(
            (m) =>
              "<article>" +
              escape(m.to) +
              "<h2>" +
              escape(m.subject) +
              "</h2><pre>" +
              escape(m.text).replace(/\b\d{6}\b/, "<strong>$&</strong>") +
              "</pre></article>",
          )
          .join(""),
    );
  })
  .listen(8025, "127.0.0.1", () =>
    console.log("Local inbox http://127.0.0.1:8025"),
  );
