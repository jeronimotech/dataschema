"use client";
import { useEffect, useState } from "react";

/** Switches language keeping the current page. The href is computed after mount from the
 *  browser URL, because pages are served through proxy rewrites (avoids hydration mismatch). */
export function LangSwitch({ lang }: { lang: "en" | "es" }) {
  const other = lang === "en" ? "es" : "en";
  const [href, setHref] = useState(`/${other}`);
  useEffect(() => {
    const { pathname, search, hash } = window.location;
    setHref(pathname.replace(/^(\/_s\/[a-z]+)?\/(en|es)(?=\/|$)/, (_m, pre = "") => `${pre}/${other}`) + search + hash);
  }, [other]);
  return (
    <a href={href} hrefLang={other} className="font-mono text-xs border border-line rounded px-2 py-1 hover:border-ink">
      {other.toUpperCase()}
    </a>
  );
}
