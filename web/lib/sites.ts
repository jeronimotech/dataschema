export const LANGS = ["en", "es"] as const;
export type Lang = (typeof LANGS)[number];

/** Standards with their own subdomain (external ones are directory pages with attribution). */
export const STANDARD_SITES = ["rds", "mds", "cds", "gtfs", "gbfs", "wzdx"] as const;
export const SITES = ["www", "validator", ...STANDARD_SITES] as const;
export type Site = (typeof SITES)[number];

export const ROOT_DOMAIN = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "dataschema.co";
export const API_URL = process.env.NEXT_PUBLIC_API_URL || "https://api.dataschema.co";

export function isLang(x: string): x is Lang {
  return (LANGS as readonly string[]).includes(x);
}
export function isSite(x: string): x is Site {
  return (SITES as readonly string[]).includes(x);
}

/** Absolute URL of a site (subdomain) for cross-site links. */
export function siteUrl(site: Site, lang: Lang, path = ""): string {
  const host = site === "www" ? ROOT_DOMAIN : `${site}.${ROOT_DOMAIN}`;
  const proto = ROOT_DOMAIN.includes("localhost") ? "http" : "https";
  return `${proto}://${host}/${lang}${path}`;
}
