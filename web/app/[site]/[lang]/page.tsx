import { notFound } from "next/navigation";
import { HomePage } from "@/components/home";
import { RdsLanding } from "@/components/rds-landing";
import { StandardPage } from "@/components/standard-page";
import { ValidatorApp } from "@/components/validator";
import { isLang, isSite } from "@/lib/sites";
import { t } from "@/lib/i18n";

export default async function Page({ params }: { params: Promise<{ site: string; lang: string }> }) {
  const { site, lang } = await params;
  if (!isSite(site) || !isLang(lang)) notFound();
  if (site === "www") return <HomePage lang={lang} />;
  if (site === "rds") return <RdsLanding lang={lang} />;
  if (site === "validator")
    return (
      <div className="mx-auto max-w-6xl px-5 py-14">
        <div className="kicker mb-3">validator.dataschema.co</div>
        <h1 className="text-4xl font-semibold tracking-tight mb-3">{t(lang).validator}</h1>
        <p className="text-ink-2 max-w-2xl mb-10">{t(lang).validatorLead}</p>
        <ValidatorApp lang={lang} />
      </div>
    );
  return <StandardPage id={site} lang={lang} />;
}
