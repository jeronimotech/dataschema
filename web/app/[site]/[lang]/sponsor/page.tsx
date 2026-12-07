import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/seo";
import { pageGraph, pageMetadata } from "@/lib/seo-exports";
import { SponsorForm } from "@/components/sponsor-form";
import { isLang } from "@/lib/sites";
import { t } from "@/lib/i18n";

export function generateStaticParams() {
  return [{ site: "rds", lang: "en" }, { site: "rds", lang: "es" }];
}
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const p = await params;
  return isLang(p.lang) ? pageMetadata("rds", p.lang, "sponsor") : {};
}

export default async function SponsorPage({ params }: { params: Promise<{ site: string; lang: string }> }) {
  const { site, lang } = await params;
  if (site !== "rds" || !isLang(lang)) notFound();
  const d = t(lang);
  const es = lang === "es";
  return (
    <div className="mx-auto max-w-6xl px-5 py-14 grid md:grid-cols-[1fr_1.3fr] gap-14">
      <JsonLd data={pageGraph("rds", lang, "sponsor")} />
      <div>
        <div className="kicker mb-3">RDS · {d.sponsors}</div>
        <h1 className="text-4xl font-semibold tracking-tight mb-4">{d.becomeSponsor}</h1>
        <p className="text-ink-2 leading-relaxed mb-8">{d.sponsorLead}</p>
        <div className="space-y-5 text-sm">
          {(es
            ? [["Financiero", "Apoyo al mantenimiento de la especificación, las herramientas y la comunidad."], ["Ingeniería", "Personas que contribuyen a la spec, los schemas o los validadores."], ["Implementación", "Ciudades, entidades o apps que adoptan RDS y comparten su experiencia."], ["Datos y difusión", "Casos de uso, datos de prueba y difusión del estándar."]]
            : [["Financial", "Support for maintaining the specification, tooling and community."], ["Engineering", "People who contribute to the spec, schemas or validators."], ["Implementation", "Cities, agencies or apps adopting RDS and sharing what they learn."], ["Data & outreach", "Use cases, test data and spreading the standard."]]
          ).map(([h, p]) => (
            <div key={h} className="border-l-2 pl-4" style={{ borderColor: "var(--accent)" }}>
              <div className="font-semibold">{h}</div>
              <p className="text-ink-2">{p}</p>
            </div>
          ))}
          <p className="text-xs text-ink-2 pt-4">
            {es
              ? "El patrocinio no compra decisiones sobre la especificación: los cambios siguen el proceso público de gobernanza. Jerónimo revisa cada solicitud y te contactará por correo."
              : "Sponsorship does not buy decisions about the specification: changes follow the public governance process. Jerónimo reviews every application and will contact you by email."}
          </p>
        </div>
      </div>
      <SponsorForm lang={lang} />
    </div>
  );
}
