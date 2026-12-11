"use client";
import { useCallback, useEffect, useState } from "react";
import { API_URL } from "@/lib/sites";
import { MetricsDashboard } from "./admin-metrics";

type Sub = {
  id: string; created_at: string; status: string; standard: string; versions?: string | null; organization: string;
  role?: string | null; place: string; country?: string | null; lat: number; lon: number; url?: string | null;
  description?: string | null; evidence_urls: string[]; has_file: boolean; evidence_filename?: string | null;
  contact_name: string; email: string; language?: string | null; reviewed_at?: string | null; review_note?: string | null;
};
type Sponsor = { id: string; created_at: string; organization: string; website?: string | null; contact_name: string; email: string; country?: string | null; org_type?: string | null; sponsorship_type?: string | null; message?: string | null; language?: string | null; status?: string };
type Std = { id: string; acronym: string; accent: string };

const T = {
  en: { title: "Admin", token: "Admin token", enter: "Enter", logout: "Log out", bad: "Invalid token.", metrics: "Metrics", pending: "Pending", approved: "Approved", rejected: "Rejected", sponsors: "Sponsors", empty: "Nothing here.", approve: "Approve & publish", reject: "Reject", unpublish: "Unpublish", restore: "Approve", note: "Review note (internal)", file: "Download evidence file", evidence: "Evidence", contact: "Contact (never published)", onMap: "View on map", reviewed: "Reviewed", refresh: "Refresh" },
  es: { title: "Admin", token: "Token de admin", enter: "Entrar", logout: "Salir", bad: "Token inválido.", metrics: "Métricas", pending: "Pendientes", approved: "Aprobados", rejected: "Rechazados", sponsors: "Sponsors", empty: "No hay nada aquí.", approve: "Aprobar y publicar", reject: "Rechazar", unpublish: "Retirar del mapa", restore: "Aprobar", note: "Nota de revisión (interna)", file: "Descargar archivo de evidencia", evidence: "Evidencia", contact: "Contacto (nunca se publica)", onMap: "Ver en el mapa", reviewed: "Revisado", refresh: "Actualizar" },
};
const KEY = "ds-admin-token";

