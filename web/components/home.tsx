import { STANDARDS } from "@/lib/standards";
import { t } from "@/lib/i18n";
import { API_URL, siteUrl, type Lang, type Site } from "@/lib/sites";

export function HomePage({ lang }: { lang: Lang }) {
  const d = t(lang);
  const rds = STANDARDS.find((s) => s.id === "rds")!;
  const external = STANDARDS.filter((s) => !s.owned && !s.legacy);
  const legacy = STANDARDS.filter((s) => s.legacy);
  return (
    <>
      <section className="mx-auto max-w-6xl px-5 pt-20 pb-16">
        <div className="kicker mb-6">{d.tagline}</div>
        <h1 className="text-5xl md:text-6xl font-semibold tracking-[-0.03em] leading-[1.02] max-w-4xl">{d.heroTitle}</h1>
        <p className="mt-6 text-lg text-ink-2 max-w-2xl leading-relaxed">{d.heroBody}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <a href="#standards" className="bg-ink text-paper px-5 py-2.5 rounded text-sm font-medium">{d.directory}</a>
          <a href={siteUrl("validator", lang)} className="border border-ink px-5 py-2.5 rounded text-sm font-medium">{d.validator}</a>
          <a href={`/${lang}/map`} className="border border-line px-5 py-2.5 rounded text-sm font-medium hover:border-ink">{lang === "es" ? "Mapa de implementaciones" : "Implementations map"}</a>
        </div>
      </section>

      <section id="standards" className="mx-auto max-w-6xl px-5 py-12 rule">
        <div className="flex items-baseline justify-between mb-2">
          <h2 className="text-2xl font-semibold tracking-tight">{d.directory}</h2>
          <span className="kicker">{STANDARDS.length - legacy.length} · *.dataschema.co</span>
        </div>
        <p className="text-ink-2 max-w-2xl mb-10">{d.directoryLead}</p>

        <div className="kicker mb-3">{d.ours}</div>
        <a href={siteUrl("rds", lang)} className="group block border border-ink rounded-lg p-7 md:p-9 mb-12 hover:bg-white/60 transition" style={{ ["--accent" as string]: rds.accent }}>
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <span className="font-mono text-3xl font-medium" style={{ color: rds.accent }}>RDS</span>
            <span className="text-xl font-medium">{rds.name}</span>
            <span className="font-mono text-[11px] uppercase tracking-wider border border-line rounded px-2 py-0.5">v0.3 · {d.released}</span>
          </div>
          <p className="text-lg max-w-3xl leading-relaxed">{rds.summary[lang]}</p>
          <div className="mt-5 font-mono text-sm" style={{ color: rds.accent }}>rds.dataschema.co →</div>
        </a>

        <div className="kicker mb-3">{d.external}</div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-px bg-line border border-line rounded-lg overflow-hidden mb-12">
          {external.map((s) => (
            <a key={s.id} href={siteUrl(s.id as Site, lang)} className="bg-paper p-6 hover:bg-white/70 transition flex flex-col">
              <div className="flex items-baseline gap-2 mb-1">
                <span className="font-mono text-xl font-medium" style={{ color: s.accent }}>{s.acronym}</span>
                <span className="kicker">{s.domain[lang]}</span>
              </div>
              <div className="font-medium mb-2">{s.name}</div>
              <p className="text-sm text-ink-2 leading-relaxed flex-1">{s.summary[lang]}</p>
              <div className="mt-4 text-xs text-ink-2">{s.steward} · {s.license}</div>
            </a>
          ))}
          <a href="https://github.com/jeronimotech/dataschema/issues/new?title=Standard%20proposal%3A%20" className="bg-paper p-6 hover:bg-white/70 transition flex flex-col justify-center border-dashed">
            <div className="font-mono text-xl text-ink-2 mb-2">+</div>
            <div className="font-medium mb-1">{lang === "es" ? "¿Falta un estándar?" : "Missing a standard?"}</div>
            <p className="text-sm text-ink-2">{lang === "es" ? "Propón un estándar abierto para ciudades y lo evaluamos para el directorio y el validador." : "Propose an open city standard and we will consider it for the directory and the validator."}</p>
          </a>
        </div>

        <div className="kicker mb-3">{d.legacy}</div>
        {legacy.map((s) => (
          <div key={s.id} className="border border-dashed border-line rounded-lg p-6 flex flex-col md:flex-row md:items-center gap-4">
            <div className="flex-1">
              <div className="flex items-baseline gap-2 mb-1">
                <span className="font-mono text-lg text-ink-2">{s.acronym}</span>
                <span className="text-sm">{s.name}</span>
              </div>
              <p className="text-sm text-ink-2 max-w-3xl">{s.summary[lang]}</p>
            </div>
            <a href={siteUrl("rds", lang, "/spec/migrate-from-open311")} className="text-sm font-medium link whitespace-nowrap" style={{ ["--accent" as string]: rds.accent }}>
              {d.migrate} →
            </a>
          </div>
        ))}
      </section>

      <section className="mx-auto max-w-6xl px-5 py-12 rule grid md:grid-cols-3 gap-10">
        {(lang === "es"
          ? [
              ["Multiversión", "Cada versión publicada se puede validar. La última no siempre es la que está implementada."],
              ["Fuentes oficiales", "Los schemas se descargan del repositorio de cada estándar, fijados a un commit exacto."],
              ["Abierto", "Código Apache-2.0, especificación RDS CC BY 4.0, repositorios públicos en GitHub."],
            ]
          : [
              ["Multi-version", "Every published version can be validated. The latest is not always the one deployed."],
              ["Official sources", "Schemas are pulled from each standard's repository, pinned to an exact commit."],
              ["Open", "Apache-2.0 code, CC BY 4.0 RDS specification, public repositories on GitHub."],
            ]
        ).map(([h, p]) => (
          <div key={h}>
            <h3 className="font-semibold mb-2">{h}</h3>
            <p className="text-sm text-ink-2 leading-relaxed">{p}</p>
          </div>
        ))}
        <div className="md:col-span-3 text-sm">
          <a className="link" href={`${API_URL}/docs`}>{d.apiDocs}: api.dataschema.co/docs</a>
        </div>
      </section>
    </>
  );
}
