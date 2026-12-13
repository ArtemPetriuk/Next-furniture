import type { Metadata } from "next";
import Link from "next/link";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { DemoNote, InfoPage, InfoSection } from "@/components/shared/info-page";
import { OpenAssistantButton } from "@/components/shared/open-assistant-button";
import { STORE } from "@/lib/store-info";

export const metadata: Metadata = {
  title: "Kontakt",
  description: `Telefon, e-mail, adres salonu i godziny pracy sklepu ${STORE.name}.`,
  alternates: { canonical: "/kontakt" },
};

const CHANNELS = [
  {
    icon: Phone,
    title: "Telefon",
    value: STORE.phone,
    href: `tel:${STORE.phoneHref}`,
    note: "Ustalenie terminu dostawy, pytania o zamówienie",
  },
  {
    icon: Mail,
    title: "E-mail",
    value: STORE.email,
    href: `mailto:${STORE.email}`,
    note: "Reklamacje i zwroty zamówień złożonych bez konta",
  },
  {
    icon: MapPin,
    title: "Salon i odbiór osobisty",
    value: (
      <>
        {STORE.street}
        <br />
        {STORE.city}
      </>
    ),
    note: "Obejrzysz meble na żywo i odbierzesz zamówienie",
  },
];

export default function ContactPage() {
  return (
    <InfoPage
      href="/kontakt"
      title="Kontakt"
      lead="Zadzwoń, napisz albo odwiedź nasz salon. Na e-maile odpowiadamy w dni robocze."
    >
      <ul className="grid gap-4 sm:grid-cols-2">
        {CHANNELS.map(({ icon: Icon, title, value, href, note }) => (
          <li
            key={title}
            className="flex gap-4 rounded-2xl border border-gray-100 p-5"
          >
            <Icon
              size={22}
              strokeWidth={1.75}
              aria-hidden
              className="mt-0.5 shrink-0 text-primary"
            />
            <div>
              <p className="text-sm text-gray-500">{title}</p>
              {href ? (
                <a
                  href={href}
                  className="text-lg font-bold text-gray-900 transition-colors hover:text-primary"
                >
                  {value}
                </a>
              ) : (
                <p className="text-lg font-bold text-gray-900">{value}</p>
              )}
              <p className="mt-1 text-sm text-gray-500">{note}</p>
            </div>
          </li>
        ))}

        <li className="flex gap-4 rounded-2xl border border-gray-100 p-5">
          <Clock
            size={22}
            strokeWidth={1.75}
            aria-hidden
            className="mt-0.5 shrink-0 text-primary"
          />
          <div className="flex-1">
            <p className="text-sm text-gray-500">Godziny pracy</p>
            <dl className="mt-1 space-y-1">
              {STORE.hours.map(({ days, time }) => (
                <div key={days} className="flex justify-between gap-4">
                  <dt className="text-gray-600">{days}</dt>
                  <dd className="whitespace-nowrap font-bold tabular-nums text-gray-900">
                    {time}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-1 text-sm text-gray-500">
              Niedziele i święta: zamknięte
            </p>
          </div>
        </li>
      </ul>

      <InfoSection id="szybciej" title="Szybciej bez czekania">
        <ul>
          <li>
            Zwrot zgłosisz sam w <Link href="/profile">profilu</Link>, przy
            zamówieniu, które chcesz zwrócić.
          </li>
          <li>
            Odpowiedzi o dostawę, płatności i zwroty znajdziesz w{" "}
            <Link href="/faq">częstych pytaniach</Link>.
          </li>
          <li>
            Doradca AI odpowie od razu, o każdej porze: pomoże dobrać meble i
            sprawdzi ich dostępność.
          </li>
        </ul>
        <OpenAssistantButton className="mt-2 border-gray-200" />
      </InfoSection>

      <DemoNote>{STORE.demoNotice}</DemoNote>
    </InfoPage>
  );
}
