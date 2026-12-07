"use client";
import { useEffect, useMemo, useRef, useState } from "react";

type Row = { key: string; count: number };
type Day = { day: string; pageviews: number; visitors: number; validations: number; valid: number; invalid: number; api_calls: number };
type Report = {
  range: { days: number; from: string; to: string };
  totals: Record<string, number>;
  previous: Record<string, number>;
  series: Day[];
  breakdowns: Record<string, Row[]>;
  valid_rate: { standard: string; valid: number; total: number }[];
  latency: { route: string; avg_ms: number; max_ms: number }[];
};

// Validated (dataviz validate_palette.js, light surface): all checks pass.
const C_VISITORS = "#2A6FDB";
const C_PAGEVIEWS = "#E4572E";
const C_BAR = "#6B4FBB";

const T = {
  en: {
    range: "Range", days: "days", visitors: "Visitors", pageviews: "Page views", validations: "Validations", validRate: "valid",
    api: "API calls", conversions: "Conversions", reports: "Map reports", sponsors: "Sponsor applications", apiClients: "External API clients",
    vsPrev: "vs previous period", traffic: "Traffic per day", valPerDay: "Validations per day", table: "Show as table",
    pages: "Top pages", referrers: "Referrers", clicks: "Clicks", events: "Events", sites: "Subdomains", byStd: "Validations by standard & version",
    byType: "Validations by document type", validity: "Pass rate by standard", routes: "API endpoints", clients: "API callers",
    langs: "Language", devices: "Devices", browsers: "Browsers", latency: "API latency", avg: "avg", max: "max", none: "No data yet",
    privacy: "First-party and cookieless: no third parties, no cookies, raw IPs are never stored and visitor hashes rotate daily. Bots and Do-Not-Track are excluded.",
    day: "Day", invalid: "invalid",
  },
  es: {
    range: "Rango", days: "días", visitors: "Visitantes", pageviews: "Páginas vistas", validations: "Validaciones", validRate: "válidas",
    api: "Llamadas a la API", conversions: "Conversiones", reports: "Reportes al mapa", sponsors: "Solicitudes de sponsor", apiClients: "Clientes externos de la API",
    vsPrev: "vs periodo anterior", traffic: "Tráfico por día", valPerDay: "Validaciones por día", table: "Ver como tabla",
    pages: "Páginas más vistas", referrers: "De dónde llegan", clicks: "Clics", events: "Eventos", sites: "Subdominios", byStd: "Validaciones por estándar y versión",
    byType: "Validaciones por tipo de documento", validity: "Tasa de validez por estándar", routes: "Endpoints de la API", clients: "Quién llama a la API",
    langs: "Idioma", devices: "Dispositivos", browsers: "Navegadores", latency: "Latencia de la API", avg: "prom.", max: "máx.", none: "Aún no hay datos",
    privacy: "Propias y sin cookies: sin terceros, sin cookies, nunca se guarda la IP y el identificador anónimo de visitante cambia cada día. Se excluyen bots y Do-Not-Track.",
    day: "Día", invalid: "inválidas",
  },
};
type TT = (typeof T)["en"];

