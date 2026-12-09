import fs from "node:fs";
import path from "node:path";
import type { Lang } from "./sites";

/** Root of the specs repo content (specs/ in the monorepo, copied into the image in production). */
export const SPECS_DIR = process.env.SPECS_DIR || path.join(process.cwd(), "..", "specs");
const DOCS = (lang: Lang) => path.join(SPECS_DIR, "rds", "docs", lang);

export type Doc = { slug: string; title: string; order: number; body: string };

function parse(file: string, order: number): Doc {
  const raw = fs.readFileSync(file, "utf8");
  const m = raw.match(/^---\n([\s\S]*?)\n---\n?/);
  const meta: Record<string, string> = {};
  if (m) for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return { slug: meta.slug, title: meta.title, order, body: m ? raw.slice(m[0].length) : raw };
}

export function listDocs(lang: Lang): Doc[] {
  const dir = DOCS(lang);
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .sort()
    .map((f, i) => parse(path.join(dir, f), i));
}

export function getDoc(lang: Lang, slug: string): Doc | undefined {
  return listDocs(lang).find((d) => d.slug === slug);
}

export function readCategories(): { code: string; status: string; name: Record<string, string> }[] {
  const p = path.join(SPECS_DIR, "rds", "taxonomy", "0.2", "categories.json");
  return JSON.parse(fs.readFileSync(p, "utf8")).categories;
}
