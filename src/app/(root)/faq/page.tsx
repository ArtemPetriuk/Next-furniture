import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { InfoPage } from "@/components/shared/info-page";
import { DELIVERY_OPTIONS } from "@/lib/delivery";
import { MONTAGE_PRICE, formatPLN } from "@/lib/order-summary";
import { PAYMENT_WINDOW_MINUTES } from "@/lib/order-status";
import { RETURN_WINDOW_DAYS } from "@/lib/returns";
import { STORE } from "@/lib/store-info";
import { serializeJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Częste pytania",
  description: `Odpowiedzi na pytania o zamówienia, płatności, dostawę, montaż i zwroty w sklepie ${STORE.name}.`,
  alternates: { canonical: "/faq" },
};

const { COURIER, CARRY_IN, PICKUP } = DELIVERY_OPTIONS;

type Question = {
  q: string;
  /** Звичайний текст: з нього ж будується FAQPage для Google */
  a: string;
  link?: { href: string; label: string };
};

const GROUPS: { title: string; questions: Question[] }[] = [
  {
    title: "Zamówienia i płatności",
    questions: [
      {
        q: "Jak złożyć zamówienie?",
        a: "Na stronie produktu wybierz wariant, kolor i dodatki, a potem dodaj mebel do koszyka. W koszyku przejdź do kasy, podaj dane, wybierz sposób dostawy i zapłać.",
      },
      {
        q: "Czy muszę zakładać konto?",
        a: "Nie, zamówienie złożysz też bez konta. Z kontem masz historię zamówień, ulubione produkty i zgłosisz zwrot jednym kliknięciem.",
      },
      {
        q: "Jak mogę zapłacić?",
        a: "Kartą, BLIK-iem, przez Link lub Klarną. Płatności obsługuje Stripe, a sklep nie przechowuje danych karty.",
      },
      {
        q: "Ile mam czasu na opłacenie zamówienia?",
        a: `${PAYMENT_WINDOW_MINUTES} minut. Do tego czasu meble są zarezerwowane dla Ciebie, a nieopłacone zamówienie anulujemy automatycznie.`,
      },
      {
        q: "Czy płatności w sklepie są prawdziwe?",
        a: STORE.demoNotice,
      },
    ],
  },
  {
    title: "Dostawa i montaż",
    questions: [
      {
        q: "Ile kosztuje dostawa?",
        a: `${COURIER.label}: ${formatPLN(COURIER.price)}, bezpłatnie przy zamówieniu za co najmniej ${formatPLN(COURIER.freeFrom ?? 0)}. ${CARRY_IN.label}: ${formatPLN(CARRY_IN.price)}. ${PICKUP.label} jest bezpłatny.`,
        link: { href: "/dostawa-i-platnosci", label: "Dostawa i płatności" },
      },
      {
        q: "Jak długo czeka się na meble?",
        a: `Kurierem 2–4 dni robocze, z wniesieniem 3–5 dni roboczych. Dokładny termin uzgadniamy telefonicznie po zaksięgowaniu płatności.`,
      },
      {
        q: "Czy złożycie meble?",
        a: `Tak. Za ${formatPLN(MONTAGE_PRICE)} za całe zamówienie fachowcy złożą meble w dniu dostawy i zabiorą opakowania. Montaż zaznaczasz w koszyku. Nie jest dostępny przy odbiorze osobistym.`,
      },
      {
        q: "Czy mogę odebrać meble osobiście?",
        a: `Tak, bezpłatnie, w salonie przy ${STORE.address}. Termin odbioru ustalimy telefonicznie.`,
      },
    ],
  },
  {
    title: "Zwroty i reklamacje",
    questions: [
      {
        q: "Ile mam czasu na zwrot?",
        a: `${RETURN_WINDOW_DAYS} dni od dnia dostawy, bez podania przyczyny. Możesz zwrócić całe zamówienie albo tylko część mebli.`,
      },
      {
        q: "Jak zgłosić zwrot?",
        a: `W profilu znajdź zamówienie i wybierz „Zwróć produkty”. Zamówienie złożone bez konta zwrócisz, pisząc na ${STORE.email}.`,
        link: { href: "/zwroty-i-reklamacje", label: "Zwroty i reklamacje" },
      },
      {
        q: "Kiedy dostanę pieniądze za zwrot?",
        a: "Gdy odeślesz meble i do nas dotrą, zwracamy pieniądze tą samą metodą, którą zapłacono. Środki zwykle są na koncie w ciągu kilku dni roboczych.",
      },
      {
        q: "Jak złożyć reklamację?",
        a: `Napisz na ${STORE.email} i podaj numer zamówienia, opis wady i zdjęcia. Odpowiadamy w ciągu 14 dni. Za wady odpowiadamy przez 2 lata od dostawy.`,
      },
    ],
  },
  {
    title: "Konto i sklep",
    questions: [
      {
        q: "Nie pamiętam hasła. Co zrobić?",
        a: "W oknie logowania wybierz „Nie pamiętasz hasła?”. Wyślemy kod na Twój e-mail, a po jego wpisaniu ustawisz nowe hasło.",
      },
      {
        q: "Kto może dodać opinię o produkcie?",
        a: "Tylko klient, który kupił i opłacił dany produkt, i tylko jedną opinię na produkt. Dlatego przy opiniach kupujących widać oznaczenie „Zakup potwierdzony”.",
      },
      {
        q: "Czym jest doradca AI?",
        a: "To czat w prawym dolnym rogu strony. Pomoże znaleźć meble, porównać ceny i warianty, sprawdzić dostępność i dodać produkt do koszyka. Wiążące są informacje na stronie produktu.",
      },
    ],
  },
];

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: GROUPS.flatMap((group) =>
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
      {GROUPS.map((group) => (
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
