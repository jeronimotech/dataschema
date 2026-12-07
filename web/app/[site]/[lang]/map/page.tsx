import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/seo";
import { pageGraph, pageMetadata } from "@/lib/seo-exports";
import { MapExplorer } from "@/components/map/explorer";
import { MAP_STANDARDS } from "@/lib/map-standards";
import { isLang } from "@/lib/sites";

export const dynamicParams = false;
export function generateStaticParams() {
  return [{ site: "www", lang: "en" }, { site: "www", lang: "es" }];
}
export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const p = await params;
  return isLang(p.lang) ? pageMetadata("www", p.lang, "map") : {};
}

const SOURCES = [
  { std: "GTFS · GBFS", name: "Mobility Database (MobilityData)", url: "https://mobilitydatabase.org", license: "Apache-2.0" },
  { std: "WZDx", name: "U.S. DOT WZDx Feed Registry", url: "https://data.transportation.gov/d/69qe-yiui", license: "Public domain" },
  { std: "MDS", name: "OMF agencies.csv", url: "https://github.com/openmobilityfoundation/mobility-data-specification/blob/main/agencies.csv", license: "CC BY 4.0" },
  { std: "RDS", name: "RDS maintainers", url: "https://rds.dataschema.co", license: "CC BY 4.0" },
];

export default async function MapPage({ params }: { params: Promise<{ site: string; lang: string }> }) {
  const { site, lang } = await params;
  if (site !== "www" || !isLang(lang)) notFound();
  const es = lang === "es";
  return (
    <div className="mx-auto max-w-7xl px-5 py-12">
      <JsonLd data={pageGraph("www", lang, "map")} />
      <div className="flex flex-col md:flex-row md:items-end gap-6 mb-8">
        <div className="flex-1">
          <div className="kicker mb-3">{es ? "Mapa" : "Map"}</div>
          <h1 className="text-4xl md:text-5xl font-semibold tracking-tight mb-3">{es ? "¿Dónde se usan estos estándares?" : "Where are these standards used?"}</h1>
          <p className="text-ink-2 max-w-2xl">
            {es
              ? "Ciudades, entidades y operadores que publican o consumen cada estándar. Combinamos registros oficiales con reportes de la comunidad verificados con evidencia."
              : "Cities, agencies and operators that publish or consume each standard. We combine official registries with community reports verified against evidence."}
          </p>
        </div>
        <a href={`/${lang}/map/report`} className="self-start md:self-end bg-ink text-paper px-5 py-2.5 rounded text-sm font-medium whitespace-nowrap">
          {es ? "+ Reportar una implementación" : "+ Report an implementation"}
        </a>
      </div>
      <MapExplorer lang={lang} standards={MAP_STANDARDS} />
      <div className="mt-8 grid md:grid-cols-[1fr_auto] gap-6 text-xs text-ink-2">
        <div>
          <div className="kicker mb-2">{es ? "Fuentes" : "Sources"}</div>
          <ul className="space-y-1">
            {SOURCES.map((s) => (
              <li key={s.std}><span className="font-mono">{s.std}</span> — <a className="link" href={s.url}>{s.name}</a> · {s.license}</li>
            ))}
            <li><span className="font-mono">{es ? "Comunidad" : "Community"}</span> — {es ? "reportes con evidencia, revisados por Jerónimo antes de publicarse" : "reports with evidence, reviewed by Jerónimo before publication"}</li>
          </ul>
        </div>
        <p className="max-w-sm md:text-right">
          {es
            ? "GTFS y GBFS se ubican en el centro del área de cobertura de cada feed. Mapa base © OpenStreetMap contributors. ¿Falta un lugar o hay un error? Repórtalo."
            : "GTFS and GBFS are placed at the centre of each feed's coverage area. Basemap © OpenStreetMap contributors. Missing a place or found an error? Report it."}
        </p>
      </div>
    </div>
  );
}
