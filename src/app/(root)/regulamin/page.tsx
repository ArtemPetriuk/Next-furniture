import type { Metadata } from "next";
import { LegalPage, type LegalSection } from "@/components/shared/legal-page";
import { MONTAGE_PRICE, formatPLN } from "@/lib/order-summary";
import { DELIVERY_METHOD_IDS, DELIVERY_OPTIONS } from "@/lib/delivery";
import { PAYMENT_WINDOW_MINUTES } from "@/lib/order-status";
import { STORE } from "@/lib/store-info";

export const metadata: Metadata = {
  title: "Regulamin",
  description: `Regulamin sklepu internetowego ${STORE.name}: zamówienia, płatności, dostawa, zwroty i reklamacje.`,
};

const sections: LegalSection[] = [
  {
    id: "postanowienia-ogolne",
    title: "Postanowienia ogólne",
    content: (
      <>
        <p>
          Regulamin określa zasady korzystania ze sklepu internetowego{" "}
          {STORE.name} oraz zawierania umów sprzedaży mebli i usług dodatkowych
          na odległość.
        </p>
        <p>
          Sprzedawcą jest {STORE.name}, {STORE.address}. Kontakt:{" "}
          <a href={`mailto:${STORE.email}`}>{STORE.email}</a>, tel.{" "}
          <a href={`tel:${STORE.phoneHref}`}>{STORE.phone}</a>.
        </p>
        <p>
          Do korzystania ze sklepu wystarczy aktualna przeglądarka internetowa z
          włączoną obsługą JavaScript i plików cookies.
        </p>
      </>
    ),
  },
  {
    id: "konto",
    title: "Konto klienta",
    content: (
      <>
        <p>
          Zakupy można zrobić bez konta. Konto pozwala zapisać dane do dostawy,
          przeglądać historię zamówień, dodawać produkty do ulubionych i
          wystawiać opinie.
        </p>
        <p>
          Konto zakłada się, podając imię i nazwisko, adres e-mail i hasło, albo
          logując się kontem Google. Przy rejestracji hasłem adres trzeba
          potwierdzić kodem wysłanym na e-mail. Klient odpowiada za poufność swojego hasła.
          Hasło można zmienić w profilu po potwierdzeniu kodem wysłanym na
          e-mail.
        </p>
      </>
    ),
  },
  {
    id: "zamowienia",
    title: "Składanie zamówień",
    content: (
      <>
        <p>Aby złożyć zamówienie, należy:</p>
        <ol>
          <li>wybrać produkt, jego wariant i ewentualne dodatki;</li>
          <li>dodać produkt do koszyka i przejść do kasy;</li>
          <li>podać dane kontaktowe i adres dostawy;</li>
          <li>
            kliknąć „Potwierdź zamówienie”, a następnie opłacić zamówienie na
            stronie operatora płatności.
          </li>
        </ol>
        <p>
          Po złożeniu zamówienia klient otrzymuje e-mail z jego podsumowaniem.
          Umowa sprzedaży zostaje zawarta z chwilą otrzymania płatności, o czym
          informujemy osobnym e-mailem.
        </p>
        <p>
          Sklep na bieżąco sprawdza stan magazynu. Produktów, których nie ma w
          magazynie, nie można zamówić.
        </p>
      </>
    ),
  },
  {
    id: "ceny-platnosci",
    title: "Ceny i płatności",
    content: (
      <>
        <p>
          Ceny podane są w złotych polskich i są cenami brutto (zawierają
          podatek VAT). Cena wiąże w chwili złożenia zamówienia.
        </p>
        <p>
          Płatności obsługuje Stripe. Dostępne metody to karta płatnicza, BLIK,
          Link i Klarna. Sklep nie przechowuje danych kart płatniczych.
        </p>
        <p>
          Na opłacenie zamówienia jest {PAYMENT_WINDOW_MINUTES} minut. Po tym
          czasie nieopłacone zamówienie jest automatycznie anulowane, a
          zarezerwowane produkty wracają do sprzedaży.
        </p>
      </>
    ),
  },
  {
    id: "dostawa-montaz",
    title: "Dostawa i montaż",
    content: (
      <>
        <p>
          Dostarczamy meble na terenie Polski. Sposób dostawy klient wybiera
          przy składaniu zamówienia:
        </p>
        <ul>
          {DELIVERY_METHOD_IDS.map((id) => {
            const option = DELIVERY_OPTIONS[id];
            return (
              <li key={id}>
                <strong>{option.label}</strong> — {option.description};{" "}
                {option.price === 0
                  ? "bezpłatnie"
                  : `${formatPLN(option.price)}`}
                {option.freeFrom !== undefined &&
                  `, bezpłatnie przy zamówieniu mebli za co najmniej ${formatPLN(option.freeFrom)}`}
                .
              </li>
            );
          })}
        </ul>
        <p>
          Termin dostawy lub odbioru uzgadniamy z klientem telefonicznie po
          zaksięgowaniu płatności.
        </p>
        <p>
          Za dodatkową opłatą {MONTAGE_PRICE} zł nasi fachowcy zmontują meble w
          dniu dostawy i zabiorą opakowania. Usługę montażu wybiera się w
          koszyku; nie jest dostępna przy odbiorze osobistym.
        </p>
        <p>
          Przy odbiorze warto sprawdzić stan przesyłki. Uszkodzenia powstałe w
          transporcie najlepiej opisać w protokole przy kurierze. Nie jest to
          jednak warunek złożenia reklamacji.
        </p>
      </>
    ),
  },
  {
    id: "odstapienie",
    title: "Prawo odstąpienia od umowy",
    content: (
      <>
        <p>
          Konsument może odstąpić od umowy bez podania przyczyny w ciągu 14 dni
          od dnia otrzymania mebli (art. 27 ustawy z dnia 30 maja 2014 r. o
          prawach konsumenta). Termin liczymy od dnia, w którym zamówienie ma
          status „Dostarczone”. Zwrot najwygodniej zgłosić w profilu (Moje
          zamówienia → Zwróć produkty) — można wybrać część produktów. Można też
          wysłać oświadczenie na adres{" "}
          <a href={`mailto:${STORE.email}`}>{STORE.email}</a> przed upływem tego
          terminu.
        </p>
        <p>
          Konsument odsyła meble w ciągu 14 dni od odstąpienia. Zwracamy
          wszystkie płatności, w tym koszt najtańszej dostawy (przy zwrocie
          całego zamówienia), w ciągu 14 dni od otrzymania oświadczenia, tą samą
          metodą płatności. Możemy wstrzymać
          zwrot do chwili otrzymania mebli lub dowodu ich odesłania.
        </p>
        <p>
          Bezpośredni koszt odesłania mebli ponosi konsument. Odpowiada on też
          za zmniejszenie wartości mebli, jeśli korzystał z nich w sposób
          wykraczający poza sprawdzenie ich charakteru i funkcjonowania.
        </p>
        <p>
          Prawo odstąpienia nie przysługuje w przypadku mebli wykonanych według
          specyfikacji konsumenta (art. 38 ust. 1 pkt 3 ustawy). Usługa montażu
          wykonana w pełni za zgodą konsumenta również nie podlega zwrotowi.
        </p>
      </>
    ),
  },
  {
    id: "reklamacje",
    title: "Reklamacje",
    content: (
      <>
        <p>
          Sprzedawca odpowiada wobec konsumenta za brak zgodności towaru z
          umową, który ujawni się w ciągu 2 lat od dostawy.
        </p>
        <p>
          Reklamację można złożyć e-mailem na adres{" "}
          <a href={`mailto:${STORE.email}`}>{STORE.email}</a>. Prosimy podać
          numer zamówienia, opis wady i, jeśli to możliwe, zdjęcia.
        </p>
        <p>
          Konsument może żądać naprawy lub wymiany mebli, a w przypadkach
          określonych w ustawie także obniżenia ceny lub odstąpienia od umowy.
          Odpowiadamy na reklamację w ciągu 14 dni. Brak odpowiedzi w tym
          terminie oznacza uznanie reklamacji.
        </p>
      </>
    ),
  },
  {
    id: "opinie",
    title: "Opinie o produktach",
    content: (
      <>
        <p>
          Opinie są weryfikowane. Opinię może dodać wyłącznie zalogowany klient,
          który opłacił zamówienie z danym produktem, i tylko jedną dla każdego
          produktu.
        </p>
        <p>
          Opinie nie mogą zawierać treści bezprawnych, obraźliwych ani
          reklamowych. Takie opinie usuwamy.
        </p>
      </>
    ),
  },
  {
    id: "asystent",
    title: "Asystent zakupowy AI",
    content: (
      <>
        <p>
          W sklepie działa czat z asystentem AI, który pomaga znaleźć meble.
          Odpowiedzi asystenta mają charakter informacyjny i mogą zawierać
          błędy.
        </p>
        <p>
          Wiążące są informacje na stronie produktu i w podsumowaniu zamówienia.
          W czacie prosimy nie podawać danych wrażliwych.
        </p>
      </>
    ),
  },
  {
    id: "postanowienia-koncowe",
    title: "Postanowienia końcowe",
    content: (
      <>
        <p>
          W sprawach nieuregulowanych regulaminem stosuje się przepisy prawa
          polskiego, w szczególności Kodeksu cywilnego i ustawy o prawach
          konsumenta.
        </p>
        <p>
          Konsument może skorzystać z pozasądowych sposobów rozwiązywania
          sporów, np. zwrócić się o pomoc do miejskiego lub powiatowego
          rzecznika konsumentów albo do Wojewódzkiego Inspektoratu Inspekcji
          Handlowej.
        </p>
        <p>
          O zmianach regulaminu informujemy na tej stronie. Do zamówień
          złożonych wcześniej stosuje się regulamin obowiązujący w chwili ich
          złożenia.
        </p>
      </>
    ),
  },
];

export default function RegulaminPage() {
  return (
    <LegalPage
      title="Regulamin sklepu"
      updatedAt={STORE.legalUpdatedAt}
      intro={STORE.demoNotice}
      sections={sections}
      related={{
        href: "/polityka-prywatnosci",
        label: "Polityka prywatności",
      }}
    />
  );
}
