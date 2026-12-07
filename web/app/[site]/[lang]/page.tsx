import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Faq, JsonLd } from "@/components/seo";
import { homeFaq, rdsFaq, standardFaq } from "@/lib/faq";
import { pageGraph, pageMetadata } from "@/lib/seo-exports";
import { HomePage } from "@/components/home";
import { RdsLanding } from "@/components/rds-landing";
import { StandardPage } from "@/components/standard-page";
import { ValidatorApp } from "@/components/validator";
import { isLang, isSite } from "@/lib/sites";
import { t } from "@/lib/i18n";

export async function generateMetadata({ params }: { params: Promise<{ site: string; lang: string }> }): Promise<Metadata> {
  const { site, lang } = await params;
  return isSite(site) && isLang(lang) ? pageMetadata(site, lang, "") : {};
}

export default async function Page({ params }: { params: Promise<{ site: string; lang: string }> }) {
  const { site, lang } = await params;
  if (!isSite(site) || !isLang(lang)) notFound();
  const faqTitle = lang === "es" ? "Preguntas frecuentes" : "Frequently asked questions";
  const ld = <JsonLd data={pageGraph(site, lang, "")} />;
  if (site === "www") return <>{ld}<HomePage lang={lang} /><Faq title={faqTitle} items={homeFaq(lang)} /></>;
  if (site === "rds") return <>{ld}<RdsLanding lang={lang} /><Faq title={faqTitle} items={rdsFaq(lang)} /></>;
  if (site === "validator")
    return (
      <div className="mx-auto max-w-6xl px-5 py-14">
        <div className="kicker mb-3">validator.dataschema.co</div>
        <h1 className="text-4xl font-semibold tracking-tight mb-3">{t(lang).validator}</h1>
        <p className="text-ink-2 max-w-2xl mb-10">{t(lang).validatorLead}</p>
        <ValidatorApp lang={lang} />
        {ld}
      </div>
    );
  return <>{ld}<StandardPage id={site} lang={lang} /><Faq title={faqTitle} items={standardFaq(site, lang)} /></>;
}
