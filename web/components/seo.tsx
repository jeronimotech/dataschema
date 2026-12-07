import type { QA } from "@/lib/faq";

/** Structured data. `<` is escaped so content can never close the script tag. */
export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export function Faq({ items, title, id = "faq" }: { items: QA[]; title: string; id?: string }) {
  return (
    <section id={id} className="mx-auto max-w-6xl px-5 py-14 rule">
      <h2 className="text-2xl font-semibold tracking-tight mb-6">{title}</h2>
      <div className="divide-y divide-line border-y border-line">
        {items.map((x) => (
          <details key={x.q} className="group py-4">
            <summary className="cursor-pointer list-none flex justify-between gap-6 font-medium">
              <h3 className="text-base">{x.q}</h3>
              <span className="text-ink-2 font-mono group-open:rotate-45 transition-transform">+</span>
            </summary>
            <p className="mt-3 text-ink-2 max-w-3xl leading-relaxed">{x.a}</p>
          </details>
        ))}
      </div>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: items.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })) }} />
    </section>
  );
}
