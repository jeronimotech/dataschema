import { notFound } from "next/navigation";
import { fetchVersions } from "@/lib/api";
import { byId } from "@/lib/standards";
import { t } from "@/lib/i18n";
import { siteUrl, type Lang } from "@/lib/sites";

export async function StandardPage({ id, lang }: { id: string; lang: Lang }) {
  const s = byId(id);
  if (!s) notFound();
  const d = t(lang);
  const versions = await fetchVersions(id);
  return (
    <>
      <section className="mx-auto max-w-6xl px-5 pt-16 pb-10">
        <div className="kicker mb-5">{s.domain[lang]}</div>
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h1 className="font-mono text-6xl md:text-7xl font-medium tracking-tight" style={{ color: s.accent }}>{s.acronym}</h1>
          <span className="text-2xl md:text-3xl font-medium tracking-tight">{s.name}</span>
        </div>
        <p className="mt-6 text-lg leading-relaxed max-w-3xl">{s.summary[lang]}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <a href={s.official[0].url} className="bg-ink text-paper px-5 py-2.5 rounded text-sm font-medium">{d.official} ↗</a>
          <a href={siteUrl("validator", lang, `?standard=${s.id}`)} className="border border-ink px-5 py-2.5 rounded text-sm font-medium">{d.validate} {s.acronym}</a>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-10 rule grid md:grid-cols-3 gap-10">
        <div className="md:col-span-2 space-y-10">
          <div>
            <h2 className="kicker mb-4">{d.scope}</h2>
            <ul className="space-y-2">
              {s.scope[lang].map((x) => (
                <li key={x} className="flex gap-3"><span style={{ color: s.accent }}>■</span><span>{x}</span></li>
              ))}
            </ul>
          </div>
          {s.relation && (
            <div>
              <h2 className="kicker mb-4">{d.relation}</h2>
              <p className="leading-relaxed max-w-2xl">{s.relation[lang]}</p>
              <a href={siteUrl("rds", lang)} className="inline-block mt-3 text-sm link" style={{ ["--accent" as string]: "#E4572E" }}>rds.dataschema.co →</a>
            </div>
          )}
          <div>
            <h2 className="kicker mb-4">{d.versions}</h2>
            {versions ? (
              <table className="w-full text-sm">
                <tbody>
                  {versions.map((v) => (
                    <tr key={v.version} className="border-b border-line">
                      <td className="py-2 pr-4 font-mono font-medium">{v.version}</td>
                      <td className="py-2 pr-4"><span className="font-mono text-xs uppercase tracking-wide">{d.status[v.status] ?? v.status}</span></td>
                      <td className="py-2 text-ink-2">
                        {v.schema_source ? (
                          <a className="link font-mono text-xs" href={`${v.schema_source.repo}/tree/${v.schema_source.ref}`}>{v.schema_source.label} @ {v.schema_source.ref.slice(0, 7)}</a>
                        ) : (v.notes ?? "")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <a className="link text-sm" href={siteUrl("validator", lang, `?standard=${s.id}`)}>{d.validator} →</a>
            )}
          </div>
        </div>

        <aside className="space-y-6 text-sm">
          <div className="border border-line rounded-lg p-5 space-y-4 bg-white/40">
            <div>
              <div className="kicker mb-1">{d.steward}</div>
              <a className="link font-medium" href={s.stewardUrl}>{s.steward}</a>
            </div>
            <div>
              <div className="kicker mb-1">{d.license}</div>
              <a className="link" href={s.licenseUrl}>{s.license}</a>
            </div>
            <div>
              <div className="kicker mb-1">{d.official}</div>
              <ul className="space-y-1">
                {s.official.map((o) => (<li key={o.url}><a className="link" href={o.url}>{o.label}</a></li>))}
              </ul>
            </div>
          </div>
          <p className="text-xs text-ink-2 leading-relaxed">{d.notAffiliated(s.steward)}</p>
        </aside>
      </section>
    </>
  );
}
