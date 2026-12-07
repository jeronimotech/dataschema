import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/seo";
import { pageGraph, pageMetadata } from "@/lib/seo-exports";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSlug from "rehype-slug";
import { getDoc, listDocs } from "@/lib/specs";
import { LANGS, isLang } from "@/lib/sites";
import { t } from "@/lib/i18n";

export const dynamicParams = false;

export function generateStaticParams() {
  return LANGS.flatMap((lang) => listDocs(lang).map((d) => ({ site: "rds", lang, slug: d.slug })));
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string; slug: string }> }): Promise<Metadata> {
  const p = await params;
  return isLang(p.lang) ? pageMetadata("rds", p.lang, `spec/${p.slug}`) : {};
}

export default async function SpecPage({ params }: { params: Promise<{ site: string; lang: string; slug: string }> }) {
  const { site, lang, slug } = await params;
  if (site !== "rds" || !isLang(lang)) notFound();
  const docs = listDocs(lang);
  const doc = docs.find((d) => d.slug === slug);
  if (!doc) notFound();
  const i = docs.indexOf(doc);
  const prev = docs[i - 1];
  const next = docs[i + 1];
  return (
    <div className="mx-auto max-w-6xl px-5 py-12 grid md:grid-cols-[220px_1fr] gap-12">
      <JsonLd data={pageGraph("rds", lang, `spec/${slug}`)} />
      <aside className="md:sticky md:top-6 self-start">
        <div className="kicker mb-3">RDS 0.1 · {t(lang).spec}</div>
        <nav className="flex flex-col text-sm border-l border-line">
          {docs.map((d) => (
            <a key={d.slug} href={`/${lang}/spec/${d.slug}`}
               className={`pl-4 py-1.5 -ml-px border-l-2 ${d.slug === slug ? "font-medium" : "border-transparent text-ink-2 hover:text-ink"}`}
               style={d.slug === slug ? { borderColor: "var(--accent)" } : undefined}>
              {d.title}
            </a>
          ))}
        </nav>
      </aside>
      <article className="prose-spec min-w-0">
        <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSlug]}>{doc.body}</ReactMarkdown>
        <div className="mt-16 pt-6 border-t border-line flex justify-between text-sm">
          {prev ? <a href={`/${lang}/spec/${prev.slug}`}>← {prev.title}</a> : <span />}
          {next ? <a href={`/${lang}/spec/${next.slug}`}>{next.title} →</a> : <span />}
        </div>
      </article>
    </div>
  );
}
