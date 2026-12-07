"use client";
import { useEffect, useState } from "react";
import { API_URL } from "@/lib/sites";

type V = { version: string; status: string; notes?: string | null; schema_source?: { repo: string; ref: string; label: string } | null };

/** Versions come live from the validator API (single source of truth: api/app/registry.py). */
export function VersionsTable({ id, statusLabels, fallback }: { id: string; statusLabels: Record<string, string>; fallback: React.ReactNode }) {
  const [versions, setVersions] = useState<V[] | null | undefined>(undefined);
  useEffect(() => {
    fetch(`${API_URL}/v1/standards/${id}`).then((r) => (r.ok ? r.json() : null)).then((j) => setVersions(j?.data?.versions ?? null)).catch(() => setVersions(null));
  }, [id]);
  if (versions === undefined) return <div className="h-24 animate-pulse bg-paper-2 rounded" />;
  if (versions === null) return <>{fallback}</>;
  return (
    <table className="w-full text-sm">
      <tbody>
        {versions.map((v) => (
          <tr key={v.version} className="border-b border-line">
            <td className="py-2 pr-4 font-mono font-medium">{v.version}</td>
            <td className="py-2 pr-4"><span className="font-mono text-xs uppercase tracking-wide">{statusLabels[v.status] ?? v.status}</span></td>
            <td className="py-2 text-ink-2">
              {v.schema_source ? (
                <a className="link font-mono text-xs" href={`${v.schema_source.repo}/tree/${v.schema_source.ref}`}>{v.schema_source.label} @ {v.schema_source.ref.slice(0, 7)}</a>
              ) : (v.notes ?? "")}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