export function MetricsDashboard({ lang, api }: { lang: "en" | "es"; api: (path: string) => Promise<Response> }) {
  const t = T[lang];
  const [days, setDays] = useState(30);
  const [data, setData] = useState<Report | null>(null);
  useEffect(() => {
    setData(null);
    api(`/v1/metrics?days=${days}`).then((r) => r.json()).then(setData).catch(() => {});
  }, [api, days]);
  const nf = (n: number) => n.toLocaleString(lang);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm text-ink-2">{t.range}</span>
        <div className="flex rounded-full border border-line overflow-hidden font-mono text-xs">
          {[1, 7, 30, 90, 365].map((d) => (
            <button key={d} onClick={() => setDays(d)} className={`px-3 py-1.5 ${days === d ? "bg-ink text-paper" : "text-ink-2 hover:text-ink"}`}>
              {d === 1 ? (lang === "es" ? "hoy" : "today") : `${d} ${t.days}`}
            </button>
          ))}
        </div>
        {data && <span className="ml-auto font-mono text-xs text-ink-2">{data.range.from} → {data.range.to}</span>}
      </div>

      {!data ? <div className="h-64 rounded-lg border border-line bg-paper-2 animate-pulse" /> : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-line border border-line rounded-lg overflow-hidden">
            <Tile label={t.visitors} value={nf(data.totals.visitors)} delta={delta(data.totals.visitors, data.previous.visitors)} t={t} />
            <Tile label={t.pageviews} value={nf(data.totals.pageviews)} delta={delta(data.totals.pageviews, data.previous.pageviews)} t={t} />
            <Tile label={t.validations} value={nf(data.totals.validations)} delta={delta(data.totals.validations, data.previous.validations)} t={t}
              sub={data.totals.validations ? `${Math.round((100 * data.totals.valid) / data.totals.validations)}% ${t.validRate}` : undefined} />
            <Tile label={t.api} value={nf(data.totals.api_calls)} delta={delta(data.totals.api_calls, data.previous.api_calls)} t={t} />
            <Tile label={t.apiClients} value={nf(data.totals.api_clients)} t={t} />
            <Tile label={t.conversions} value={nf(data.totals.conversions)} t={t} />
            <Tile label={t.reports} value={nf(data.totals.implementation_reports)} t={t} />
            <Tile label={t.sponsors} value={nf(data.totals.sponsor_applications)} t={t} />
          </div>

          <section>
            <h2 className="kicker mb-3">{t.traffic}</h2>
            <LineChart series={data.series} lang={lang} t={t} />
          </section>

          <section>
            <h2 className="kicker mb-3">{t.valPerDay}</h2>
            <BarChart series={data.series} lang={lang} t={t} />
          </section>

          <div className="grid md:grid-cols-2 gap-x-10 gap-y-8">
            <Breakdown title={t.pages} rows={data.breakdowns.pages} t={t} lang={lang} mono />
            <Breakdown title={t.referrers} rows={data.breakdowns.referrers} t={t} lang={lang} mono />
            <Breakdown title={t.clicks} rows={data.breakdowns.clicks} t={t} lang={lang} />
            <Breakdown title={t.events} rows={data.breakdowns.events} t={t} lang={lang} mono />
            <Breakdown title={t.byStd} rows={data.breakdowns.validations_by_standard} t={t} lang={lang} mono />
            <Breakdown title={t.byType} rows={data.breakdowns.validations_by_type} t={t} lang={lang} mono />
            <section>
              <h3 className="kicker mb-3">{t.validity}</h3>
              {data.valid_rate.length === 0 ? <p className="text-sm text-ink-2">{t.none}</p> : (
                <ul className="space-y-2 text-sm">
                  {data.valid_rate.map((r) => {
                    const pct = Math.round((100 * r.valid) / Math.max(1, r.total));
                    return (
                      <li key={r.standard} className="grid grid-cols-[4rem_1fr_7rem] items-center gap-3">
                        <span className="font-mono uppercase">{r.standard}</span>
                        <span className="h-2 rounded-full bg-paper-2 overflow-hidden"><span className="block h-full rounded-full bg-ink" style={{ width: `${pct}%` }} /></span>
                        <span className="font-mono text-xs text-right">{pct}% · {nf(r.valid)}/{nf(r.total)}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
            <Breakdown title={t.routes} rows={data.breakdowns.api_routes} t={t} lang={lang} mono />
            <Breakdown title={t.sites} rows={data.breakdowns.sites} t={t} lang={lang} mono />
            <Breakdown title={t.clients} rows={data.breakdowns.api_clients} t={t} lang={lang} mono />
            <Breakdown title={t.langs} rows={data.breakdowns.languages} t={t} lang={lang} mono />
            <Breakdown title={t.devices} rows={data.breakdowns.devices} t={t} lang={lang} />
            <Breakdown title={t.browsers} rows={data.breakdowns.browsers} t={t} lang={lang} />
            <section>
              <h3 className="kicker mb-3">{t.latency}</h3>
              {data.latency.length === 0 ? <p className="text-sm text-ink-2">{t.none}</p> : (
                <table className="w-full text-sm">
                  <tbody>
                    {data.latency.map((r) => (
                      <tr key={r.route} className="border-b border-line/60">
                        <td className="py-1.5 font-mono text-xs">{r.route}</td>
                        <td className="py-1.5 font-mono text-xs text-right">{t.avg} {nf(r.avg_ms)} ms</td>
                        <td className="py-1.5 font-mono text-xs text-right text-ink-2">{t.max} {nf(r.max_ms)} ms</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>
          <p className="text-xs text-ink-2 max-w-2xl">{t.privacy}</p>
        </>
      )}
    </div>
  );
}

function delta(cur: number, prev: number): number | null {
  if (!prev) return null;
  return Math.round(((cur - prev) / prev) * 100);
}

function Tile({ label, value, delta, sub, t }: { label: string; value: string; delta?: number | null; sub?: string; t: TT }) {
  return (
    <div className="bg-paper p-5">
      <div className="text-xs text-ink-2 mb-2">{label}</div>
      <div className="text-3xl font-semibold tracking-tight tabular-nums">{value}</div>
      <div className="text-xs text-ink-2 mt-1 font-mono h-4">
        {sub}
        {delta != null && <span title={t.vsPrev}>{sub ? " · " : ""}{delta >= 0 ? "▲" : "▼"} {Math.abs(delta)}% {t.vsPrev}</span>}
      </div>
    </div>
  );
}

function Breakdown({ title, rows, t, lang, mono }: { title: string; rows: Row[]; t: TT; lang: string; mono?: boolean }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <section>
      <h3 className="kicker mb-3">{title}</h3>
      {rows.length === 0 ? <p className="text-sm text-ink-2">{t.none}</p> : (
        <ul className="space-y-1">
          {rows.map((r) => (
            <li key={r.key} className="relative text-sm py-1 px-2">
              <span className="absolute inset-y-0 left-0 rounded bg-paper-2" style={{ width: `${(100 * r.count) / max}%` }} />
              <span className="relative flex gap-3">
                <span className={`truncate flex-1 ${mono ? "font-mono text-xs" : ""}`} title={r.key}>{r.key}</span>
                <span className="font-mono text-xs tabular-nums">{r.count.toLocaleString(lang)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// ------------------------------------------------------------------ charts (hand-rolled SVG)

const W = 900, H = 240, PAD = { l: 44, r: 12, t: 12, b: 26 };

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(W);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(320, e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

function niceMax(v: number) {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v));
  return Math.ceil(v / p / 2) * 2 * p;
}

function fmtDay(d: string, lang: string) {
  return new Date(d + "T00:00:00").toLocaleDateString(lang, { day: "numeric", month: "short" });
}

function Axes({ w, ymax, series, lang }: { w: number; ymax: number; series: Day[]; lang: string }) {
  const ih = H - PAD.t - PAD.b;
  const ticks = [0, 0.5, 1].map((f) => Math.round(ymax * f));
  const step = Math.max(1, Math.ceil(series.length / Math.max(2, Math.floor(w / 90))));
  const x = (i: number) => PAD.l + ((w - PAD.l - PAD.r) * (i + 0.5)) / series.length;
  return (
    <g className="text-[10px] fill-current text-ink-2 font-mono">
      {ticks.map((v) => {
        const y = PAD.t + ih - (ih * v) / ymax;
        return (
          <g key={v}>
            <line x1={PAD.l} x2={w - PAD.r} y1={y} y2={y} stroke="currentColor" strokeOpacity={v === 0 ? 0.35 : 0.12} />
            <text x={PAD.l - 6} y={y + 3} textAnchor="end">{v.toLocaleString(lang)}</text>
          </g>
        );
      })}
      {series.map((d, i) => (i % step === 0 || i === series.length - 1) && (
        <text key={d.day} x={x(i)} y={H - 8} textAnchor="middle">{fmtDay(d.day, lang)}</text>
      ))}
    </g>
  );
}

function Tooltip({ x, w, children }: { x: number; w: number; children: React.ReactNode }) {
  const left = Math.min(Math.max(x - 80, 0), w - 170);
  return (
    <div className="absolute top-0 pointer-events-none bg-white border border-line rounded shadow-sm px-3 py-2 text-xs w-[170px]" style={{ left }}>
      {children}
    </div>
  );
}

function TRow({ color, value, label, dash }: { color: string; value: string; label: string; dash?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <svg width="14" height="4"><line x1="0" x2="14" y1="2" y2="2" stroke={color} strokeWidth="2" strokeDasharray={dash ? "3 2" : undefined} /></svg>
      <span className="font-semibold tabular-nums">{value}</span>
      <span className="text-ink-2">{label}</span>
    </div>
  );
}

function LineChart({ series, lang, t }: { series: Day[]; lang: string; t: TT }) {
  const [ref, w] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const ymax = niceMax(Math.max(...series.map((d) => Math.max(d.pageviews, d.visitors)), 1));
  const ih = H - PAD.t - PAD.b;
  const x = (i: number) => PAD.l + ((w - PAD.l - PAD.r) * (i + 0.5)) / series.length;
  const y = (v: number) => PAD.t + ih - (ih * v) / ymax;
  const path = (k: "pageviews" | "visitors") => series.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d[k]).toFixed(1)}`).join("");
  const last = series.length - 1;
  const nf = (n: number) => n.toLocaleString(lang);

  function onMove(e: React.PointerEvent<SVGRectElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - r.left) / r.width) * series.length - 0.5);
    setHover(Math.min(last, Math.max(0, i)));
  }

  return (
    <div>
      <div className="flex gap-5 text-xs text-ink-2 mb-2">
        <span className="flex items-center gap-2"><svg width="16" height="4"><line x1="0" x2="16" y1="2" y2="2" stroke={C_PAGEVIEWS} strokeWidth="2" /></svg>{t.pageviews}</span>
        <span className="flex items-center gap-2"><svg width="16" height="4"><line x1="0" x2="16" y1="2" y2="2" stroke={C_VISITORS} strokeWidth="2" /></svg>{t.visitors}</span>
      </div>
      <div ref={ref} className="relative">
        <svg width={w} height={H} role="img" aria-label={t.traffic} className="block overflow-visible">
          <Axes w={w} ymax={ymax} series={series} lang={lang} />
          <path d={path("pageviews")} fill="none" stroke={C_PAGEVIEWS} strokeWidth={2} strokeLinejoin="round" />
          <path d={path("visitors")} fill="none" stroke={C_VISITORS} strokeWidth={2} strokeLinejoin="round" />
          {series.length > 0 && (
            <g className="text-[11px] font-mono fill-current text-ink">
              <text x={x(last) + 6} y={y(series[last].pageviews) + 4}>{nf(series[last].pageviews)}</text>
            </g>
          )}
          {hover != null && (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={PAD.t + ih} stroke="#14171a" strokeOpacity={0.35} />
              <circle cx={x(hover)} cy={y(series[hover].pageviews)} r={4} fill={C_PAGEVIEWS} stroke="#fff" strokeWidth={2} />
              <circle cx={x(hover)} cy={y(series[hover].visitors)} r={4} fill={C_VISITORS} stroke="#fff" strokeWidth={2} />
            </g>
          )}
          <rect x={PAD.l} y={PAD.t} width={w - PAD.l - PAD.r} height={ih} fill="transparent" onPointerMove={onMove} onPointerLeave={() => setHover(null)} />
        </svg>
        {hover != null && (
          <Tooltip x={x(hover)} w={w}>
            <div className="text-ink-2 mb-1">{fmtDay(series[hover].day, lang)}</div>
            <TRow color={C_PAGEVIEWS} value={nf(series[hover].pageviews)} label={t.pageviews} />
            <TRow color={C_VISITORS} value={nf(series[hover].visitors)} label={t.visitors} />
          </Tooltip>
        )}
      </div>
      <SeriesTable series={series} lang={lang} t={t} cols={[["pageviews", t.pageviews], ["visitors", t.visitors]]} />
    </div>
  );
}

function BarChart({ series, lang, t }: { series: Day[]; lang: string; t: TT }) {
  const [ref, w] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const ymax = niceMax(Math.max(...series.map((d) => d.validations), 1));
  const ih = H - PAD.t - PAD.b;
  const slot = (w - PAD.l - PAD.r) / series.length;
  const bw = Math.max(2, Math.min(24, slot - 2));
  const nf = (n: number) => n.toLocaleString(lang);
  const peak = useMemo(() => series.reduce((b, d, i) => (d.validations > (series[b]?.validations ?? -1) ? i : b), 0), [series]);
  return (
    <div>
      <div ref={ref} className="relative">
        <svg width={w} height={H} role="img" aria-label={t.valPerDay} className="block overflow-visible">
          <Axes w={w} ymax={ymax} series={series} lang={lang} />
          {series.map((d, i) => {
            const h = (ih * d.validations) / ymax;
            const cx = PAD.l + slot * (i + 0.5);
            return (
              <g key={d.day} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}>
                <rect x={PAD.l + slot * i} y={PAD.t} width={slot} height={ih} fill="transparent" />
                {d.validations > 0 && (
                  <path d={`M${cx - bw / 2},${PAD.t + ih} V${PAD.t + ih - h + Math.min(4, h)} q0,-${Math.min(4, h)} ${Math.min(4, bw / 2)},-${Math.min(4, h)} H${cx + bw / 2 - Math.min(4, bw / 2)} q${Math.min(4, bw / 2)},0 ${Math.min(4, bw / 2)},${Math.min(4, h)} V${PAD.t + ih} Z`}
                    fill={C_BAR} opacity={hover == null || hover === i ? 1 : 0.55} />
                )}
                {i === peak && d.validations > 0 && (
                  <text x={cx} y={PAD.t + ih - h - 5} textAnchor="middle" className="text-[11px] font-mono fill-current text-ink">{nf(d.validations)}</text>
                )}
              </g>
            );
          })}
        </svg>
        {hover != null && (
          <Tooltip x={PAD.l + slot * (hover + 0.5)} w={w}>
            <div className="text-ink-2 mb-1">{fmtDay(series[hover].day, lang)}</div>
            <TRow color={C_BAR} value={nf(series[hover].validations)} label={t.validations} />
            <div className="text-ink-2 mt-1 pl-[22px]">{nf(series[hover].valid)} {t.validRate} · {nf(series[hover].invalid)} {t.invalid}</div>
          </Tooltip>
        )}
      </div>
      <SeriesTable series={series} lang={lang} t={t} cols={[["validations", t.validations], ["valid", t.validRate], ["invalid", t.invalid], ["api_calls", t.api]]} />
    </div>
  );
}

function SeriesTable({ series, lang, t, cols }: { series: Day[]; lang: string; t: TT; cols: [keyof Day, string][] }) {
  return (
    <details className="mt-2 text-xs">
      <summary className="cursor-pointer text-ink-2 select-none">{t.table}</summary>
      <div className="max-h-64 overflow-auto mt-2">
        <table className="w-full font-mono">
          <thead><tr className="text-ink-2 text-left"><th className="py-1">{t.day}</th>{cols.map(([k, l]) => <th key={k} className="py-1 text-right">{l}</th>)}</tr></thead>
          <tbody>
            {[...series].reverse().map((d) => (
              <tr key={d.day} className="border-t border-line/60">
                <td className="py-1">{d.day}</td>
                {cols.map(([k]) => <td key={k} className="py-1 text-right tabular-nums">{Number(d[k]).toLocaleString(lang)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
