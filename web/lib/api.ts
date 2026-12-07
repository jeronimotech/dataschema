import { API_URL } from "./sites";

export type ApiVersion = { version: string; status: string; released?: string | null; notes?: string | null; schema_source?: { repo: string; ref: string; label: string } | null };

/** Versions of a standard from the validator API (single source of truth). Never throws. */
export async function fetchVersions(id: string): Promise<ApiVersion[] | null> {
  try {
    const r = await fetch(`${API_URL}/v1/standards/${id}`, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(4000) });
    if (!r.ok) return null;
    return (await r.json()).data.versions as ApiVersion[];
  } catch {
    return null;
  }
}
