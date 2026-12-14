import { DELIVERY_OPTIONS } from "./delivery";
import { PAYMENT_WINDOW_MINUTES } from "./order-status";
import { MONTAGE_PRICE, formatPLN } from "./order-summary";
import { RETURN_WINDOW_DAYS } from "./returns";
import { STORE } from "./store-info";

/**
 * Питання й відповіді в одному місці: сторінка /faq, розмітка FAQPage для
 * Google і інструкції AI-асистента. Тож бот відповідає те саме, що й сайт.
 */

const { COURIER, CARRY_IN, PICKUP } = DELIVERY_OPTIONS;

export type FaqQuestion = {
  q: string;
  /** Звичайний текст: з нього ж будується FAQPage для Google */
  a: string;
  link?: { href: string; label: string };
};

export const FAQ_GROUPS: { title: string; questions: FaqQuestion[] }[] = [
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
        q: "Dokąd dostarczacie meble?",
        a: "Na terenie całej Polski. Nie wysyłamy mebli za granicę.",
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
        a: "To czat w prawym dolnym rogu strony. Pomoże znaleźć meble, porównać ceny i warianty, sprawdzić dostępność i dodać produkt do koszyka. Dobierze też zestaw mebli do pokoju w Twoim budżecie, a po zalogowaniu pokaże status Twoich zamówień i zwrotów. Wiążące są informacje na stronie produktu.",
      },
    ],
  },
];
