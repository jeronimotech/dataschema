"use client";
import { track } from "@/lib/track";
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
  const [origin, setOrigin] = useState<"all" | "official" | "community">("all");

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
  const byOrigin = (f: Feature) => origin === "all" || (origin === "community") === Boolean(f.properties.community);
  const shown = useMemo(() => (all ?? []).filter((f) => active.has(f.properties.standard) && byOrigin(f)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [all, active, origin]);
  const countries = useMemo(() => new Set(shown.map((f) => f.properties.country).filter(Boolean)).size, [shown]);
  const communityCount = useMemo(() => (all ?? []).filter((f) => f.properties.community).length, [all]);
  const colors = Object.fromEntries(standards.map((s) => [s.id, s.accent]));
  const acronyms = Object.fromEntries(standards.map((s) => [s.id, s.acronym]));

  function toggle(id: string) {
    track("map_filter", { standard: id });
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
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
        <div className="flex rounded-full border border-line overflow-hidden font-mono">
          {([["all", lang === "es" ? "Todas" : "All"], ["official", lang === "es" ? "Fuente oficial" : "Official source"], ["community", lang === "es" ? `Solo dataschema.co (${communityCount})` : `dataschema.co only (${communityCount})`]] as const).map(([k, label]) => (
            <button key={k} onClick={() => setOrigin(k)} className={`px-3 py-1.5 ${origin === k ? "bg-ink text-paper" : "text-ink-2 hover:text-ink"}`}>{label}</button>
          ))}
        </div>
        <span className="flex items-center gap-2 text-ink-2">
          <svg width="14" height="14"><circle cx="7" cy="7" r="5.5" fill="#14171a" stroke="#fff" strokeWidth="1.5" /></svg>
          {lang === "es" ? "Registrado en la fuente oficial del estándar" : "Listed in the standard's official source"}
        </span>
        <span className="flex items-center gap-2 text-ink-2">
          <svg width="14" height="14"><circle cx="7" cy="7" r="5" fill="#fff" stroke="#14171a" strokeWidth="2.5" /></svg>
          {lang === "es" ? "Solo en dataschema.co: reportado por la comunidad y verificado" : "dataschema.co only: community-reported and verified"}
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
