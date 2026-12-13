import type { Metadata } from "next";
import Link from "next/link";
import { InfoPage, InfoSection, Steps } from "@/components/shared/info-page";
import { RETURN_STATUS, RETURN_WINDOW_DAYS } from "@/lib/returns";
import { STORE } from "@/lib/store-info";

export const metadata: Metadata = {
  title: "Zwroty i reklamacje",
  description: `Jak zwrócić meble w ciągu ${RETURN_WINDOW_DAYS} dni i jak złożyć reklamację w sklepie ${STORE.name}.`,
  alternates: { canonical: "/zwroty-i-reklamacje" },
};

export default function ReturnsPage() {
  return (
    <InfoPage
      href="/zwroty-i-reklamacje"
      title="Zwroty i reklamacje"
      lead={`Masz ${RETURN_WINDOW_DAYS} dni na zwrot mebli bez podania przyczyny. Zwrot zgłosisz w profilu, a pieniądze oddamy tą samą metodą, którą zapłacono.`}
    >
      <InfoSection id="zwrot" title="Jak zwrócić meble">
        <Steps
          items={[
            {
              title: "Zgłoś zwrot",
              text: (
                <>
                  W ciągu {RETURN_WINDOW_DAYS} dni od dostawy otwórz{" "}
                  <Link href="/profile">profil</Link>, znajdź zamówienie i
                  wybierz „Zwróć produkty”. Możesz zwrócić całe zamówienie albo
                  tylko część mebli. Zgłoszenie ma status „
                  {RETURN_STATUS.REQUESTED.label}”.
                </>
              ),
            },
            {
              title: "Poczekaj na akceptację",
              text: `Sprawdzamy zgłoszenie i odpisujemy e-mailem. Status zmienia się na „${RETURN_STATUS.ACCEPTED.label}”.`,
            },
            {
              title: "Odeślij meble",
              text: `Odeślij meble w ciągu ${RETURN_WINDOW_DAYS} dni od zgłoszenia. Koszt odesłania pokrywasz Ty. Gdy meble do nas dotrą, status zmieni się na „${RETURN_STATUS.RECEIVED.label}”.`,
            },
            {
              title: "Odbierz pieniądze",
              text: `Zwracamy pieniądze tą samą metodą, którą zapłacono. Status zmienia się na „${RETURN_STATUS.REFUNDED.label}”, a środki zwykle są na koncie w ciągu kilku dni roboczych.`,
            },
          ]}
        />
        <p>
          Zamówienie złożone bez konta zwrócisz, wysyłając wiadomość na{" "}
          <a href={`mailto:${STORE.email}`}>{STORE.email}</a> z numerem
          zamówienia i listą mebli do zwrotu.
        </p>
      </InfoSection>

      <InfoSection id="ile-zwracamy" title="Ile pieniędzy zwracamy">
        <ul>
          <li>Pełną cenę zwracanych mebli razem z wybranymi dodatkami.</li>
          <li>
            Koszt dostawy, do wysokości najtańszej zwykłej dostawy, gdy zwracasz
            całe zamówienie.
          </li>
          <li>Usługi montażu, która została już wykonana, nie zwracamy.</li>
        </ul>
        <p>
          Zwrot nie dotyczy mebli wykonanych według Twojej specyfikacji. Jeśli
          meble były używane dłużej, niż trzeba, żeby je obejrzeć i sprawdzić,
          możemy potrącić kwotę odpowiadającą utracie ich wartości.
        </p>
      </InfoSection>

      <InfoSection id="reklamacje" title="Reklamacje">
        <p>
          Odpowiadamy za wady mebli, które ujawnią się w ciągu 2 lat od dostawy.
          Napisz na <a href={`mailto:${STORE.email}`}>{STORE.email}</a> i podaj
          numer zamówienia, opis wady oraz, jeśli możesz, zdjęcia.
        </p>
        <p>
          Odpowiadamy w ciągu 14 dni. Możesz żądać naprawy albo wymiany mebli, a
          w sytuacjach opisanych w ustawie także obniżenia ceny lub odstąpienia
          od umowy.
        </p>
        <p>
          Uszkodzenia z transportu najlepiej opisać w protokole przy kurierze,
          ale nie jest to warunek reklamacji. Pełne zasady znajdziesz w{" "}
          <Link href="/regulamin#reklamacje">regulaminie</Link>.
        </p>
      </InfoSection>
    </InfoPage>
  );
}
