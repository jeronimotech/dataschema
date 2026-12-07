"use client";
import { track } from "@/lib/track";
import { useState } from "react";
import { API_URL } from "@/lib/sites";

const L = {
  en: {
    organization: "Organisation", website: "Website", contact_name: "Your name", email: "Email", country: "Country",
    org_type: "Type of organisation", sponsorship_type: "How would you like to support RDS?", message: "Tell us more",
    consent: "I agree to be contacted by Jerónimo about this application.", send: "Send application", sending: "Sending…",
    ok: "Thank you! We received your application and will get back to you by email.", err: "Something went wrong. Please try again.",
    orgTypes: { government: "Government / city", company: "Company", ngo: "NGO / civic tech", academia: "Academia", foundation: "Foundation", individual: "Individual", other: "Other" },
    spTypes: { financial: "Financial", engineering: "Engineering", implementation: "Implementation", data: "Data", communications: "Outreach", other: "Other" },
  },
  es: {
    organization: "Organización", website: "Sitio web", contact_name: "Tu nombre", email: "Correo", country: "País",
    org_type: "Tipo de organización", sponsorship_type: "¿Cómo quieres apoyar RDS?", message: "Cuéntanos más",
    consent: "Acepto que Jerónimo me contacte sobre esta solicitud.", send: "Enviar solicitud", sending: "Enviando…",
    ok: "¡Gracias! Recibimos tu solicitud y te responderemos por correo.", err: "Algo salió mal. Inténtalo de nuevo.",
    orgTypes: { government: "Gobierno / ciudad", company: "Empresa", ngo: "ONG / tecnología cívica", academia: "Academia", foundation: "Fundación", individual: "Persona", other: "Otro" },
    spTypes: { financial: "Financiero", engineering: "Ingeniería", implementation: "Implementación", data: "Datos", communications: "Difusión", other: "Otro" },
  },
};

const input = "w-full border border-line bg-white/70 rounded px-3 py-2 text-sm focus:outline-none focus:border-ink";

export function SponsorForm({ lang }: { lang: "en" | "es" }) {
  const l = L[lang];
  const [state, setState] = useState<"idle" | "sending" | "ok" | "error">("idle");
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body: Record<string, unknown> = { standard: "rds", language: lang, consent: f.get("consent") === "on" };
    for (const k of ["organization", "website", "contact_name", "email", "country", "org_type", "sponsorship_type", "message", "website_url_confirm"]) {
      const v = String(f.get(k) ?? "").trim();
      if (v) body[k] = k === "website" && !/^https?:\/\//.test(v) ? `https://${v}` : v;
    }
    setState("sending");
    try {
      const r = await fetch(`${API_URL}/v1/sponsor-applications`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        setError(Array.isArray(j.detail) ? j.detail.map((x: { loc: string[]; msg: string }) => `${x.loc.at(-1)}: ${x.msg}`).join(" · ") : j.detail || "");
        setState("error");
        return;
      }
      track("sponsor_application");
      setState("ok");
    } catch {
      setState("error");
    }
  }

  if (state === "ok") return <div className="border border-ink rounded-lg p-8 text-lg self-start">{l.ok}</div>;

  return (
    <form onSubmit={onSubmit} className="border border-line rounded-lg p-6 md:p-8 space-y-4 bg-white/40 self-start">
      <div className="grid sm:grid-cols-2 gap-4">
        <label className="block text-sm space-y-1"><span>{l.organization} *</span><input name="organization" required minLength={2} className={input} /></label>
        <label className="block text-sm space-y-1"><span>{l.website}</span><input name="website" className={input} placeholder="https://" /></label>
        <label className="block text-sm space-y-1"><span>{l.contact_name} *</span><input name="contact_name" required minLength={2} className={input} /></label>
        <label className="block text-sm space-y-1"><span>{l.email} *</span><input name="email" type="email" required className={input} /></label>
        <label className="block text-sm space-y-1"><span>{l.country}</span><input name="country" className={input} /></label>
        <label className="block text-sm space-y-1"><span>{l.org_type}</span>
          <select name="org_type" className={input} defaultValue="">
            <option value="" />
            {Object.entries(l.orgTypes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
      </div>
      <label className="block text-sm space-y-1"><span>{l.sponsorship_type}</span>
        <select name="sponsorship_type" className={input} defaultValue="">
          <option value="" />
          {Object.entries(l.spTypes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <label className="block text-sm space-y-1"><span>{l.message}</span><textarea name="message" rows={5} maxLength={4000} className={input} /></label>
      <input name="website_url_confirm" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <label className="flex gap-2 text-sm items-start"><input type="checkbox" name="consent" required className="mt-1" /><span>{l.consent}</span></label>
      {state === "error" && <p className="text-sm text-red-700">{l.err} {error}</p>}
      <button disabled={state === "sending"} className="text-white px-5 py-2.5 rounded text-sm font-medium disabled:opacity-60" style={{ background: "var(--accent)" }}>
        {state === "sending" ? l.sending : l.send}
      </button>
    </form>
  );
}
