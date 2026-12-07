import type { Metadata } from "next";
import { t } from "./i18n";
import { LANGS, ROOT_DOMAIN, SITES, type Lang, type Site, siteUrl } from "./sites";
import { listDocs } from "./specs";
import { byId } from "./standards";

/** Versions validated by api.dataschema.co (mirror of api/app/registry.py; keep in sync). */
export const VERSIONS: Record<string, string[]> = {
  rds: ["0.1"],
  mds: ["2.x-main", "2.0", "1.2.0", "1.1.0", "1.0.0"],
  cds: ["1.1", "1.0"],
  gbfs: ["3.2-RC", "3.1", "3.0", "2.3", "2.2", "2.1", "2.0", "1.1", "1.0"],
  gtfs: ["Schedule"],
  wzdx: ["4.2", "4.1", "4.0", "3.1", "3.0", "2.0"],
  open311: ["GeoReport v2"],
};

export const API_PUBLIC = "https://api.dataschema.co";
export const ORG = { name: "Jerónimo", url: "https://github.com/jeronimotech" };

const proto = ROOT_DOMAIN.includes("localhost") ? "http" : "https";
export function origin(site: Site): string {
  return `${proto}://${site === "www" ? ROOT_DOMAIN : `${site}.${ROOT_DOMAIN}`}`;
}
/** Canonical URL of a page ("" = the site's landing). */
export function pageUrl(site: Site, lang: Lang, page: string): string {
  return siteUrl(site, lang, page ? `/${page}` : "");
}
export function ogImageUrl(site: Site, lang: Lang, page: string): string {
  return `${origin(site)}/og/${lang}/${page || "index"}`;
}

/** Every indexable page of a site (without language). */
export function sitePages(site: Site): string[] {
  if (site === "www") return ["", "map", "map/report"];
  if (site === "rds") return ["", "sponsor", ...listDocs("en").map((d) => `spec/${d.slug}`)];
  return [""];
}

export type PageInfo = {
  title: string; // <title>
  ogTitle: string; // large headline on the OG image
  description: string;
  kicker: string; // small label on the OG image
  accent: string;
  acronym?: string;
  footer: string; // bottom line of the OG image
  type: "website" | "article";
};

function clip(s: string, n = 158): string {
  const flat = s.replace(/\s+/g, " ").trim();
  if (flat.length <= n) return flat;
  return flat.slice(0, flat.lastIndexOf(" ", n - 1)).replace(/[,;:.—-]+$/, "") + "…";
}

