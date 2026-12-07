import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/seo";
import { pageGraph, pageMetadata } from "@/lib/seo-exports";
import { ReportForm } from "@/components/map/report-form";
import { MAP_STANDARDS } from "@/lib/map-standards";
import { isLang } from "@/lib/sites";

export const dynamicParams = false;
export function generateStaticParams() {
  return [{ site: "www", lang: "en" }, { site: "www", lang: "es" }];
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const p = await params;
  return isLang(p.lang) ? pageMetadata("www", p.lang, "map/report") : {};
}

export default async function ReportPage({ params }: { params: Promise<{ site: string; lang: string }> }) {
  const { site, lang } = await params;
  if (site !== "www" || !isLang(lang)) notFound();
  const es = lang === "es";
  return (
    <div className="mx-auto max-w-7xl px-5 py-12">
      <JsonLd data={pageGraph("www", lang, "map/report")} />
      <a href={`/${lang}/map`} className="text-sm link">← {es ? "Mapa" : "Map"}</a>
      <h1 className="text-4xl font-semibold tracking-tight mt-4 mb-3">{es ? "Reportar una implementación" : "Report an implementation"}</h1>
      <p className="text-ink-2 max-w-3xl mb-10">
        {es
          ? "¿Conoces una ciudad, entidad u operador que usa alguno de estos estándares y no está en el mapa? Cuéntanos y comparte la evidencia. Revisamos cada reporte antes de publicarlo; solo se publican la organización, el lugar y la evidencia pública, nunca tus datos de contacto."
          : "Know a city, agency or operator using one of these standards that is not on the map? Tell us and share the evidence. We review every report before publishing it; only the organisation, place and public evidence are published, never your contact details."}
      </p>
      <ReportForm lang={lang} standards={MAP_STANDARDS} />
    </div>
  );
}
