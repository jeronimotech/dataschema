"use client";
import { useEffect, useMemo, useState } from "react";
import { API_URL, ROOT_DOMAIN } from "@/lib/sites";

type V = { version: string; status: string; notes?: string | null; schema_source?: { label: string; ref: string; repo: string } | null };
type S = { id: string; name: string; steward: string; legacy_note?: string | null; versions: V[] };
type Err = { path: string; message: string };
type Result = { valid: boolean; error_count: number; items_checked?: number; errors?: Err[]; issues?: { severity: string; file: string | null; row: number | null; field: string | null; message: string }[]; schema?: { file: string; source: string | null; ref: string | null }; note?: string; truncated?: boolean; record_counts?: Record<string, number> };

const L = {
  en: { standard: "Standard", version: "Version", type: "Document type", paste: "Paste JSON", file: "…or choose a file", zip: "GTFS zip file", run: "Validate", running: "Validating…", valid: "Valid", invalid: "Invalid", errors: "errors", items: "items checked", example: "Load example", schema: "Schema", api: "Same validation through the API:", badJson: "The text is not valid JSON:", status: { current: "current", supported: "supported", legacy: "legacy", rc: "RC", unreleased: "unreleased" } as Record<string, string> },
  es: { standard: "Estándar", version: "Versión", type: "Tipo de documento", paste: "Pega el JSON", file: "…o elige un archivo", zip: "Archivo zip GTFS", run: "Validar", running: "Validando…", valid: "Válido", invalid: "Inválido", errors: "errores", items: "elementos revisados", example: "Cargar ejemplo", schema: "Schema", api: "La misma validación por la API:", badJson: "El texto no es JSON válido:", status: { current: "vigente", supported: "soportada", legacy: "legado", rc: "RC", unreleased: "sin publicar" } as Record<string, string> },
};

const RDS_EXAMPLES: Record<string, string> = { report: "report.traffic.json", "status-event": "status-event.resolved.json", "public-report": "public-report.json" };
const field = "w-full border border-line bg-white/70 rounded px-3 py-2 text-sm focus:outline-none focus:border-ink";