export function AdminApp({ lang, standards }: { lang: "en" | "es"; standards: Std[] }) {
  const t = T[lang];
  const [token, setToken] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [tab, setTab] = useState<"metrics" | "new" | "approved" | "rejected" | "sponsors">("metrics");
  const [subs, setSubs] = useState<Sub[] | null>(null);
  const [sponsors, setSponsors] = useState<Sponsor[] | null>(null);
  const [error, setError] = useState("");
  const std = Object.fromEntries(standards.map((s) => [s.id, s]));

  useEffect(() => setToken(sessionStorage.getItem(KEY)), []);

  const api = useCallback(async (path: string, init?: RequestInit) => {
    const r = await fetch(`${API_URL}${path}`, { ...init, headers: { ...(init?.headers ?? {}), Authorization: `Bearer ${token}` } });
    if (r.status === 401) { sessionStorage.removeItem(KEY); setToken(null); setError(t.bad); throw new Error("401"); }
    return r;
  }, [token, t.bad]);

  const load = useCallback(async () => {
    if (!token || tab === "metrics") return;
    setSubs(null); setSponsors(null);
    try {
      if (tab === "sponsors") setSponsors((await (await api("/v1/sponsor-applications")).json()).data);
      else setSubs((await (await api(`/v1/implementations/submissions?status=${tab}`)).json()).data);
    } catch { /* handled */ }
  }, [api, tab, token]);
  useEffect(() => { load(); }, [load]);

  async function review(id: string, decision: "approve" | "reject", note: string) {
    await api(`/v1/implementations/submissions/${id}/review`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ decision, note: note || null }) });
    load();
  }
  async function reviewSponsor(id: string, status: "approved" | "rejected" | "new") {
    await api(`/v1/sponsor-applications/${id}/review`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ status }) });
    load();
  }
  async function download(id: string, name?: string | null) {
    const r = await api(`/v1/implementations/submissions/${id}/evidence`);
    const url = URL.createObjectURL(await r.blob());
    const a = document.createElement("a");
    a.href = url; a.download = name || "evidence"; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  if (!token) {
    return (
      <form className="max-w-sm space-y-3" onSubmit={(e) => { e.preventDefault(); sessionStorage.setItem(KEY, input.trim()); setError(""); setToken(input.trim()); }}>
        <h1 className="text-3xl font-semibold tracking-tight mb-4">{t.title}</h1>
        <label className="block text-sm space-y-1"><span>{t.token}</span>
          <input type="password" value={input} onChange={(e) => setInput(e.target.value)} className="w-full border border-line bg-white/70 rounded px-3 py-2 text-sm font-mono" autoComplete="off" />
        </label>
        {error && <p className="text-sm text-red-700">{error}</p>}
        <button className="bg-ink text-paper px-5 py-2 rounded text-sm font-medium">{t.enter}</button>
      </form>
    );
  }

  return (
    <div data-no-track>
      <div className="flex items-center gap-4 mb-6">
        <h1 className="text-3xl font-semibold tracking-tight">{t.title}</h1>
        <button onClick={load} className="ml-auto text-sm link">{t.refresh}</button>
        <button onClick={() => { sessionStorage.removeItem(KEY); setToken(null); }} className="text-sm link">{t.logout}</button>
      </div>
      <div className="flex gap-1 border-b border-line mb-6 text-sm">
        {(["metrics", "new", "approved", "rejected", "sponsors"] as const).map((k) => (
          <button key={k} onClick={() => setTab(k)} className={`px-4 py-2 -mb-px border-b-2 ${tab === k ? "border-ink font-medium" : "border-transparent text-ink-2"}`}>
            {k === "metrics" ? t.metrics : k === "new" ? t.pending : k === "approved" ? t.approved : k === "rejected" ? t.rejected : t.sponsors}
          </button>
        ))}
      </div>

      {tab === "metrics" && <MetricsDashboard lang={lang} api={api} />}

      {(tab === "new" || tab === "approved" || tab === "rejected") && (subs === null ? <p className="text-sm text-ink-2">…</p> : subs.length === 0 ? <p className="text-sm text-ink-2">{t.empty}</p> : (
        <div className="space-y-4">
          {subs.map((s) => <SubCard key={s.id} s={s} t={t} accent={std[s.standard]?.accent} acronym={std[s.standard]?.acronym ?? s.standard} onReview={review} onDownload={download} />)}
        </div>
      ))}

      {tab === "sponsors" && (sponsors === null ? <p className="text-sm text-ink-2">…</p> : sponsors.length === 0 ? <p className="text-sm text-ink-2">{t.empty}</p> : (
        <div className="space-y-4">
          {sponsors.map((s) => (
            <div key={s.id} className="border border-line rounded-lg p-5 bg-white/40 text-sm space-y-1">
              <div className="flex flex-wrap gap-3 items-baseline">
                <span className="font-semibold text-base">{s.organization}</span>
                {s.website && <a className="link" href={s.website} target="_blank" rel="noopener noreferrer">{s.website}</a>}
                <span className="ml-auto font-mono text-xs text-ink-2">{new Date(s.created_at).toLocaleString(lang)}</span>
              </div>
              <div className="text-ink-2">{[s.org_type, s.sponsorship_type, s.country, s.language].filter(Boolean).join(" · ")}</div>
              {s.message && <p className="whitespace-pre-wrap">{s.message}</p>}
              <div><span className="kicker">{t.contact}:</span> {s.contact_name} · <a className="link" href={`mailto:${s.email}`}>{s.email}</a></div>
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <span className={`font-mono text-xs uppercase tracking-wider rounded px-2 py-0.5 border ${s.status === "approved" ? "border-ink text-ink" : "border-line text-ink-2"}`}>{s.status === "approved" ? t.approved : s.status === "rejected" ? t.rejected : t.pending}</span>
                {s.status !== "approved" && <button onClick={() => reviewSponsor(s.id, "approved")} className="border border-ink px-3 py-1 rounded text-xs font-medium">{t.restore}</button>}
                {s.status !== "rejected" && <button onClick={() => reviewSponsor(s.id, "rejected")} className="border border-line px-3 py-1 rounded text-xs">{t.reject}</button>}
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function SubCard({ s, t, accent, acronym, onReview, onDownload }: {
  s: Sub; t: (typeof T)["en"]; accent?: string; acronym: string;
  onReview: (id: string, d: "approve" | "reject", note: string) => void; onDownload: (id: string, name?: string | null) => void;
}) {
  const [note, setNote] = useState(s.review_note ?? "");
  const osm = `https://www.openstreetmap.org/?mlat=${s.lat}&mlon=${s.lon}#map=14/${s.lat}/${s.lon}`;
  return (
    <div className="border border-line rounded-lg p-5 bg-white/40 grid md:grid-cols-[1fr_280px] gap-6 text-sm">
      <div className="space-y-2">
        <div className="flex flex-wrap items-baseline gap-3">
          <span className="font-mono font-semibold" style={{ color: accent }}>{acronym}</span>
          <span className="font-semibold text-base">{s.organization}</span>
          {s.role && <span className="text-ink-2">{s.role}</span>}
          <span className="ml-auto font-mono text-xs text-ink-2">{new Date(s.created_at).toLocaleString()}</span>
        </div>
        <div>{s.place}{s.country ? `, ${s.country}` : ""} · <a className="link font-mono text-xs" href={osm} target="_blank" rel="noopener noreferrer">{s.lat}, {s.lon} ↗</a></div>
        {s.versions && <div className="text-ink-2">v{s.versions}</div>}
        {s.url && <div><a className="link break-all" href={s.url} target="_blank" rel="noopener noreferrer">{s.url}</a></div>}
        {s.description && <p className="whitespace-pre-wrap text-ink-2">{s.description}</p>}
        <div className="pt-2">
          <div className="kicker mb-1">{t.evidence}</div>
          <ul className="space-y-1">
            {s.evidence_urls.map((u) => <li key={u}><a className="link break-all" href={u} target="_blank" rel="noopener noreferrer">{u}</a></li>)}
          </ul>
          {s.has_file && <button onClick={() => onDownload(s.id, s.evidence_filename)} className="mt-2 text-sm link">⬇ {t.file} ({s.evidence_filename})</button>}
        </div>
        <div className="pt-2 text-ink-2"><span className="kicker">{t.contact}:</span> {s.contact_name} · <a className="link" href={`mailto:${s.email}`}>{s.email}</a></div>
      </div>
      <div className="space-y-2">
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder={t.note} className="w-full border border-line bg-white/70 rounded px-3 py-2 text-sm" />
        {s.status === "new" && (
          <div className="flex gap-2">
            <button onClick={() => onReview(s.id, "approve", note)} className="flex-1 bg-ink text-paper px-3 py-2 rounded text-sm font-medium">{t.approve}</button>
            <button onClick={() => onReview(s.id, "reject", note)} className="flex-1 border border-ink px-3 py-2 rounded text-sm">{t.reject}</button>
          </div>
        )}
        {s.status === "approved" && <button onClick={() => onReview(s.id, "reject", note)} className="w-full border border-ink px-3 py-2 rounded text-sm">{t.unpublish}</button>}
        {s.status === "rejected" && <button onClick={() => onReview(s.id, "approve", note)} className="w-full border border-ink px-3 py-2 rounded text-sm">{t.restore}</button>}
        {s.reviewed_at && <p className="text-xs text-ink-2">{t.reviewed}: {new Date(s.reviewed_at).toLocaleString()}{s.review_note ? ` — ${s.review_note}` : ""}</p>}
      </div>
    </div>
  );
}
