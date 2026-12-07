import { NextResponse, type NextRequest } from "next/server";

// Kept self-contained: proxy should not depend on shared modules.
const ROOT = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "dataschema.co";
const SITES = new Set(["www", "validator", "rds", "mds", "cds", "gtfs", "gbfs", "wzdx"]);
const LANGS = new Set(["en", "es"]);
const RDS_FILES = /^\/(schemas|taxonomy|examples|openapi|docs)\//;
const META: Record<string, string> = { "/robots.txt": "robots", "/sitemap.xml": "sitemap", "/llms.txt": "llms", "/llms-full.txt": "llms-full" };

function siteFromHost(host: string): string | null {
  const h = host.split(":")[0].toLowerCase();
  for (const root of [ROOT.split(":")[0], "localhost"]) {
    if (h === root) return "www";
    if (h.endsWith(`.${root}`)) {
      const sub = h.slice(0, -root.length - 1);
      return SITES.has(sub) ? sub : null;
    }
  }
  return "www"; // platform preview domains (e.g. *.up.railway.app)
}

function preferredLang(req: NextRequest): string {
  const al = req.headers.get("accept-language") || "";
  return /^\s*es\b/i.test(al) || (/\bes\b/i.test(al) && !/^\s*en\b/i.test(al)) ? "es" : "en";
}

export function proxy(req: NextRequest) {
  const url = req.nextUrl.clone();
  let site = siteFromHost(req.headers.get("host") || "");
  let path = url.pathname;

  // Preview/testing: /_s/<site>/... selects a site on any host.
  const m = path.match(/^\/_s\/([a-z]+)(\/.*)?$/);
  if (m && SITES.has(m[1])) {
    site = m[1];
    path = m[2] || "/";
  }
  if (!site) {
    url.host = ROOT;
    if (!ROOT.includes(":")) url.port = "";
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  if (META[path]) {
    url.pathname = `/${site}/meta/${META[path]}`;
    return NextResponse.rewrite(url);
  }
  if (path.startsWith("/og/")) {
    url.pathname = `/${site}/meta${path}`;
    return NextResponse.rewrite(url);
  }

  if (site === "rds" && RDS_FILES.test(path)) {
    url.pathname = `/rds/files${path}`;
    return NextResponse.rewrite(url);
  }

  const seg = path.split("/")[1] || "";
  if (!LANGS.has(seg)) {
    const lang = preferredLang(req);
    url.pathname = (m ? `/_s/${site}` : "") + `/${lang}${path === "/" ? "" : path}`;
    return NextResponse.redirect(url);
  }
  url.pathname = `/${site}${path}`;
  const res = NextResponse.rewrite(url);
  return res;
}

export const config = {
  matcher: ["/((?!_next/|favicon.ico|icon.svg|.*\\.(?:png|jpg|svg|webp|ico)$).*)"],
};