export function ValidatorApp({ lang }: { lang: "en" | "es" }) {
  const l = L[lang];
  const [standards, setStandards] = useState<S[]>([]);
  const [std, setStd] = useState("rds");
  const [ver, setVer] = useState("");
  const [types, setTypes] = useState<string[]>([]);
  const [type, setType] = useState("");
  const [text, setText] = useState("");
  const [zip, setZip] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("standard");
    if (q) setStd(q);
    fetch(`${API_URL}/v1/standards`).then((r) => r.json()).then((j) => setStandards(j.data)).catch(() => setError("API unavailable"));
  }, []);

  const current = useMemo(() => standards.find((s) => s.id === std), [standards, std]);
  useEffect(() => {
    if (!current) return;
    const preferred = current.versions.find((v) => v.status === "current") ?? current.versions[0];
    setVer(preferred.version);
  }, [current]);

  useEffect(() => {
    if (!std || !ver) return;
    setTypes([]); setResult(null);
    if (std === "gtfs") { setType("feed"); return; }
    fetch(`${API_URL}/v1/standards/${std}/${ver}/types`).then((r) => r.json()).then((j) => {
      const list: string[] = j.data.map((x: { doc_type: string }) => x.doc_type);
      setTypes(list);
      setType((prev) => (list.includes(prev) ? prev : list.find((x) => /^(report|trip|provider\/trips|curb_event|station_status|WorkZoneFeed|WZDxFeed|service-requests)$/.test(x)) ?? list[0]));
    });
  }, [std, ver]);

  async function loadExample() {
    const f = RDS_EXAMPLES[type];
    if (!f) return;
    const proto = ROOT_DOMAIN.includes("localhost") ? "http" : "https";
    const r = await fetch(`${proto}://rds.${ROOT_DOMAIN}/examples/${ver}/${f}`);
    setText(JSON.stringify(await r.json(), null, 2));
  }

  async function run() {
    setBusy(true); setResult(null); setError("");
    try {
      let r: Response;
      if (std === "gtfs") {
        if (!zip) return;
        const fd = new FormData();
        fd.append("file", zip);
        r = await fetch(`${API_URL}/v1/validate/gtfs/schedule`, { method: "POST", body: fd });
      } else {
        try { JSON.parse(text); } catch (e) { setError(`${l.badJson} ${(e as Error).message}`); return; }
        r = await fetch(`${API_URL}/v1/validate/${std}/${ver}/${type}`, { method: "POST", headers: { "content-type": "application/json" }, body: text });
      }
      const j = await r.json();
      if (!r.ok) setError(typeof j.detail === "string" ? j.detail : JSON.stringify(j.detail));
      else setResult(j);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const v = current?.versions.find((x) => x.version === ver);
  const curl = std === "gtfs"
    ? `curl -F file=@feed.zip ${API_URL}/v1/validate/gtfs/schedule`
    : `curl -X POST ${API_URL}/v1/validate/${std}/${ver}/${type} -H 'content-type: application/json' -d @doc.json`;

  return (
    <div className="grid lg:grid-cols-[340px_1fr] gap-10">
      <div className="space-y-5">
        <label className="block text-sm space-y-1"><span className="kicker">{l.standard}</span>
          <select className={field} value={std} onChange={(e) => setStd(e.target.value)}>
            {standards.map((s) => <option key={s.id} value={s.id}>{s.id.toUpperCase()} — {s.name}</option>)}
          </select>
        </label>
        {current?.legacy_note && <p className="text-xs text-ink-2 border-l-2 border-line pl-3">{current.legacy_note}</p>}
        <div className="space-y-1">
          <span className="kicker">{l.version}</span>
          <div className="flex flex-wrap gap-1.5">
            {current?.versions.map((x) => (
              <button key={x.version} onClick={() => setVer(x.version)}
                className={`font-mono text-xs px-2.5 py-1.5 rounded border ${x.version === ver ? "bg-ink text-paper border-ink" : "border-line hover:border-ink"}`}>
                {x.version}<span className="opacity-60"> · {l.status[x.status] ?? x.status}</span>
              </button>
            ))}
          </div>
          {v?.schema_source && (
            <a className="block text-xs text-ink-2 link font-mono pt-1" href={`${v.schema_source.repo}/tree/${v.schema_source.ref}`}>
              {v.schema_source.repo.replace("https://github.com/", "")} @ {v.schema_source.ref.slice(0, 7)}
            </a>
          )}
          {v?.notes && <p className="text-xs text-ink-2 pt-1">{v.notes}</p>}
        </div>
        {std !== "gtfs" && (
          <label className="block text-sm space-y-1"><span className="kicker">{l.type}</span>
            <select className={`${field} font-mono`} value={type} onChange={(e) => setType(e.target.value)}>
              {types.map((x) => <option key={x}>{x}</option>)}
            </select>
          </label>
        )}
        <div className="text-xs text-ink-2 space-y-1 pt-2">
          <div>{l.api}</div>
          <code className="block font-mono bg-paper-2 p-2 rounded break-all">{curl}</code>
        </div>
      </div>

      <div className="space-y-4 min-w-0">
        {std === "gtfs" ? (
          <label className="block text-sm space-y-2"><span className="kicker">{l.zip}</span>
            <input type="file" accept=".zip" onChange={(e) => setZip(e.target.files?.[0] ?? null)} className="block text-sm" />
          </label>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <span className="kicker">{l.paste}</span>
              <div className="flex gap-3 items-center text-xs">
                {std === "rds" && RDS_EXAMPLES[type] && <button onClick={loadExample} className="link">{l.example}</button>}
                <label className="link cursor-pointer">{l.file}
                  <input type="file" accept=".json,application/json" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setText(await f.text()); }} />
                </label>
              </div>
            </div>
            <textarea value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} rows={18}
              className={`${field} font-mono text-[13px] leading-relaxed`} placeholder="{ … }" />
          </>
        )}
        <button onClick={run} disabled={busy || (std === "gtfs" ? !zip : !text.trim())}
          className="bg-ink text-paper px-6 py-2.5 rounded text-sm font-medium disabled:opacity-40">{busy ? l.running : l.run}</button>
        {error && <p className="text-sm text-red-700 break-words">{error}</p>}
        {result && (
          <div className={`border rounded-lg p-5 ${result.valid ? "border-green-700" : "border-red-700"}`}>
            <div className="flex flex-wrap items-baseline gap-3 mb-3">
              <span className={`text-xl font-semibold ${result.valid ? "text-green-800" : "text-red-800"}`}>{result.valid ? `✓ ${l.valid}` : `✗ ${l.invalid}`}</span>
              <span className="text-sm text-ink-2">{result.error_count} {l.errors}{result.items_checked ? ` · ${result.items_checked} ${l.items}` : ""}</span>
              {result.schema && <span className="text-xs font-mono text-ink-2">{l.schema}: {result.schema.file}{result.schema.ref ? ` @ ${result.schema.ref}` : ""}</span>}
            </div>
            {result.errors && result.errors.length > 0 && (
              <ul className="text-sm divide-y divide-line max-h-[480px] overflow-auto">
                {result.errors.map((e, i) => (
                  <li key={i} className="py-2 grid grid-cols-[minmax(120px,240px)_1fr] gap-3">
                    <code className="font-mono text-xs break-all">{e.path}</code><span>{e.message}</span>
                  </li>
                ))}
              </ul>
            )}
            {result.issues && result.issues.length > 0 && (
              <ul className="text-sm divide-y divide-line max-h-[480px] overflow-auto">
                {result.issues.map((e, i) => (
                  <li key={i} className="py-2 grid grid-cols-[minmax(120px,240px)_1fr] gap-3">
                    <code className="font-mono text-xs">{e.file}{e.row ? `:${e.row}` : ""}{e.field ? ` ${e.field}` : ""}</code>
                    <span><span className="uppercase text-[10px] font-mono mr-2">{e.severity}</span>{e.message}</span>
                  </li>
                ))}
              </ul>
            )}
            {result.note && <p className="text-xs text-ink-2 mt-3">{result.note}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
