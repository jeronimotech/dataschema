// Approved RDS sponsors (reviewed in /admin → Sponsors). Logos live in /public/sponsors.
export type SponsorKind = "founding" | "financial" | "engineering" | "implementation" | "data" | "communications" | "other";

export type Sponsor = {
  name: string;
  url: string;
  logo?: string;
  wordmark?: boolean; // logo is a symbol only: show the name next to it
  wordmarkColor?: string; // brand colour of the name, when the brand sets one
  tile?: string; // background tile behind a symbol (brand app-icon style)
  country: string;
  kind: SponsorKind;
  since: string;
};

export const SPONSORS: Sponsor[] = [
  { name: "Jerónimo", url: "https://github.com/jeronimotech", logo: "/sponsors/jeronimo.svg", country: "CO", kind: "founding", since: "2026-12" },
  { name: "Multando", url: "https://multando.com", logo: "/sponsors/multando.png", wordmark: true, wordmarkColor: "#e63946", tile: "#0f172a", country: "CO", kind: "engineering", since: "2026-12" },
  { name: "sabidurAI", url: "https://sabidurai.co/", logo: "/sponsors/sabidurai.svg", country: "CO", kind: "implementation", since: "2026-12" },
  { name: "Rumbo Digital", url: "https://rumbo.digital/", logo: "/sponsors/rumbo-digital.svg", wordmark: true, country: "CO", kind: "implementation", since: "2026-12" },
  { name: "Trufi Association", url: "https://www.trufi-association.org/", logo: "/sponsors/trufi-association.png", country: "DE", kind: "communications", since: "2026-12" },
];

export const KIND_LABEL: Record<"en" | "es", Record<SponsorKind, string>> = {
  en: { founding: "Founding sponsor & maintainer", financial: "Financial", engineering: "Engineering", implementation: "Implementation", data: "Data", communications: "Communications & outreach", other: "Other" },
  es: { founding: "Sponsor fundador y mantenedor", financial: "Financiero", engineering: "Ingeniería", implementation: "Implementación", data: "Datos", communications: "Comunicación y difusión", other: "Otro" },
};