/** First prose paragraph of a markdown document, without markup. */
export function mdLead(body: string): string {
  const para = body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .find((p) => p && !/^(#|```|\||>|-|\*|\d+\.|<)/.test(p));
  return (para ?? "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[`*_]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function pageInfo(site: Site, lang: Lang, page: string): PageInfo {
  const d = t(lang);
  const es = lang === "es";
  const std = byId(site);
  const base = { accent: std?.accent ?? "#14171a", acronym: std?.acronym, type: "website" as const };

  if (site === "www") {
    if (page === "map")
      return { ...base, title: es ? "Mapa de implementaciones de estándares de datos abiertos · dataschema.co" : "Map of open data standard implementations · dataschema.co",
        ogTitle: es ? "¿Dónde se usan estos estándares?" : "Where are these standards used?",
        description: es ? "Más de 4.000 ciudades, entidades y operadores que publican GTFS, GBFS, MDS, WZDx y RDS, con fuentes oficiales y reportes verificados de la comunidad."
          : "4,000+ cities, agencies and operators publishing GTFS, GBFS, MDS, WZDx and RDS — from official registries plus community reports verified with evidence.",
        kicker: es ? "Mapa de implementaciones" : "Implementations map", footer: "GTFS · GBFS · MDS · CDS · WZDx · RDS" };
    if (page === "map/report")
      return { ...base, title: es ? "Reportar una implementación · dataschema.co" : "Report an implementation · dataschema.co",
        ogTitle: es ? "¿Tu ciudad usa un estándar abierto? Cuéntanos." : "Does your city use an open standard? Tell us.",
        description: es ? "Reporta con evidencia dónde se implementa GTFS, GBFS, MDS, CDS, WZDx o RDS. Revisamos cada reporte antes de publicarlo en el mapa."
          : "Report, with evidence, where GTFS, GBFS, MDS, CDS, WZDx or RDS is implemented. Every report is reviewed before it appears on the map.",
        kicker: es ? "Mapa · Reportar" : "Map · Report", footer: es ? "Revisado antes de publicarse" : "Reviewed before publication" };
    return { ...base, title: `dataschema.co — ${d.tagline}`, ogTitle: d.heroTitle, description: clip(d.heroBody),
      kicker: d.tagline, footer: "RDS · MDS · CDS · GTFS · GBFS · WZDx" };
  }

  if (site === "validator")
    return { ...base, title: es ? "Validador multiversión de MDS, CDS, GBFS, GTFS, WZDx, Open311 y RDS · dataschema.co" : "Multi-version validator for MDS, CDS, GBFS, GTFS, WZDx, Open311 and RDS · dataschema.co",
      ogTitle: es ? "Valida contra cualquier versión publicada, no solo la última." : "Validate against any published version, not just the latest.",
      description: clip(d.validatorLead), kicker: es ? "Validador" : "Validator", footer: es ? "Web y API · gratis y abierto" : "Web & API · free and open" };

  const s = std!;
  if (site === "rds" && page === "sponsor")
    return { ...base, title: es ? "Patrocina RDS · dataschema.co" : "Sponsor RDS · dataschema.co", ogTitle: d.becomeSponsor,
      description: es ? "Apoya el desarrollo de RDS, el estándar abierto para reportes ciudadanos mantenido por Jerónimo." : "Support RDS, the open standard for citizen reports maintained by Jerónimo.",
      kicker: "RDS · Sponsors", footer: es ? "Mantenido por Jerónimo" : "Maintained by Jerónimo" };
  if (site === "rds" && page.startsWith("spec/")) {
    const doc = listDocs(lang).find((x) => `spec/${x.slug}` === page);
    const title = doc?.title ?? "RDS";
    return { ...base, type: "article", title: `${title} — RDS 0.1 · dataschema.co`, ogTitle: title,
      description: clip(doc ? mdLead(doc.body) || s.summary[lang] : s.summary[lang]),
      kicker: `RDS 0.1 · ${es ? "Especificación" : "Specification"} · ${String((doc?.order ?? 0) + 1).padStart(2, "0")}`,
      footer: es ? "Borrador · CC BY 4.0 · Mantenido por Jerónimo" : "Draft · CC BY 4.0 · Maintained by Jerónimo" };
  }
  if (site === "rds")
    return { ...base, title: es ? "RDS — Report Data Specification: el estándar abierto de reportes ciudadanos" : "RDS — Report Data Specification: the open standard for citizen reports",
      ogTitle: es ? "El estándar abierto para los reportes ciudadanos." : "The open standard for citizen reports.",
      description: clip(s.summary[lang]), kicker: "RDS · Report Data Specification",
      footer: es ? "Mantenido por Jerónimo · Implementado por Multando y Salvajes en la Vía" : "Maintained by Jerónimo · Implemented by Multando and Salvajes en la Vía" };
  return { ...base, title: es ? `${s.acronym} — ${s.name}: versiones, validador y adopción · dataschema.co` : `${s.acronym} — ${s.name}: versions, validator and adoption · dataschema.co`,
    ogTitle: s.name, description: clip(s.summary[lang]), kicker: `${s.acronym} · ${s.domain[lang]}`,
    footer: `${es ? "Responsable" : "Steward"}: ${s.steward} · ${s.license}` };
}

export function pageMetadata(site: Site, lang: Lang, page: string, opts: { index?: boolean } = {}): Metadata {
  const info = pageInfo(site, lang, page);
  const url = pageUrl(site, lang, page);
  const img = ogImageUrl(site, lang, page);
  const languages = Object.fromEntries(LANGS.map((l) => [l, pageUrl(site, l, page)]));
  const index = opts.index ?? true;
  return {
    metadataBase: new URL(origin(site)),
    title: { absolute: info.title },
    description: info.description,
    applicationName: "dataschema.co",
    authors: [{ name: ORG.name, url: ORG.url }],
    creator: ORG.name,
    publisher: ORG.name,
    alternates: {
      canonical: url,
      languages: { ...languages, "x-default": pageUrl(site, "en", page) },
      types: { "text/plain": `${origin(site)}/llms.txt` },
    },
    openGraph: {
      type: info.type,
      url,
      siteName: "dataschema.co",
      title: info.title,
      description: info.description,
      locale: lang === "es" ? "es_CO" : "en_US",
      alternateLocale: lang === "es" ? ["en_US"] : ["es_CO"],
      images: [{ url: img, width: 1200, height: 630, alt: info.ogTitle, type: "image/png" }],
      ...(info.type === "article" ? { authors: [ORG.url], section: "RDS 0.1" } : {}),
    },
    twitter: { card: "summary_large_image", title: info.title, description: info.description, images: [{ url: img, alt: info.ogTitle }] },
    robots: index
      ? { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } }
      : { index: false, follow: false },
  };
}

/** All (site, page) pairs, for sitemaps and OG images. */
export function allPages(): { site: Site; page: string }[] {
  return SITES.flatMap((site) => sitePages(site).map((page) => ({ site, page })));
}
