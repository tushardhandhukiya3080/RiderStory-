"use client";
import { useState, useEffect } from "react";
import { api, issue } from "./client";
export function StaffAuth() {
  const [auth, set] = useState<any>(null),
    [error, note] = useState(""),
    [busy, wait] = useState(false),
    [remaining, count] = useState(0);
  useEffect(() => {
    if (remaining) {
      const t = setTimeout(() => count(remaining - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [remaining]);
  async function send() {
    if (busy) return;
    wait(true);
    note("");
    try {
      const token =
        auth?.token ||
        (await (await import("./firebase-client")).identity("google"));
      const email = JSON.parse(
        atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
      ).email;
      const body = { token, email, channel: "email" };
      const r = await api("staffCode", body);
      set({ ...body, challenge: r.challenge });
      count(60);
    } catch (e) {
      note(issue(e));
    } finally {
      wait(false);
    }
  }
  return (
    <main className="gate">
      <form
        className="compact board"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!auth) return send();
          if (busy) return;
          wait(true);
          try {
            await api("staffVerify", {
              ...auth,
              code: new FormData(e.currentTarget).get("code"),
            });
            localStorage.setItem("rs-sync", String(Date.now()));
            location.replace("/admin/");
          } catch (e) {
            note(issue(e));
          } finally {
            wait(false);
          }
        }}
      >
        <small>RIDER’S STORY / STAFF</small>
        <h2>Staff sign in</h2>
        {auth && (
          <label>
            Email verification code
            <input
              name="code"
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="[0-9]{6}"
              required
            />
          </label>
        )}
        <button className="btn" disabled={busy}>
          {busy
            ? "Please wait…"
            : auth
              ? "Verify & Continue"
              : "Continue with Google"}
        </button>
        {auth && (
          <button type="button" disabled={busy || !!remaining} onClick={send}>
            Resend OTP {remaining || ""}
          </button>
        )}
        <p role="alert">{error}</p>
        <a href="/">Return to rentals</a>
      </form>
    </main>
  );
}

export function KeyLogin() {
  const [msg, tell] = useState("");
  async function run(action: string, body: { key: FormDataEntryValue | null }) {
    try {
      await api(action, body);
      localStorage.setItem("rs-sync", String(Date.now()));
      location.replace("/admin/");
    } catch (e) {
      tell(issue(e));
    }
  }

  return (
    <main className="gate">
      <form
        className="compact board"
        onSubmit={(e) => {
          e.preventDefault();
          run("staffLogin", {
            key: new FormData(e.currentTarget).get("key"),
          });
        }}
      >
        <small>RIDER’S STORY / STAFF</small>
        <h2>Staff sign in</h2>
        <label>
          Private access key
          <input
            type="password"
            required
            name="key"
            autoComplete="current-password"
          />
        </label>
        <button className="btn">Open workspace →</button>
        <p role="alert">{msg}</p>
        <a href="/">Return to rentals</a>
      </form>
    </main>
  );
}
