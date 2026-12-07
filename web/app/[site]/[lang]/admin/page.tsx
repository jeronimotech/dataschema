import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminApp } from "@/components/admin";
import { MAP_STANDARDS } from "@/lib/map-standards";
import { isLang } from "@/lib/sites";

export const dynamicParams = false;
export function generateStaticParams() {
  return [{ site: "www", lang: "en" }, { site: "www", lang: "es" }];
}
export const metadata: Metadata = { title: "Admin · dataschema.co", robots: { index: false, follow: false } };

export default async function AdminPage({ params }: { params: Promise<{ site: string; lang: string }> }) {
  const { site, lang } = await params;
  if (site !== "www" || !isLang(lang)) notFound();
  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <AdminApp lang={lang} standards={MAP_STANDARDS} />
    </div>
  );
}
