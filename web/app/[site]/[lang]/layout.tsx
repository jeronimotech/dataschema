import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import "../../globals.css";
import { Footer, Header } from "@/components/chrome";
import { Tracker } from "@/components/tracker";
import { byId } from "@/lib/standards";
import { LANGS, SITES, isLang, isSite } from "@/lib/sites";

const sans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-plex-sans" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-plex-mono" });

export function generateStaticParams() {
  return SITES.flatMap((site) => LANGS.map((lang) => ({ site, lang })));
}

export const metadata: Metadata = {
  applicationName: "dataschema.co",
  formatDetection: { telephone: false, email: false, address: false },
  icons: { icon: "/icon.svg" },
};
export const viewport = { themeColor: "#f6f4ef", colorScheme: "light" as const };

export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ site: string; lang: string }> }) {
  const { site, lang } = await params;
  if (!isSite(site) || !isLang(lang)) notFound();
  const accent = byId(site)?.accent ?? "#14171a";
  return (
    <html lang={lang} className={`${sans.variable} ${mono.variable}`}>
      <body style={{ ["--accent" as string]: accent }} className="min-h-screen flex flex-col">
        <Header site={site} lang={lang} />
        <main className="flex-1">{children}</main>
        <Footer site={site} lang={lang} />
        <Tracker site={site} lang={lang} />
      </body>
    </html>
  );
}
