"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { setTrackContext, track, trackPageview } from "@/lib/track";

export function Tracker({ site, lang }: { site: string; lang: string }) {
  const pathname = usePathname();
  useEffect(() => { setTrackContext({ site, lang }); }, [site, lang]);
  useEffect(() => { trackPageview(); }, [pathname]);
  useEffect(() => {
    function onClick(e: MouseEvent) {
      const el = (e.target as HTMLElement | null)?.closest("a, button") as HTMLAnchorElement | HTMLButtonElement | null;
      if (!el || el.closest("[data-no-track]")) return;
      const label = (el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 60);
      let href = el instanceof HTMLAnchorElement ? el.href : "";
      if (href) {
        const u = new URL(href);
        href = u.host === window.location.host ? u.pathname + u.search : u.host + u.pathname;
      }
      track("click", { label, href: href.slice(0, 160) });
    }
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);
  return null;
}
