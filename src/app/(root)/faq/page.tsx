import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { InfoPage } from "@/components/shared/info-page";
import { FAQ_GROUPS } from "@/lib/faq";
import { STORE } from "@/lib/store-info";
import { serializeJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Częste pytania",
  description: `Odpowiedzi na pytania o zamówienia, płatności, dostawę, montaż i zwroty w sklepie ${STORE.name}.`,
  alternates: { canonical: "/faq" },
};

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ_GROUPS.flatMap((group) =>
    group.questions.map(({ q, a }) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  ),
};

export default function FaqPage() {
  return (
    <InfoPage
      href="/faq"
      title="Częste pytania"
      lead="Krótkie odpowiedzi na to, o co klienci pytają najczęściej. Nie ma tu Twojego pytania? Napisz do nas albo zapytaj doradcę AI."
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(faqJsonLd) }}
      />
      {FAQ_GROUPS.map((group) => (
        <section key={group.title} aria-label={group.title}>
          <h2 className="mb-3 text-xl font-bold text-gray-900">
            {group.title}
          </h2>
          <div className="divide-y divide-gray-100 rounded-2xl border border-gray-100">
            {group.questions.map(({ q, a, link }) => (
              <details key={q} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-5 py-4 font-bold text-gray-900 transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary [&::-webkit-details-marker]:hidden">
                  {q}
                  <ChevronDown
                    size={18}
                    aria-hidden
                    className="shrink-0 text-gray-400 transition-transform group-open:rotate-180 motion-reduce:transition-none"
                  />
                </summary>
                <div className="px-5 pb-5 text-[15px] leading-relaxed text-gray-600">
                  <p>{a}</p>
                  {link && (
                    <p className="mt-2">
                      Więcej: <Link href={link.href}>{link.label}</Link>
                    </p>
                  )}
                </div>
              </details>
            ))}
          </div>
        </section>
      ))}
    </InfoPage>
  );
}
