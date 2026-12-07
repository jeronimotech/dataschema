import { LangSwitch } from "./lang-switch";
import { byId } from "@/lib/standards";
import { t } from "@/lib/i18n";
import { API_URL, siteUrl, type Lang, type Site } from "@/lib/sites";

export function Wordmark({ lang }: { lang: Lang }) {
  return (
    <a href={siteUrl("www", lang)} className="font-mono text-[15px] tracking-tight">
      <span className="font-medium">data</span>
      <span className="text-ink-2">schema</span>
      <span style={{ color: "var(--accent)" }}>.co</span>
    </a>
  );
}

export function Header({ site, lang }: { site: Site; lang: Lang }) {
  const d = t(lang);
  const std = byId(site);
  const nav: { href: string; label: string }[] =
    site === "rds"
      ? [
          { href: `/${lang}/spec/overview`, label: d.spec },
          { href: `/${lang}/spec/migrate-from-open311`, label: d.migrate },
          { href: siteUrl("validator", lang, "?standard=rds"), label: d.validator },
          { href: siteUrl("www", lang, "/map?standard=rds"), label: lang === "es" ? "Mapa" : "Map" },
          { href: `/${lang}/sponsor`, label: d.becomeSponsor },
        ]
      : [
          { href: siteUrl("www", lang, "#standards"), label: d.directory },
          { href: siteUrl("www", lang, "/map"), label: lang === "es" ? "Mapa" : "Map" },
          { href: siteUrl("validator", lang), label: d.validator },
          { href: `${API_URL}/docs`, label: "API" },
        ];
  return (
    <header className="border-b border-line">
      <div className="mx-auto max-w-6xl px-5 h-14 flex items-center gap-4">
        <Wordmark lang={lang} />
        {std && (
          <>
            <span className="text-line">/</span>
            <a href={`/${lang}`} className="font-mono text-[15px] font-medium" style={{ color: "var(--accent)" }}>
              {std.acronym.toLowerCase()}
            </a>
          </>
        )}
        {site === "validator" && (
          <>
            <span className="text-line">/</span>
            <a href={`/${lang}`} className="font-mono text-[15px] font-medium">validator</a>
          </>
        )}
        <nav className="ml-auto hidden md:flex items-center gap-5 text-sm">
          {nav.map((n) => (
            <a key={n.href} href={n.href} className="hover:underline underline-offset-4">{n.label}</a>
          ))}
        </nav>
        <LangSwitch lang={lang} />
      </div>
    </header>
  );
}

export function Footer({ site, lang }: { site: Site; lang: Lang }) {
  const d = t(lang);
  return (
    <footer className="border-t border-line mt-24">
      <div className="mx-auto max-w-6xl px-5 py-10 grid gap-8 md:grid-cols-3 text-sm">
        <div className="space-y-2">
          <Wordmark lang={lang} />
          <p className="text-ink-2">{d.tagline}.</p>
        </div>
        <div className="space-y-1">
          <div className="kicker mb-2">{d.builtBy}</div>
          <p>Jerónimo</p>
          <p className="text-ink-2">
            <a className="link" href="https://github.com/jeronimotech/dataschema">github.com/jeronimotech/dataschema</a>
          </p>
          <p className="text-ink-2">
            <a className="link" href="https://github.com/jeronimotech/rds">github.com/jeronimotech/rds</a>
          </p>
        </div>
        <div className="space-y-1 text-ink-2">
          <div className="kicker mb-2">{d.license}</div>
          <p>Site & tools: Apache-2.0. RDS spec: CC BY 4.0.</p>
          <p>{lang === "es" ? "Cada estándar externo conserva la licencia de su responsable." : "Each external standard keeps its steward's license."}</p>
          {site !== "www" && <p><a className="link" href={siteUrl("www", lang)}>dataschema.co</a></p>}
        </div>
      </div>
    </footer>
  );
}
