import fs from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { allPages, pageInfo } from "@/lib/seo";
import { LANGS, ROOT_DOMAIN, isLang, isSite } from "@/lib/sites";
import { STANDARDS } from "@/lib/standards";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return allPages().flatMap(({ site, page }) =>
    LANGS.map((lang) => ({ site, lang, page: page ? page.split("/") : ["index"] })),
  );
}

const FONT_DIR = path.join(process.cwd(), "assets", "fonts");
const fonts = Promise.all([
  fs.readFile(path.join(FONT_DIR, "plex-sans-400.woff")),
  fs.readFile(path.join(FONT_DIR, "plex-sans-600.woff")),
  fs.readFile(path.join(FONT_DIR, "plex-mono-500.woff")),
]);

const PAPER = "#f6f4ef", PAPER2 = "#eeebe3", INK = "#14171a", INK2 = "#4a4f55", LINE = "#d9d5cc";
const DOTS = STANDARDS.filter((s) => !s.legacy).map((s) => s.accent);

/** Deterministic pseudo-random scatter for the map card. */
function scatter(n: number) {
  let x = 7;
  const r = () => ((x = (x * 9301 + 49297) % 233280) / 233280);
  return Array.from({ length: n }, (_, i) => ({ left: 30 + r() * 280, top: 30 + r() * 360, size: 12 + r() * 16, color: DOTS[i % DOTS.length] }));
}

export async function GET(_req: Request, ctx: { params: Promise<{ site: string; lang: string; page: string[] }> }) {
  const { site, lang, page: parts } = await ctx.params;
  if (!isSite(site) || !isLang(lang)) return new Response("Not found", { status: 404 });
  const page = parts.join("/") === "index" ? "" : parts.join("/");
  const info = pageInfo(site, lang, page);
  const [sans400, sans600, mono500] = await fonts;
  const host = site === "www" ? ROOT_DOMAIN.replace(/:\d+$/, "").replace("localhost", "dataschema.co") : `${site}.dataschema.co`;
  const len = info.ogTitle.length;
  const isMap = site === "www" && page.startsWith("map");
  const isHome = site === "www" && !page;
  const narrow = isMap || isHome;
  const desc = narrow && info.description.length > 104 ? info.description.slice(0, info.description.lastIndexOf(" ", 103)).replace(/[,;:—-]+$/, "") + "…" : info.description;
  const titleSize = narrow ? (len > 40 ? 54 : 64) : len > 70 ? 54 : len > 48 ? 62 : 72;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: PAPER, fontFamily: "Plex Sans", color: INK, position: "relative" }}>
        <div style={{ width: 16, height: "100%", background: info.accent, display: "flex" }} />

        {/* right-hand motif */}
        {info.acronym && (
          <div style={{ position: "absolute", right: -24, bottom: -70, fontSize: 330, fontWeight: 600, letterSpacing: -12, color: info.accent, opacity: 0.12, display: "flex" }}>
            {info.acronym}
          </div>
        )}
        {isHome && (
          <div style={{ position: "absolute", right: 72, top: 150, display: "flex", flexWrap: "wrap", width: 210, gap: 18 }}>
            {[...DOTS, ...DOTS, ...DOTS].slice(0, 12).map((c, i) => (
              <div key={i} style={{ width: 52, height: 52, borderRadius: 999, background: c, opacity: i % 5 === 0 ? 1 : 0.85, display: "flex" }} />
            ))}
          </div>
        )}
        {isMap && (
          <div style={{ position: "absolute", right: 56, top: 64, width: 360, height: 440, display: "flex", borderRadius: 24, background: PAPER2, border: `2px solid ${LINE}` }}>
            {scatter(34).map((d, i) => (
              <div key={i} style={{ position: "absolute", left: d.left, top: d.top, width: d.size, height: d.size, borderRadius: 999, background: i % 7 === 3 ? "#fff" : d.color, border: i % 7 === 3 ? `3px solid ${d.color}` : "2px solid #fff", display: "flex" }} />
            ))}
          </div>
        )}

        <div style={{ flex: 1, display: "flex", flexDirection: "column", padding: "56px 72px 52px 64px" }}>
          <div style={{ display: "flex", alignItems: "center", fontFamily: "Plex Mono", fontSize: 26, color: INK2 }}>
            <span style={{ color: INK, fontWeight: 500 }}>{host.split(".")[0] === "dataschema" ? "data" : host.split(".")[0] + ".data"}</span>
            <span>schema.co</span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", marginTop: "auto", maxWidth: narrow ? 680 : 880 }}>
            <div style={{ display: "flex", alignItems: "center", fontFamily: "Plex Mono", fontSize: 22, letterSpacing: 2, textTransform: "uppercase", color: INK2, marginBottom: 22 }}>
              <div style={{ width: 14, height: 14, borderRadius: 999, background: info.accent, marginRight: 14, display: "flex" }} />
              {info.kicker}
            </div>
            <div style={{ display: "flex", fontSize: titleSize, fontWeight: 600, lineHeight: 1.06, letterSpacing: -1.5 }}>{info.ogTitle}</div>
            <div style={{ display: "flex", fontSize: 27, lineHeight: 1.4, color: INK2, marginTop: 22, maxHeight: narrow ? 76 : 114, overflow: "hidden" }}>{desc}</div>
          </div>

          <div style={{ display: "flex", marginTop: 40, paddingTop: 22, borderTop: `2px solid ${LINE}`, fontFamily: "Plex Mono", fontSize: 20, color: INK2, justifyContent: "space-between" }}>
            <span>{info.footer}</span>
            <span>{lang.toUpperCase()}</span>
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: "Plex Sans", data: sans400, weight: 400, style: "normal" },
        { name: "Plex Sans", data: sans600, weight: 600, style: "normal" },
        { name: "Plex Mono", data: mono500, weight: 500, style: "normal" },
      ],
      headers: { "cache-control": "public, max-age=86400, stale-while-revalidate=604800" },
    },
  );
}
