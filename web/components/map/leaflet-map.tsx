"use client";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import L from "leaflet";
import "leaflet.markercluster";
import { useEffect, useRef } from "react";

export type Feature = {
  geometry: { coordinates: [number, number] };
  properties: {
    id: string; standard: string; organization?: string; name?: string; place?: string; country?: string;
    url?: string; versions?: string[]; community?: boolean; evidence_urls?: string[];
    source: { name: string; url: string; license: string };
  };
};

const TILE = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

function el(tag: string, text?: string, cls?: string) {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}
function link(href: string, text: string) {
  const a = el("a", text) as HTMLAnchorElement;
  if (/^https?:\/\//.test(href)) a.href = href;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  return a;
}

function popup(f: Feature, accent: string, acronym: string, lang: "en" | "es") {
  const p = f.properties;
  const root = el("div", undefined, "ds-pop");
  const tag = el("div", acronym, "ds-pop-tag");
  tag.style.color = accent;
  root.append(tag, el("div", p.organization || p.name || "—", "ds-pop-title"));
  if (p.name && p.name !== p.organization) root.append(el("div", p.name, "ds-pop-sub"));
  const where = [p.place, p.country].filter(Boolean).join(" · ");
  if (where) root.append(el("div", where, "ds-pop-sub"));
  if (p.versions?.length) root.append(el("div", `${lang === "es" ? "Versión" : "Version"}: ${p.versions.join(", ")}`, "ds-pop-sub"));
  if (p.url) root.append(link(p.url, lang === "es" ? "Ver más ↗" : "More ↗"));
  for (const u of p.evidence_urls ?? []) {
    const e = link(u, lang === "es" ? "Evidencia ↗" : "Evidence ↗");
    root.append(el("br"), e);
  }
  const badge = el("div", p.community
    ? (lang === "es" ? "Solo en dataschema.co · verificado" : "dataschema.co only · verified")
    : (lang === "es" ? "Fuente oficial" : "Official source"), p.community ? "ds-pop-badge ds-pop-badge-community" : "ds-pop-badge");
  root.append(badge);
  const src = el("div", undefined, "ds-pop-src");
  if (p.community) {
    src.append(lang === "es"
      ? "Reportado por la comunidad con evidencia y revisado por Jerónimo. Aún no figura en el registro oficial del estándar."
      : "Reported by the community with evidence and reviewed by Jerónimo. Not yet in the standard's official registry.");
  } else {
    src.append(link(p.source.url, p.source.name), ` · ${p.source.license}`);
  }
  root.append(src);
  return root;
}

export default function LeafletMap({
  features, colors, acronyms, lang, onPick, picked, height = "70vh",
}: {
  features?: Feature[];
  colors: Record<string, string>;
  acronyms: Record<string, string>;
  lang: "en" | "es";
  onPick?: (lat: number, lon: number) => void;
  picked?: [number, number] | null;
  height?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.MarkerClusterGroup | null>(null);
  const pin = useRef<L.CircleMarker | null>(null);

  useEffect(() => {
    if (!box.current || map.current) return;
    const m = L.map(box.current, { worldCopyJump: true, minZoom: 2 }).setView([15, -40], 2);
    L.tileLayer(TILE, { attribution: ATTR, maxZoom: 19 }).addTo(m);
    map.current = m;
    if (onPick) m.on("click", (e: L.LeafletMouseEvent) => onPick(+e.latlng.lat.toFixed(5), +e.latlng.lng.toFixed(5)));
    return () => { m.remove(); map.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m || !features) return;
    layer.current?.remove();
    const g = L.markerClusterGroup({
      showCoverageOnHover: false, maxClusterRadius: 45, chunkedLoading: true,
      iconCreateFunction: (c) => {
        const n = c.getChildCount();
        const size = n < 10 ? 30 : n < 100 ? 36 : 44;
        const mixed = c.getAllChildMarkers().some((m) => (m.options as L.CircleMarkerOptions).fillColor === "#ffffff");
        return L.divIcon({ html: `<div class="ds-cluster-inner">${n}</div>`, className: mixed ? "ds-cluster ds-cluster-community" : "ds-cluster", iconSize: [size, size] });
      },
    });
    for (const f of features) {
      const [lon, lat] = f.geometry.coordinates;
      const color = colors[f.properties.standard] ?? "#14171a";
      const mk = f.properties.community
        ? L.circleMarker([lat, lon], { radius: 6.5, color, weight: 3, fillColor: "#ffffff", fillOpacity: 1 })
        : L.circleMarker([lat, lon], { radius: 6, color: "#fff", weight: 1.5, fillColor: color, fillOpacity: 0.95 });
      mk.bindPopup(() => popup(f, color, acronyms[f.properties.standard] ?? f.properties.standard, lang));
      g.addLayer(mk);
    }
    g.addTo(m);
    layer.current = g;
  }, [features, colors, acronyms, lang]);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    pin.current?.remove();
    if (picked) {
      pin.current = L.circleMarker(picked, { radius: 9, color: "#14171a", weight: 3, fillColor: "#E4572E", fillOpacity: 1 }).addTo(m);
    }
  }, [picked]);

  return <div ref={box} style={{ height }} className="w-full rounded-lg border border-line overflow-hidden ds-map" />;
}
