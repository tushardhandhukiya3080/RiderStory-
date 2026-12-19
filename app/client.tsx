"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
  ReactNode,
} from "react";
import {
  ChevronDown,
  Heart,
  LogOut,
  UserRound,
  ShieldCheck,
} from "lucide-react";
import { Customer, defaultOffer, channels } from "./model";
import { site } from "./data";
type State = {
  user: Customer | null;
  local: boolean;
  sms: boolean;
  emailOtp: boolean;
  google: string;
  offer: typeof defaultOffer;
  paused: string[];
  consent: string;
};
const initial: State = {
  user: null,
  local: true,
  sms: false,
  emailOtp: false,
  google: "",
  offer: defaultOffer,
  paused: [],
  consent: "",
};
type Context = State & {
  ready: boolean;
  configFailed: boolean;
  refresh: () => Promise<Customer | null>;
  logout: () => void;
  favs: string[];
  toggle: (n: string) => void;
  consentTo: (v: boolean) => Promise<void>;
};
const Account = createContext<Context>(null!);
export const useAccount = () => useContext(Account);
export const issue = (e: unknown) =>
  e instanceof Error ? e.message : "Try again.";
export async function api(action: string, data: Record<string, unknown> = {}) {
  let r: Response;
  try {
    r = await fetch("/api/crm/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...data,
        action,
        allow: document.cookie.includes("rs-consent=yes"),
      }),
      signal: AbortSignal.timeout(22000),
    });
  } catch {
    throw Error("Unable to connect. Please check your internet connection.");
  }
  const result = await r
    .json()
    .catch(() => ({ error: "Service unavailable. Please retry." }));
  if (!r.ok || result.error) throw Error(result.error || "Please try again.");
  return result;
}
export function track(event: string, detail = "") {
  if (
    typeof window === "undefined" ||
    !document.cookie.includes("rs-consent=yes")
  )
    return;
  const page = location.pathname.replace(/^\/|\/$/g, "");
  if (/^(admin|dashboard|api)(\/|$)/.test(page)) return;
  const u = new URL(location.href);
  let source = u.searchParams.get("utm_source");
  if (!source && document.referrer) {
    try {
      const ref = new URL(document.referrer);
      if (ref.host !== location.host) source = ref.hostname;
    } catch {}
  }
  void api("event", {
    event,
    page,
    source: source || "direct",
    medium:
      u.searchParams.get("utm_medium") ||
      (u.searchParams.has("gclid") ? "cpc" : ""),
    campaign: u.searchParams.get("utm_campaign"),
    detail,
  }).catch(() => {});
  const mapped: Record<string, string> = {
    landing: "page_view",
    vehicle_detail: "view_vehicle",
    selected_vehicle: "select_vehicle",
    location_selected: "select_city",
    booking_start: "booking_started",
    auth_start: "login_started",
    registered: "sign_up",
    booking_request: "booking_request_submitted",
    lead_submitted: "generate_lead",
  };
  const layer = ((window as any).dataLayer ??= []);
  layer.push({ event: mapped[event] || event, page_path: location.pathname });
}
const guest = "rs-saved";
export function Provider({ children }: { children: ReactNode }) {
  const [state, set] = useState(initial),
    [configFailed, failed] = useState(false),
    [ready, mark] = useState(false),
    [favs, save] = useState<string[]>([]),
    [error, note] = useState("");
  const lock = useRef(false);
  async function refresh() {
    const data: State = await api("state");
    const localCars: string[] = JSON.parse(localStorage.getItem(guest) || "[]");
    let list = localCars;
    if (data.user) {
      list = Array.from(new Set([...data.user.saved, ...localCars]));
      if (localCars.length) {
        await api("save", { saved: list });
        localStorage.removeItem(guest);
      }
    }
    failed(false);
    note("");
    set(data);
    save(list);
    mark(true);
    return data.user;
  }
  useEffect(() => {
    if (location.pathname.startsWith("/admin")) return;
    refresh()
      .then(() => {
        if (document.cookie.includes("rs-consent=yes")) {
          if (!sessionStorage.rsConsent) {
            api("consent", { enabled: true })
              .then(visit)
              .catch(() => {});
            sessionStorage.rsConsent = "1";
          } else visit();
        }
      })
      .catch((e) => {
        failed(true);
        mark(true);
        note(issue(e));
      });
    function reload(e: PageTransitionEvent) {
      if (e.persisted) location.reload();
    }
    function sync(e: StorageEvent) {
      if (e.key === "rs-sync") location.reload();
    }
    window.addEventListener("pageshow", reload);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("pageshow", reload);
      window.removeEventListener("storage", sync);
    };
  }, []);
  function visit() {
    if (
      location.pathname.startsWith("/dashboard") ||
      location.pathname.startsWith("/admin")
    )
      return;
    const id = process.env.NEXT_PUBLIC_APPROVED_GTM;
    if (
      id &&
      /^GTM-[A-Z0-9]+$/.test(id) &&
      !document.getElementById("approved-tags")
    ) {
      const w = window as any;
      const layer = (w.dataLayer ??= []);
      layer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      const script = document.createElement("script");
      script.id = "approved-tags";
      script.async = true;
      script.src = "https://www.googletagmanager.com/gtm.js?id=" + id;
      document.head.append(script);
    }

    track("landing");
    if (location.pathname === "/") track("homepage");
  }
  async function consentTo(enabled: boolean) {
    if (enabled && state.consent === "yes") return;
    await api("consent", { enabled });
    set((old) => ({ ...old, consent: enabled ? "yes" : "no" }));
    sessionStorage.rsConsent = "1";
    if (enabled && state.consent !== "yes") visit();
    else if (!enabled && document.getElementById("approved-tags"))
      location.reload();
  }
  async function logout() {
    try {
      await api("logout");
      sessionStorage.removeItem("trip");
      sessionStorage.removeItem("progress");
      sessionStorage.removeItem("rsConsent");
      localStorage.setItem("rs-sync", String(Date.now()));
      location.replace("/");
    } catch (e) {
      note(issue(e));
    }
  }
  async function toggle(n: string) {
    if (lock.current) return;
    lock.current = true;
    const next = favs.includes(n) ? favs.filter((v) => v !== n) : [...favs, n];
    try {
      if (state.user) await api("save", { saved: next });
      else localStorage.setItem(guest, JSON.stringify(next));
      save(next);
    } catch (e) {
      note(issue(e));
    } finally {
      lock.current = false;
    }
  }
  return (
    <Account.Provider
      value={{
        ...state,
        configFailed,
        ready,
        refresh,
        logout,
        favs,
        toggle,
        consentTo,
      }}
    >
      {children}
      {error && (
        <div className="crm-toast" role="alert">
          {error} <button onClick={() => note("")}>Dismiss</button>
        </div>
      )}
    </Account.Provider>
  );
}
export function HeartButton({ name }: { name: string }) {
  const { ready, favs, toggle } = useAccount(),
    on = favs.includes(name);
  return (
    <button
      type="button"
      disabled={!ready}
      className="save-car"
      aria-pressed={on}
      aria-label={(on ? "Remove " : "Save ") + name}
      onClick={() => toggle(name)}
    >
      <Heart fill={on ? "currentColor" : "none"} />
    </button>
  );
}
export function AccountMenu({ login }: { login: (signup?: boolean) => void }) {
  const { user, logout } = useAccount(),
    [open, show] = useState(false);
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function outside(e: Event) {
      if (!el.current?.contains(e.target as Node)) show(false);
    }
    function esc(e: KeyboardEvent) {
      if (e.key === "Escape") show(false);
    }
    document.addEventListener("click", outside);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("click", outside);
      document.removeEventListener("keydown", esc);
    };
  }, []);
  return (
    <div className="member" ref={el}>
      {user ? (
        <>
          <button
            className="member-name"
            aria-label="My account"
            aria-expanded={open}
            onClick={() => show(!open)}
          >
            <b>{user.name[0].toUpperCase()}</b>
            <span>{user.name.split(" ")[0]}</span>
            <ChevronDown />
          </button>
          {open && (
            <div className="member-pop">
              <a href="/dashboard/">My Account</a>
              <a href="/dashboard/bookings/">My Bookings</a>
              <a href="/dashboard/saved-cars/">Saved Cars</a>
              <a href="/dashboard/profile/">My Profile</a>
              <a href="/dashboard/profile/#settings">Account Settings</a>
              <a href="/dashboard/support/">Help &amp; Support</a>
              <button onClick={logout}>
                <LogOut /> Logout
              </button>
            </div>
          )}
        </>
      ) : (
        <span className="account-actions">
          <button className="sign-link" onClick={() => login(false)}>
            <UserRound /> Login
          </button>
          <span aria-hidden="true">/</span>
          <button className="sign-link" onClick={() => login(true)}>
            Sign Up
          </button>
        </span>
      )}
    </div>
  );
}
export function Privacy({ close }: { close: () => void }) {
  const { consentTo, user } = useAccount(),
    [error, note] = useState("");
  async function decide(on: boolean) {
    try {
      await consentTo(on);
      close();
    } catch (e) {
      note(issue(e));
    }
  }
  return (
    <div className="compact">
      <small>
        <ShieldCheck /> PRIVACY CHOICES
      </small>
      <h2>Your privacy</h2>
      <p>
        We use essential storage for trip selections, saved cars and sign-in.
        Optional analytics record visits, referral campaigns, searches and
        clicks. If you submit an enquiry with analytics enabled, we link that
        session to the enquiry. Declining clears that link for this session.
      </p>
      <p>
        Change your choice any time in the footer.{" "}
        {user && <a href="/dashboard/profile/">Manage contact preferences</a>}{" "}
        <a href={site + "privacy-policy/"}>Privacy Policy ↗</a>
      </p>
      <div className="actions">
        <button className="btn" onClick={() => decide(true)}>
          Allow analytics
        </button>
        <button className="sign-link" onClick={() => decide(false)}>
          Essential only
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
export function Marketing({ selected = [] }: { selected?: string[] }) {
  return (
    <fieldset className="choices">
      <legend>Offers and updates (optional)</legend>
      {["WhatsApp", "SMS", "Email"].map((c) => (
        <label key={c}>
          <input
            type="checkbox"
            name="marketing"
            value={c}
            defaultChecked={selected.includes(c)}
          />
          {c}
        </label>
      ))}
    </fieldset>
  );
}
export function Permission({ email = true }: { email?: boolean }) {
  return (
    <>
      <fieldset className="choices">
        <legend>How may we contact you about this request?</legend>
        {channels
          .filter((c) => c !== "Email" || email)
          .map((c) => (
            <label key={c}>
              <input
                type="checkbox"
                name="channels"
                value={c}
                defaultChecked={c === "Call"}
              />
              {c}
            </label>
          ))}
      </fieldset>
      <div className="privacy-copy">
        We use these details to process your request and contact you on the
        channels you choose.{" "}
        <a target="_blank" href={site + "privacy-policy/"}>
          Privacy Policy ↗
        </a>
      </div>
    </>
  );
}
export function Preview() {
  return null;
}
