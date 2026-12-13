import type { Metadata } from "next";
import Link from "next/link";
import prisma from "@prisma/prisma-client";
import { DemoNote, InfoPage, InfoSection } from "@/components/shared/info-page";
import { RETURN_WINDOW_DAYS } from "@/lib/returns";
import { pluralizeProducts } from "@/lib/order-summary";
import { STORE } from "@/lib/store-info";

export const metadata: Metadata = {
  title: "O nas",
  description: `${STORE.name} — sklep z meblami do domu, biura i lokali usługowych. Kim jesteśmy i jak działa sklep.`,
  alternates: { canonical: "/o-nas" },
};

// Кількості з бази: перераховуються раз на годину
export const revalidate = 3600;

const TECHNOLOGIES = [
  { name: "Next.js 14 i React", role: "strony sklepu i panel administratora" },
  { name: "TypeScript i Tailwind CSS", role: "kod i wygląd interfejsu" },
  { name: "PostgreSQL i Prisma", role: "baza produktów, zamówień i opinii" },
  { name: "NextAuth", role: "logowanie e-mailem i przez Google" },
  { name: "Stripe", role: "płatności i zwroty pieniędzy (tryb testowy)" },
  {
    name: "CopilotKit i OpenAI",
    role: "doradca AI, który przeszukuje katalog",
  },
  { name: "Nodemailer i React Email", role: "e-maile z potwierdzeniami" },
];

export default async function AboutPage() {
  const [productCount, categoryCount] = await Promise.all([
    prisma.product.count(),
    prisma.category.count({ where: { products: { some: {} } } }),
  ]);

  return (
    <InfoPage
      href="/o-nas"
      title="O nas"
      lead={`${STORE.name} to sklep z meblami do domu, biura i lokali usługowych. Pomagamy wybrać meble, dowozimy je i składamy na miejscu.`}
    >
      <InfoSection id="oferta" title="Co u nas znajdziesz">
        <p>
          W katalogu znajdziesz {pluralizeProducts(productCount)} w{" "}
          {categoryCount} kategoriach: od sof i łóżek po meble ogrodowe i
          łazienkowe. Większość z nich wybierzesz w kilku rozmiarach i kolorach,
          a do części dobierzesz dodatki, np. poduszki albo mechanizm spania.
        </p>
        <p>
          Filtry pomagają szukać według pomieszczenia: od salonu i sypialni po
          recepcję, biuro czy restaurację hotelową.
        </p>
      </InfoSection>

      <InfoSection id="jak-dzialamy" title="Jak działamy">
        <ul>
          <li>
            Opinie o produktach dodają tylko klienci, którzy je kupili. Dlatego
            przy ich opiniach widać „Zakup potwierdzony”.
          </li>
          <li>
            Doradca AI w rogu strony przeszukuje katalog, porównuje warianty i
            może dodać mebel do koszyka.
          </li>
          <li>
            Dowozimy meble kurierem lub z wniesieniem, a na życzenie składamy je
            w dniu dostawy. Szczegóły:{" "}
            <Link href="/dostawa-i-platnosci">dostawa i płatności</Link>.
          </li>
          <li>
            Na zwrot masz {RETURN_WINDOW_DAYS} dni od dostawy i zgłaszasz go w
            profilu. Szczegóły:{" "}
            <Link href="/zwroty-i-reklamacje">zwroty i reklamacje</Link>.
          </li>
        </ul>
      </InfoSection>

      <InfoSection id="projekt" title="O projekcie">
        <DemoNote>{STORE.demoNotice}</DemoNote>
        <p>
          Sklep działa jak prawdziwy: od katalogu i koszyka przez płatność,
          e-maile i panel administratora po zwroty pieniędzy. Zbudowano go z
          użyciem:
        </p>
        <dl className="divide-y divide-gray-100 rounded-2xl border border-gray-100">
          {TECHNOLOGIES.map(({ name, role }) => (
            <div
              key={name}
              className="flex flex-col gap-0.5 px-5 py-3 sm:flex-row sm:gap-6"
            >
              <dt className="font-bold text-gray-900 sm:w-56 sm:shrink-0">
                {name}
              </dt>
              <dd>{role}</dd>
            </div>
          ))}
        </dl>
      </InfoSection>
    </InfoPage>
  );
}
