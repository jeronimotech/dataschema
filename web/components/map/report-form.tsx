"use client";
import { track } from "@/lib/track";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { API_URL } from "@/lib/sites";

const LeafletMap = dynamic(() => import("./leaflet-map"), {
  ssr: false,
  loading: () => <div className="w-full h-[320px] rounded-lg border border-line bg-paper-2 animate-pulse" />,
});

const L = {
  en: {
    standard: "Standard", versions: "Version(s)", organization: "Implementing organisation", role: "Role",
    place: "City / place", country: "Country (ISO code, e.g. CO)", url: "Project or feed page",
    where: "Location — click on the map", picked: "Selected", notPicked: "No point selected yet",
    evidence: "Evidence (required)", evidenceHelp: "One link per line: official page, open-data portal, published feed, regulation, contract, press release…",
    file: "…and/or a file (image or PDF, max 5 MB)", description: "Anything else we should know",
    contact_name: "Your name", email: "Your email", consent: "I agree to be contacted about this report. My contact details are not published.",
    send: "Send for review", sending: "Sending…", ok: "Thank you! We will review the evidence and add it to the map once verified.",
    err: "Could not send:", needPoint: "Pick the location on the map.", needEvidence: "Add at least one evidence link or a file.",
    roles: { agency: "City / public agency", operator: "Operator / company", app: "App / civic tech", other: "Other" },
  },
  es: {
    standard: "Estándar", versions: "Versión(es)", organization: "Organización que lo implementa", role: "Rol",
    place: "Ciudad / lugar", country: "País (código ISO, p. ej. CO)", url: "Página del proyecto o del feed",
    where: "Ubicación — haz clic en el mapa", picked: "Seleccionado", notPicked: "Aún no has elegido un punto",
    evidence: "Evidencia (obligatoria)", evidenceHelp: "Un enlace por línea: página oficial, portal de datos abiertos, feed publicado, norma, contrato, comunicado…",
    file: "…y/o un archivo (imagen o PDF, máx. 5 MB)", description: "Algo más que debamos saber",
    contact_name: "Tu nombre", email: "Tu correo", consent: "Acepto que me contacten sobre este reporte. Mis datos de contacto no se publican.",
    send: "Enviar a revisión", sending: "Enviando…", ok: "¡Gracias! Revisaremos la evidencia y lo agregaremos al mapa una vez verificado.",
    err: "No se pudo enviar:", needPoint: "Elige la ubicación en el mapa.", needEvidence: "Agrega al menos un enlace de evidencia o un archivo.",
    roles: { agency: "Ciudad / entidad pública", operator: "Operador / empresa", app: "App / tecnología cívica", other: "Otro" },
  },
};
const field = "w-full border border-line bg-white/70 rounded px-3 py-2 text-sm focus:outline-none focus:border-ink";

