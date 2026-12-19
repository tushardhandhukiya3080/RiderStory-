"use client";
import { useEffect, useRef, useState } from "react";
import { Copy, X, ExternalLink } from "lucide-react";

function destinations(link: string) {
  const url = new URL(link);
  const number = url.pathname.slice(1),
    text = url.searchParams.get("text") || "";
  const web =
    "https://web.whatsapp.com/send?phone=" +
    number +
    "&text=" +
    encodeURIComponent(text);
  return { number, text, web, app: link };
}

export function openChat(link: string) {
  const d = destinations(link);
  const mobile =
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  window.dispatchEvent(new CustomEvent("rider-chat", { detail: d }));
  window.open(mobile ? d.app : d.web, "_blank", "noopener,noreferrer");
}

export function ChatDraft() {
  const ref = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const [draft, set] = useState<ReturnType<typeof destinations> | null>(null);
  const [status, note] = useState("");
  useEffect(() => {
    function prepare(e: Event) {
      note("");
      set((e as CustomEvent).detail);
    }
    function click(e: MouseEvent) {
      const a = (e.target as Element).closest<HTMLAnchorElement>(
        "a[href^='https://wa.me/']",
      );
      if (
        !a ||
        a.closest(".chat-draft") ||
        e.defaultPrevented ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        e.altKey
      )
        return;
      e.preventDefault();
      openChat(a.href);
    }
    window.addEventListener("rider-chat", prepare);
    document.addEventListener("click", click);
    return () => {
      window.removeEventListener("rider-chat", prepare);
      document.removeEventListener("click", click);
    };
  }, []);
  useEffect(() => {
    if (draft) ref.current?.showModal();
  }, [draft]);
  async function copy() {
    if (!draft) return;
    try {
      await navigator.clipboard.writeText(draft.text);
      note("Message copied. Paste it into WhatsApp.");
    } catch {
      field.current?.focus();
      field.current?.select();
      note("Message selected. Use your device’s Copy command.");
    }
  }
  return (
    <dialog
      ref={ref}
      className="chat-draft"
      aria-labelledby="draft-title"
      onClose={() => set(null)}
      onClick={(e) => {
        if (e.target === ref.current) ref.current.close();
      }}
    >
      {draft && (
        <div>
          <button
            type="button"
            className="close"
            aria-label="Close message preview"
            onClick={() => ref.current?.close()}
          >
            <X />
          </button>
          <h3 id="draft-title">Your WhatsApp message</h3>
          <p>
            Send your enquiry to +{draft.number}. If the chat opens blank, copy
            the message below and paste it into WhatsApp.
          </p>
          <textarea
            aria-label="Enquiry message"
            readOnly
            ref={field}
            value={draft.text}
          />
          <button type="button" className="btn" onClick={copy}>
            <Copy />
            Copy message
          </button>
          <div role="status">{status}</div>
          <div className="chat-options">
            <a href={draft.web} target="_blank" rel="noreferrer">
              WhatsApp Web <ExternalLink />
            </a>
            <a href={draft.app} target="_blank" rel="noreferrer">
              WhatsApp app <ExternalLink />
            </a>
          </div>
        </div>
      )}
    </dialog>
  );
}
