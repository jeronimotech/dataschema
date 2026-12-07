import { API_URL } from "./sites";

/**
 * First-party, cookieless analytics. Nothing is stored in the browser; the API derives a
 * daily-rotating anonymous visitor hash. Honors Do Not Track.
 */
let ctx: { site: string; lang: string } = { site: "www", lang: "en" };
export function setTrackContext(c: { site: string; lang: string }) { ctx = c; }

function send(body: Record<string, unknown>) {
  if (typeof window === "undefined" || navigator.doNotTrack === "1") return;
  if (window.location.pathname.includes("/admin")) return;
  const data = JSON.stringify({ ...ctx, path: window.location.pathname, ...body });
  const url = `${API_URL}/v1/collect`;
  // text/plain keeps it a "simple" CORS request (no preflight)
  if (!navigator.sendBeacon?.(url, new Blob([data], { type: "text/plain" }))) {
    fetch(url, { method: "POST", body: data, keepalive: true, headers: { "content-type": "text/plain" } }).catch(() => {});
  }
}

export function trackPageview() {
  send({ type: "pageview", referrer: document.referrer });
}

export function track(name: string, props?: Record<string, string | number | boolean | null | undefined>) {
  send({ type: "event", name, props });
}
