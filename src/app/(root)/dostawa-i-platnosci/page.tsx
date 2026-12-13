import type { Metadata } from "next";
import Link from "next/link";
import {
  DemoNote,
  InfoPage,
  InfoSection,
  Steps,
} from "@/components/shared/info-page";
import { DELIVERY_METHOD_IDS, DELIVERY_OPTIONS } from "@/lib/delivery";
import { MONTAGE_PRICE, formatPLN } from "@/lib/order-summary";
import { PAYMENT_WINDOW_MINUTES } from "@/lib/order-status";
import { STORE } from "@/lib/store-info";

export const metadata: Metadata = {
  title: "Dostawa i płatności",
  description: `Koszt i czas dostawy mebli, montaż oraz metody płatności w sklepie ${STORE.name}.`,
  alternates: { canonical: "/dostawa-i-platnosci" },
};

export default function DeliveryPage() {
  return (
    <InfoPage
      href="/dostawa-i-platnosci"
      title="Dostawa i płatności"
      lead="Dostarczamy meble na terenie całej Polski. Sposób dostawy i montaż wybierasz w koszyku, a cenę widzisz przed zapłatą."
    >
      <InfoSection id="dostawa" title="Sposoby dostawy">
        <div className="overflow-x-auto rounded-2xl border border-gray-100">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="bg-gray-50 text-gray-500">
              <tr>
                <th scope="col" className="px-4 py-3 font-bold">
                  Sposób
                </th>
                <th scope="col" className="px-4 py-3 font-bold">
                  Szczegóły
                </th>
                <th scope="col" className="px-4 py-3 text-right font-bold">
                  Cena
                </th>
              </tr>
            </thead>
            <tbody>
              {DELIVERY_METHOD_IDS.map((id) => {
                const option = DELIVERY_OPTIONS[id];
                return (
                  <tr key={id} className="border-t border-gray-100 align-top">
                    <th
                      scope="row"
                      className="px-4 py-3 font-bold text-gray-900"
                    >
                      {option.label}
                    </th>
                    <td className="px-4 py-3">{option.description}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <span className="font-bold text-gray-900">
                        {option.price === 0
                          ? "Bezpłatnie"
                          : formatPLN(option.price)}
                      </span>
                      {option.freeFrom !== undefined && (
                        <span className="block text-xs text-green-700">
                          gratis od {formatPLN(option.freeFrom)}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p>
          Do progu darmowej dostawy liczy się wartość mebli razem z dodatkami,
          bez usługi montażu. Termin dostawy lub odbioru uzgadniamy
          telefonicznie po zaksięgowaniu płatności.
        </p>
      </InfoSection>

      <InfoSection id="montaz" title="Montaż">
        <p>
          Za {formatPLN(MONTAGE_PRICE)} za całe zamówienie nasi fachowcy złożą
          meble w dniu dostawy i zabiorą opakowania. Montaż zaznaczasz w
          koszyku. Nie jest dostępny przy odbiorze osobistym.
        </p>
      </InfoSection>

      <InfoSection id="platnosci" title="Płatności">
        <ul>
          <li>
            Płacisz kartą, BLIK-iem, przez Link lub Klarną. Płatności obsługuje
            Stripe, a sklep nie widzi ani nie przechowuje danych karty.
          </li>
          <li>
            Na opłacenie zamówienia masz {PAYMENT_WINDOW_MINUTES} minut. Do tego
            czasu meble są zarezerwowane dla Ciebie. Nieopłacone zamówienie
            anulujemy automatycznie.
          </li>
          <li>Ceny w sklepie są cenami brutto (z VAT).</li>
        </ul>
        <DemoNote>{STORE.demoNotice}</DemoNote>
      </InfoSection>

      <InfoSection id="po-zamowieniu" title="Co dzieje się po zamówieniu">
        <Steps
          items={[
            {
              title: "Płatność i potwierdzenie",
              text: "Po opłaceniu zamówienie dostaje status „Opłacone”, a na Twój e-mail przychodzi potwierdzenie z listą produktów.",
            },
            {
              title: "Ustalenie terminu",
              text: "Dzwonimy, żeby umówić dzień dostawy albo odbioru w salonie.",
            },
            {
              title: "Dostawa",
              text: (
                <>
                  Po dostawie zamówienie ma status „Dostarczone”. Od tego dnia
                  liczy się 14 dni na{" "}
                  <Link href="/zwroty-i-reklamacje">
                    zwrot bez podania przyczyny
                  </Link>
                  .
                </>
              ),
            },
          ]}
        />
        <p>
          Status każdego zamówienia sprawdzisz w profilu, w zakładce z historią
          zamówień. Szczegółowe zasady opisuje{" "}
          <Link href="/regulamin#dostawa-montaz">regulamin</Link>.
        </p>
      </InfoSection>
    </InfoPage>
  );
}
