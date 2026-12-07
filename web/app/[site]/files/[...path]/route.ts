import fs from "node:fs/promises";
import path from "node:path";
import { SPECS_DIR } from "@/lib/specs";

const TYPES: Record<string, string> = {
  ".json": "application/json; charset=utf-8",
  ".yaml": "application/yaml; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
};
const ALLOWED = new Set(["schemas", "taxonomy", "examples", "openapi", "docs"]);

export async function GET(_req: Request, ctx: { params: Promise<{ site: string; path: string[] }> }) {
  const { site, path: parts } = await ctx.params;
  if (site !== "rds" || !ALLOWED.has(parts[0]) || parts.some((p) => p.startsWith(".") || p.includes(".."))) {
    return new Response("Not found", { status: 404 });
  }
  const root = path.join(SPECS_DIR, "rds");
  const file = path.join(root, ...parts);
  const type = TYPES[path.extname(file)];
  if (!type || !file.startsWith(root + path.sep)) return new Response("Not found", { status: 404 });
  try {
    const body = await fs.readFile(file);
    return new Response(body, {
      headers: { "content-type": type, "access-control-allow-origin": "*", "cache-control": "public, max-age=300" },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
