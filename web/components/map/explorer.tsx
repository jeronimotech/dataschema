"use client";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { API_URL } from "@/lib/sites";
import type { Feature } from "./leaflet-map";

const LeafletMap = dynamic(() => import("./leaflet-map"), {
  ssr: false,
  loading: () => <div className="w-full h-[70vh] rounded-lg border border-line bg-paper-2 animate-pulse" />,
});

type Std = { id: string; acronym: string; accent: string };

export function MapExplorer({ lang, standards }: { lang: "en" | "es"; standards: Std[] }) {
  const [all, setAll] = useState<Feature[] | null>(null);
  const [error, setError] = useState(false);
  const [active, setActive] = useState<Set<string>>(new Set(standards.map((s) => s.id)));

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("standard");
    if (q && standards.some((s) => s.id === q)) setActive(new Set([q]));
    fetch(`${API_URL}/v1/implementations`).then((r) => r.json()).then((j) => setAll(j.features)).catch(() => setError(true));
  }, [standards]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const f of all ?? []) c[f.properties.standard] = (c[f.properties.standard] ?? 0) + 1;
    return c;
  }, [all]);
  const countries = useMemo(() => new Set((all ?? []).filter((f) => active.has(f.properties.standard)).map((f) => f.properties.country).filter(Boolean)).size, [all, active]);
  const shown = useMemo(() => (all ?? []).filter((f) => active.has(f.properties.standard)), [all, active]);
  const colors = Object.fromEntries(standards.map((s) => [s.id, s.accent]));
  const acronyms = Object.fromEntries(standards.map((s) => [s.id, s.acronym]));

  function toggle(id: string) {
    setActive((prev) => {
      const n = new Set(prev);
      if (n.has(id) && n.size === 1) return new Set(standards.map((s) => s.id));
      if (prev.size === standards.length) return new Set([id]);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {standards.map((s) => {
          const on = active.has(s.id);
          return (
            <button key={s.id} onClick={() => toggle(s.id)}
              className={`flex items-center gap-2 font-mono text-xs px-3 py-1.5 rounded-full border transition ${on ? "border-ink bg-white/80" : "border-line text-ink-2 opacity-60"}`}>
              <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: s.accent }} />
              {s.acronym}
              <span className="text-ink-2">{all ? (counts[s.id] ?? 0).toLocaleString(lang) : "…"}</span>
            </button>
          );
        })}
        <span className="ml-auto text-xs text-ink-2 font-mono">
          {all && `${shown.length.toLocaleString(lang)} ${lang === "es" ? "implementaciones" : "implementations"} · ${countries} ${lang === "es" ? "países" : "countries"}`}
        </span>
      </div>
      {error ? (
        <p className="text-sm text-red-700">{lang === "es" ? "No se pudo cargar el mapa." : "Could not load the map."}</p>
      ) : (
        <LeafletMap features={all ? shown : undefined} colors={colors} acronyms={acronyms} lang={lang} />
      )}
    </div>
  );
}