export function ReportForm({ lang, standards }: { lang: "en" | "es"; standards: { id: string; acronym: string; name: string; accent: string }[] }) {
  const l = L[lang];
  const [point, setPoint] = useState<[number, number] | null>(null);
  const [state, setState] = useState<"idle" | "sending" | "ok" | "error">("idle");
  const [msg, setMsg] = useState("");
  const [std, setStd] = useState("rds");
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("standard");
    if (q && standards.some((s) => s.id === q)) setStd(q);
  }, [standards]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (!point) { setState("error"); setMsg(l.needPoint); return; }
    const file = fd.get("evidence_file") as File | null;
    if (!String(fd.get("evidence_urls") || "").trim() && !(file && file.size)) { setState("error"); setMsg(l.needEvidence); return; }
    if (file && !file.size) fd.delete("evidence_file");
    fd.set("lat", String(point[0]));
    fd.set("lon", String(point[1]));
    fd.set("consent", fd.get("consent") === "on" ? "true" : "false");
    fd.set("language", lang);
    for (const k of ["versions", "role", "country", "url", "description"]) if (!String(fd.get(k) || "").trim()) fd.delete(k);
    setState("sending");
    try {
      const r = await fetch(`${API_URL}/v1/implementations/submissions`, { method: "POST", body: fd });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        setMsg(Array.isArray(j.detail) ? j.detail.map((x: { loc: string[]; msg: string }) => `${x.loc.at(-1)}: ${x.msg}`).join(" · ") : j.detail || r.statusText);
        setState("error");
        return;
      }
      track("implementation_report", { standard: String(fd.get("standard")) });
      setState("ok");
    } catch (err) {
      setMsg((err as Error).message);
      setState("error");
    }
  }

  if (state === "ok") return <div className="border border-ink rounded-lg p-8 text-lg">{l.ok}</div>;

  return (
    <form onSubmit={onSubmit} className="grid lg:grid-cols-2 gap-8">
      <div className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <label className="block text-sm space-y-1"><span>{l.standard} *</span>
            <select name="standard" required className={field} value={std} onChange={(e) => setStd(e.target.value)}>
              {standards.map((s) => <option key={s.id} value={s.id}>{s.acronym} — {s.name}</option>)}
            </select>
          </label>
          <label className="block text-sm space-y-1"><span>{l.versions}</span><input name="versions" className={field} placeholder="2.0, 1.2.0" /></label>
          <label className="block text-sm space-y-1"><span>{l.organization} *</span><input name="organization" required minLength={2} className={field} /></label>
          <label className="block text-sm space-y-1"><span>{l.role}</span>
            <select name="role" className={field} defaultValue="">
              <option value="" />
              {Object.entries(l.roles).map(([k, v]) => <option key={k} value={v}>{v}</option>)}
            </select>
          </label>
          <label className="block text-sm space-y-1"><span>{l.place} *</span><input name="place" required minLength={2} className={field} /></label>
          <label className="block text-sm space-y-1"><span>{l.country}</span><input name="country" maxLength={2} className={`${field} uppercase`} /></label>
        </div>
        <label className="block text-sm space-y-1"><span>{l.url}</span><input name="url" type="url" className={field} placeholder="https://" /></label>
        <fieldset className="border-l-2 pl-4 space-y-3" style={{ borderColor: "var(--accent)" }}>
          <legend className="text-sm font-semibold mb-1">{l.evidence}</legend>
          <p className="text-xs text-ink-2">{l.evidenceHelp}</p>
          <textarea name="evidence_urls" rows={3} className={`${field} font-mono text-xs`} placeholder="https://…" />
          <label className="block text-sm space-y-1"><span className="text-xs text-ink-2">{l.file}</span>
            <input type="file" name="evidence_file" accept="image/jpeg,image/png,image/webp,application/pdf" className="block text-sm" />
          </label>
        </fieldset>
        <label className="block text-sm space-y-1"><span>{l.description}</span><textarea name="description" rows={3} maxLength={4000} className={field} /></label>
        <div className="grid sm:grid-cols-2 gap-4">
          <label className="block text-sm space-y-1"><span>{l.contact_name} *</span><input name="contact_name" required minLength={2} className={field} /></label>
          <label className="block text-sm space-y-1"><span>{l.email} *</span><input name="email" type="email" required className={field} /></label>
        </div>
        <input name="website_url_confirm" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
        <label className="flex gap-2 text-sm items-start"><input type="checkbox" name="consent" required className="mt-1" /><span>{l.consent}</span></label>
        {state === "error" && <p className="text-sm text-red-700">{l.err} {msg}</p>}
        <button disabled={state === "sending"} className="bg-ink text-paper px-6 py-2.5 rounded text-sm font-medium disabled:opacity-50">{state === "sending" ? l.sending : l.send}</button>
      </div>
      <div className="space-y-2">
        <span className="text-sm">{l.where} *</span>
        <LeafletMap colors={{}} acronyms={{}} lang={lang} onPick={(a, b) => setPoint([a, b])} picked={point} height="420px" />
        <p className="font-mono text-xs text-ink-2">{point ? `${l.picked}: ${point[0]}, ${point[1]}` : l.notPicked}</p>
      </div>
    </form>
  );
}
