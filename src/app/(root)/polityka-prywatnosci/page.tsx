import type { Metadata } from "next";
import { LegalPage, type LegalSection } from "@/components/shared/legal-page";
import { STORE } from "@/lib/store-info";

export const metadata: Metadata = {
  title: "Polityka prywatności",
  description: `Jak ${STORE.name} przetwarza dane osobowe i jakich plików cookies używa.`,
};

const processors = [
  ["Stripe", "obsługa płatności (karta, BLIK, Link, Klarna)"],
  ["Google", "logowanie kontem Google, mapa w stopce strony"],
  ["OpenAI", "odpowiedzi asystenta zakupowego w czacie"],
  ["Vercel", "hosting strony"],
  ["Neon", "baza danych"],
  ["Google (Gmail) / Resend", "wysyłka e-maili o zamówieniach i kodów"],
];

const cookies = [
  ["next-auth.session-token", "utrzymanie zalogowania", "do 30 dni"],
  ["next-auth.csrf-token", "ochrona formularza logowania", "sesja"],
  ["next-auth.callback-url", "powrót na stronę po zalogowaniu", "sesja"],
  ["cartToken", "zapamiętanie koszyka", "do 7 dni"],
];

const sections: LegalSection[] = [
  {
    id: "administrator",
    title: "Administrator danych",
    content: (
      <p>
        Administratorem danych osobowych jest {STORE.name}, {STORE.address}. W
        sprawach danych osobowych prosimy pisać na adres{" "}
        <a href={`mailto:${STORE.email}`}>{STORE.email}</a>.
      </p>
    ),
  },
  {
    id: "jakie-dane",
    title: "Jakie dane zbieramy",
    content: (
      <ul>
        <li>
          <strong>Konto:</strong> imię i nazwisko, e-mail, hasło (przechowywane
          wyłącznie w postaci zaszyfrowanej), opcjonalnie telefon i adres.
        </li>
        <li>
          <strong>Zamówienia:</strong> imię i nazwisko, e-mail, telefon, adres
          dostawy, komentarz, zamówione produkty i kwota.
        </li>
        <li>
          <strong>Aktywność w sklepie:</strong> zawartość koszyka, ulubione
          produkty i wystawione opinie.
        </li>
        <li>
          <strong>Czat z asystentem:</strong> treść wiadomości wysłanych w
          czacie.
        </li>
      </ul>
    ),
  },
  {
    id: "cele",
    title: "Cele i podstawy przetwarzania",
    content: (
      <ul>
        <li>
          Realizacja zamówień, prowadzenie konta i obsługa reklamacji (art. 6
          ust. 1 lit. b RODO).
        </li>
        <li>
          Wystawianie dokumentów sprzedaży i prowadzenie księgowości (art. 6
          ust. 1 lit. c RODO).
        </li>
        <li>
          Odpowiedzi asystenta w czacie, publikacja opinii, ochrona przed
          nadużyciami i dochodzenie roszczeń, czyli nasz prawnie uzasadniony
          interes (art. 6 ust. 1 lit. f RODO).
        </li>
      </ul>
    ),
  },
  {
    id: "odbiorcy",
    title: "Komu przekazujemy dane",
    content: (
      <>
        <p>
          Dane powierzamy dostawcom usług, bez których sklep nie mógłby działać:
        </p>
        <div className="overflow-x-auto">
          <table>
            <thead>
              <tr>
                <th>Dostawca</th>
                <th>Cel</th>
              </tr>
            </thead>
            <tbody>
              {processors.map(([name, purpose]) => (
                <tr key={name}>
                  <td className="font-semibold text-gray-800">{name}</td>
                  <td>{purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          Część z tych firm przetwarza dane w Stanach Zjednoczonych. Przekazanie
          odbywa się na podstawie standardowych klauzul umownych lub programu
          EU-US Data Privacy Framework.
        </p>
        <p>
          Nie sprzedajemy danych i nie udostępniamy ich w celach reklamowych.
        </p>
      </>
    ),
  },
  {
    id: "okres",
    title: "Jak długo przechowujemy dane",
    content: (
      <ul>
        <li>Dane konta przechowujemy do czasu jego usunięcia.</li>
        <li>
          Dane zamówień przechowujemy przez 5 lat od końca roku, w którym
          złożono zamówienie, ze względu na przepisy podatkowe.
        </li>
        <li>
          Opinie przechowujemy, dopóki są opublikowane, a koszyk do 7 dni od
          ostatniej wizyty.
        </li>
      </ul>
    ),
  },
  {
    id: "prawa",
    title: "Twoje prawa",
    content: (
      <>
        <p>Masz prawo do:</p>
        <ul>
          <li>dostępu do swoich danych i otrzymania ich kopii;</li>
          <li>sprostowania i usunięcia danych;</li>
          <li>ograniczenia przetwarzania i przeniesienia danych;</li>
          <li>
            sprzeciwu wobec przetwarzania opartego na uzasadnionym interesie.
          </li>
        </ul>
        <p>
          Aby skorzystać z tych praw, napisz na{" "}
          <a href={`mailto:${STORE.email}`}>{STORE.email}</a>. Możesz też złożyć
          skargę do Prezesa Urzędu Ochrony Danych Osobowych.
        </p>
        <p>
          Podanie danych jest dobrowolne, ale bez danych do dostawy nie możemy
          zrealizować zamówienia.
        </p>
      </>
    ),
  },
  {
    id: "cookies",
    title: "Pliki cookies",
    content: (
      <>
        <p>
          Sklep używa wyłącznie niezbędnych plików cookies. Nie stosujemy
          cookies reklamowych ani analitycznych, dlatego nie prosimy o zgodę na
          ich zapisanie.
        </p>
        <div className="overflow-x-auto">
          <table>
            <thead>
              <tr>
                <th>Nazwa</th>
                <th>Cel</th>
                <th>Ważność</th>
              </tr>
            </thead>
            <tbody>
              {cookies.map(([name, purpose, lifetime]) => (
                <tr key={name}>
                  <td>
                    <code>{name}</code>
                  </td>
                  <td>{purpose}</td>
                  <td className="whitespace-nowrap">{lifetime}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          Mapa Google w stopce strony może zapisywać własne pliki cookies
          Google. Cookies można w każdej chwili usunąć w ustawieniach
          przeglądarki. Bez nich nie zadziała logowanie i koszyk.
        </p>
      </>
    ),
  },
  {
    id: "zmiany",
    title: "Zmiany polityki",
    content: (
      <p>
        O zmianach polityki prywatności informujemy na tej stronie. Data
        ostatniej zmiany znajduje się na górze dokumentu.
      </p>
    ),
  },
];

export default function PrivacyPolicyPage() {
  return (
    <LegalPage
      title="Polityka prywatności"
      updatedAt={STORE.legalUpdatedAt}
      intro={STORE.demoNotice}
      sections={sections}
      related={{ href: "/regulamin", label: "Regulamin sklepu" }}
    />
  );
}
