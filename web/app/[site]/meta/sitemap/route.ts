import { ogImageUrl, pageUrl, sitePages } from "@/lib/seo";
import { LANGS, SITES, isSite } from "@/lib/sites";

export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => SITES.map((site) => ({ site }));

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

export async function GET(_req: Request, ctx: { params: Promise<{ site: string }> }) {
  const { site } = await ctx.params;
  if (!isSite(site)) return new Response("Not found", { status: 404 });
  const lastmod = new Date().toISOString().slice(0, 10);
  const urls = sitePages(site).flatMap((page) =>
    LANGS.map((lang) => `  <url>
    <loc>${esc(pageUrl(site, lang, page))}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${page.startsWith("spec/") ? "monthly" : "weekly"}</changefreq>
    <priority>${page === "" ? "1.0" : page.startsWith("map/") ? "0.5" : "0.8"}</priority>
${LANGS.map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${esc(pageUrl(site, l, page))}"/>`).join("\n")}
    <xhtml:link rel="alternate" hreflang="x-default" href="${esc(pageUrl(site, "en", page))}"/>
    <image:image><image:loc>${esc(ogImageUrl(site, lang, page))}</image:loc></image:image>
  </url>`),
  );
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.join("\n")}
</urlset>
`;
  return new Response(xml, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
