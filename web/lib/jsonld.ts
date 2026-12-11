import { API_PUBLIC, ORG, VERSIONS, origin, pageInfo, pageUrl } from "./seo";
import type { Lang, Site } from "./sites";
import { byId } from "./standards";

const ORG_ID = "https://dataschema.co/#org";
const SITE_ID = "https://dataschema.co/#website";

export function baseGraph(lang: Lang) {
  return [
    { "@type": "Organization", "@id": ORG_ID, name: ORG.name, url: ORG.url, sameAs: [ORG.url],
      description: lang === "es" ? "Grupo de tecnología cívica de código abierto de Colombia." : "Open-source govtech group from Colombia." },
    { "@type": "WebSite", "@id": SITE_ID, name: "dataschema.co", url: "https://dataschema.co", inLanguage: ["en", "es"], publisher: { "@id": ORG_ID } },
  ];
}

function crumbs(items: { name: string; url: string }[]) {
  return { "@type": "BreadcrumbList", itemListElement: items.map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x.name, item: x.url })) };
}

/** JSON-LD for a page (in addition to the base graph and any FAQ on the page). */
export function pageGraph(site: Site, lang: Lang, page: string): object {
  const info = pageInfo(site, lang, page);
  const url = pageUrl(site, lang, page);
  const home = { name: "dataschema.co", url: pageUrl("www", lang, "") };
  const webPage = { "@type": info.type === "article" ? "TechArticle" : "WebPage", "@id": `${url}#page`, url, name: info.title, description: info.description,
    inLanguage: lang, isPartOf: { "@id": SITE_ID }, primaryImageOfPage: `${origin(site)}/og/${lang}/${page || "index"}`, publisher: { "@id": ORG_ID } };
  const graph: object[] = [...baseGraph(lang), webPage];

  if (site === "validator") {
    graph.push({ "@type": "WebApplication", name: "dataschema.co validator", url, applicationCategory: "DeveloperApplication", operatingSystem: "Web",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, description: info.description, provider: { "@id": ORG_ID },
      featureList: Object.entries(VERSIONS).map(([k, v]) => `${k.toUpperCase()} ${v.join(", ")}`) });
    graph.push(crumbs([home, { name: info.kicker, url }]));
  } else if (site === "www" && page === "map") {
    graph.push({ "@type": "Dataset", name: lang === "es" ? "Implementaciones de estándares de datos abiertos de movilidad y ciudad" : "Implementations of open city and mobility data standards",
      description: info.description, url, creator: { "@id": ORG_ID }, spatialCoverage: "Worldwide", isAccessibleForFree: true,
      keywords: ["GTFS", "GBFS", "MDS", "CDS", "WZDx", "RDS", "open data", "mobility"],
      isBasedOn: ["https://mobilitydatabase.org", "https://data.transportation.gov/d/69qe-yiui", "https://github.com/openmobilityfoundation/mobility-data-specification"],
      distribution: [{ "@type": "DataDownload", encodingFormat: "application/geo+json", contentUrl: `${API_PUBLIC}/v1/implementations` }] });
    graph.push(crumbs([home, { name: info.kicker, url }]));
  } else if (site === "rds") {
    const spec = { "@type": "CreativeWork", "@id": "https://rds.dataschema.co/#spec", name: "RDS — Report Data Specification", alternateName: "RDS",
      version: "0.3", creativeWorkStatus: "Published", url: pageUrl("rds", lang, ""), description: byId("rds")!.summary[lang],
      license: "https://creativecommons.org/licenses/by/4.0/", author: { "@id": ORG_ID }, maintainer: { "@id": ORG_ID }, funder: { "@id": ORG_ID },
      sameAs: ["https://github.com/jeronimotech/rds"], inLanguage: ["en", "es"],
      about: lang === "es" ? ["reportes ciudadanos", "infracciones de tránsito", "datos abiertos"] : ["citizen reports", "traffic violations", "open data"] };
    graph.push(spec);
    if (page === "") graph.push({ "@type": "SoftwareSourceCode", name: "jeronimotech/rds", codeRepository: "https://github.com/jeronimotech/rds",
      license: "https://www.apache.org/licenses/LICENSE-2.0", programmingLanguage: ["JSON Schema", "OpenAPI"], author: { "@id": ORG_ID } });
    if (info.type === "article") Object.assign(webPage, { headline: info.ogTitle, author: { "@id": ORG_ID }, isPartOf: { "@id": "https://rds.dataschema.co/#spec" },
      license: "https://creativecommons.org/licenses/by/4.0/" });
    graph.push(crumbs([home, { name: "RDS", url: pageUrl("rds", lang, "") }, ...(page ? [{ name: info.ogTitle, url }] : [])]));
  } else if (site !== "www") {
    const s = byId(site)!;
    graph.push({ "@type": "CreativeWork", name: s.name, alternateName: s.acronym, description: s.summary[lang], url: s.official[0]?.url,
      author: { "@type": "Organization", name: s.steward, url: s.stewardUrl }, license: s.licenseUrl, version: VERSIONS[site]?.join(", "),
      subjectOf: { "@id": `${url}#page` } });
    graph.push(crumbs([home, { name: s.acronym, url }]));
  } else if (page) {
    graph.push(crumbs([home, { name: info.kicker, url }]));
  }
  return { "@context": "https://schema.org", "@graph": graph };
}
