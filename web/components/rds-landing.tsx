import { readCategories } from "@/lib/specs";
import { SPONSORS, KIND_LABEL } from "@/lib/sponsors";
import { t } from "@/lib/i18n";
import { API_URL, siteUrl, type Lang } from "@/lib/sites";

const ACCENT = "#E4572E";

export function RdsLanding({ lang }: { lang: Lang }) {
  const d = t(lang);
  const es = lang === "es";
  const traffic = readCategories().filter((c) => c.code.split(".").length === 3 && c.code.startsWith("traffic.") && c.status === "stable");
  const gaps: [string, string][] = es
    ? [
        ["Cada ciudad inventa sus códigos de servicio", "Taxonomía compartida y versionada, con códigos locales y referencias legales"],
        ["Estado solo “abierto / cerrado”", "Ciclo de vida con eventos, motivos y resultados (p. ej. comparendo impuesto)"],
        ["Una URL de foto, sin integridad", "Evidencia con hash SHA-256, hora y lugar de captura, y redacción"],
        ["Datos personales y placas en feeds públicos", "Clases de privacidad y un schema de feed público que las excluye"],
        ["Solo consulta periódica", "Webhooks firmados: el ciudadano se entera de qué pasó"],
        ["Punto y dirección", "GeoJSON, precisión y enlaces a activos (zonas CDS, paradas GTFS)"],
      ]
    : [
        ["Every city invents its own service codes", "A shared, versioned taxonomy with local codes and legal references"],
        ["Status is only “open / closed”", "An event-sourced lifecycle with reasons and outcomes (e.g. citation issued)"],
        ["One photo URL, no integrity", "Evidence with SHA-256, capture time and place, and redaction"],
        ["Personal data and plates in public feeds", "Privacy classes and a public-feed schema that excludes them"],
        ["Polling only", "Signed webhooks: the citizen learns what happened"],
        ["A point and an address", "GeoJSON, accuracy, and links to assets (CDS zones, GTFS stops)"],
      ];
  return (
    <>
      <section className="mx-auto max-w-6xl px-5 pt-16 pb-14">
        <div className="flex flex-wrap items-center gap-3 mb-6">
          <span className="kicker">Report Data Specification</span>
          <span className="font-mono text-[11px] uppercase tracking-wider border rounded px-2 py-0.5" style={{ borderColor: ACCENT, color: ACCENT }}>v0.3 · {d.released}</span>
        </div>
        <h1 className="text-5xl md:text-7xl font-semibold tracking-[-0.035em] leading-[0.98] max-w-5xl">
          {es ? <>Reportes ciudadanos que <span style={{ color: ACCENT }}>llegan</span>, se atienden y <span style={{ color: ACCENT }}>responden</span>.</> : <>Citizen reports that <span style={{ color: ACCENT }}>arrive</span>, get handled, and <span style={{ color: ACCENT }}>answer back</span>.</>}
        </h1>
        <p className="mt-7 text-lg leading-relaxed max-w-3xl text-ink-2">
          {es
            ? "RDS es un estándar abierto para describir los reportes que la gente hace sobre su ciudad, llevarlos de la app donde se reportan a la autoridad que actúa, seguir su estado y publicarlos como datos abiertos sin exponer a nadie. Empieza por tránsito; está diseñado para cualquier tema de ciudad."
            : "RDS is an open standard to describe the reports people make about their city, carry them from the app where they are made to the authority that acts, track their status, and publish them as open data without exposing anyone. It starts with traffic; it is designed for any city topic."}
        </p>
        <div className="mt-9 flex flex-wrap gap-3">
          <a href={`/${lang}/spec/overview`} className="text-white px-5 py-2.5 rounded text-sm font-medium" style={{ background: ACCENT }}>{d.readSpec}</a>
          <a href={siteUrl("validator", lang, "?standard=rds")} className="border border-ink px-5 py-2.5 rounded text-sm font-medium">{d.validate}</a>
          <a href={`/${lang}/spec/migrate-from-open311`} className="border border-line px-5 py-2.5 rounded text-sm font-medium hover:border-ink">{d.migrate}</a>
        </div>
      </section>

      {/* Stewardship band */}
      <section className="border-y border-line bg-white/50">
        <div className="mx-auto max-w-6xl px-5 py-8 grid md:grid-cols-3 gap-8">
          <div>
            <div className="kicker mb-2">{d.maintainedBy}</div>
            <div className="text-xl font-semibold">Jerónimo</div>
            <a className="link text-sm text-ink-2" href="https://github.com/jeronimotech/rds">github.com/jeronimotech/rds</a>
          </div>
          <div>
            <div className="kicker mb-2">{d.implementers}</div>
            <ul className="space-y-2">
              <li>
                <span className="text-xl font-semibold">Salvajes en la Vía</span>
                <div className="text-sm text-ink-2">{es ? "Receptor de Bogotá · Secretaría Distrital de Movilidad" : "Receiver for Bogotá · District Mobility Secretariat (SDM)"}</div>
              </li>
              <li>
                <a href="https://multando.com" className="text-xl font-semibold link">Multando</a>
                <div className="text-sm text-ink-2">{es ? "Cliente · proyecto de código abierto" : "Client · open-source project"}</div>
              </li>
            </ul>
            <a href={`/${lang}/spec/governance`} className="inline-block mt-3 text-xs text-ink-2 link">{es ? "Conformidad autodeclarada · verificación pendiente" : "Self-declared conformance · verification pending"}</a>
          </div>
          <div>
            <div className="kicker mb-2">{d.sponsors}</div>
            <ul className="space-y-1">
              {SPONSORS.map((s) => (
                <li key={s.name}><a href={s.url} target="_blank" rel="noopener noreferrer" className={`${s.kind === "founding" ? "text-xl" : "text-base"} font-semibold link`}>{s.name}</a> <span className="text-xs text-ink-2">· {KIND_LABEL[lang][s.kind]}</span></li>
              ))}
            </ul>
            <a href={`/${lang}/sponsor`} className="inline-block mt-3 text-sm font-medium link" style={{ ["--accent" as string]: ACCENT }}>{d.becomeSponsor} →</a>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pt-12" aria-label={d.sponsors}>
        <div className="kicker mb-4">{es ? "Con el apoyo de" : "Supported by"}</div>
        <ul className="flex flex-wrap items-center gap-x-12 gap-y-6">
          {SPONSORS.filter((s) => s.logo).map((s) => (
            <li key={s.name}>
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 opacity-90 hover:opacity-100" title={`${s.name} · ${KIND_LABEL[lang][s.kind]}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {s.tile ? (
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full" style={{ background: s.tile }}>
                    <img src={s.logo} alt="" className="h-7 w-7" loading="lazy" />
                  </span>
                ) : (
                  <img src={s.logo} alt={s.wordmark ? "" : s.name} className="h-10 w-auto" loading="lazy" />
                )}
                {s.wordmark && <span className="text-xl font-bold" style={s.wordmarkColor ? { color: s.wordmarkColor } : undefined}>{s.name}</span>}
              </a>
              <div className="text-xs text-ink-2 mt-1">{KIND_LABEL[lang][s.kind]}</div>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="text-3xl font-semibold tracking-tight mb-2">{d.whyRds}</h2>
        <p className="text-ink-2 max-w-3xl mb-8">
          {es
            ? "Open311 GeoReport v2 demostró que ciudades y apps quieren intercambiar reportes, pero hoy está prácticamente sin mantenimiento. RDS parte de lo que aprendimos de sus límites."
            : "Open311 GeoReport v2 proved that cities and apps want to exchange reports, but it is largely unmaintained today. RDS starts from what we learned from its limits."}
        </p>
        <div className="border border-line rounded-lg overflow-hidden">
          <div className="grid grid-cols-2 bg-paper-2 text-xs font-mono uppercase tracking-wider">
            <div className="p-3 pl-5">Open311 GeoReport v2</div>
            <div className="p-3 pl-5" style={{ color: ACCENT }}>RDS 0.3</div>
          </div>
          {gaps.map(([a, b]) => (
            <div key={a} className="grid grid-cols-2 border-t border-line text-sm">
              <div className="p-4 pl-5 text-ink-2">{a}</div>
              <div className="p-4 pl-5">{b}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-12 rule">
        <h2 className="text-3xl font-semibold tracking-tight mb-8">{es ? "Cómo funciona" : "How it works"}</h2>
        <div className="grid md:grid-cols-4 gap-px bg-line border border-line rounded-lg overflow-hidden text-sm">
          {(es
            ? [["Reportante", "Ve algo y lo reporta, con foto."], ["Cliente", "Multando, una app de ciudad, un bot: envía un Reporte RDS."], ["Receptor", "El sistema de la autoridad lo recibe, lo gestiona y emite Eventos de estado."], ["Consumidores", "Cualquiera lee el feed público, sin datos personales."]]
            : [["Reporter", "Sees something and reports it, with a photo."], ["Client", "Multando, a city app, a bot: sends an RDS Report."], ["Receiver", "The authority's system accepts it, handles it and emits Status Events."], ["Consumers", "Anyone reads the public feed, without personal data."]]
          ).map(([h, p], i) => (
            <div key={h} className="bg-paper p-6">
              <div className="font-mono text-xs mb-3" style={{ color: ACCENT }}>0{i + 1}</div>
              <div className="font-semibold mb-1">{h}</div>
              <p className="text-ink-2">{p}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-12 rule grid md:grid-cols-2 gap-12">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight mb-2">{es ? "Taxonomía: tránsito" : "Taxonomy: traffic"}</h2>
          <p className="text-sm text-ink-2 mb-5">{es ? "Códigos compartidos, estables en 0.3." : "Shared codes, stable in 0.3."} <a className="link" href={`/${lang}/spec/taxonomy`}>{d.spec} →</a></p>
          <ul className="font-mono text-[13px] space-y-1.5 columns-1">
            {traffic.slice(0, 14).map((c) => (
              <li key={c.code} className="flex justify-between gap-4 border-b border-line/70 pb-1.5">
                <span>{c.code}</span><span className="font-sans text-ink-2 text-right">{c.name[lang]}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="text-2xl font-semibold tracking-tight mb-2">{es ? "Para desarrolladores" : "For developers"}</h2>
          <p className="text-sm text-ink-2 mb-5">{es ? "Todo es legible por máquina y validable." : "Everything is machine-readable and validatable."}</p>
          <ul className="text-sm divide-y divide-line border-y border-line">
            {[
              ["JSON Schema 2020-12", "/schemas/0.3/report.json"],
              ["OpenAPI 3.1", "/openapi/0.3/rds.yaml"],
              [es ? "Taxonomía (JSON)" : "Taxonomy (JSON)", "/taxonomy/0.3/categories.json"],
              [es ? "Ejemplos" : "Examples", "/examples/0.3/report.traffic.json"],
              [es ? "API de validación y conversión" : "Validation & conversion API", `${API_URL}/docs`],
              ["GitHub", "https://github.com/jeronimotech/rds"],
            ].map(([k, v]) => (
              <li key={k} className="flex justify-between py-2.5 gap-4">
                <span>{k}</span>
                <a className="link font-mono text-xs text-ink-2 truncate" href={v}>{v.replace(/^https?:\/\//, "")}</a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-12">
        <div className="rounded-lg p-8 md:p-12 text-white grid md:grid-cols-3 gap-6 items-center" style={{ background: "#14171a" }}>
          <div className="md:col-span-2">
            <div className="kicker !text-white/60 mb-3">{d.sponsors}</div>
            <h2 className="text-3xl font-semibold tracking-tight mb-3">{es ? "¿Tu organización quiere impulsar RDS?" : "Does your organisation want to back RDS?"}</h2>
            <p className="text-white/75 max-w-xl">{d.sponsorLead}</p>
          </div>
          <div className="md:text-right">
            <a href={`/${lang}/sponsor`} className="inline-block px-6 py-3 rounded font-medium" style={{ background: ACCENT }}>{d.becomeSponsor} →</a>
          </div>
        </div>
      </section>
    </>
  );
}
