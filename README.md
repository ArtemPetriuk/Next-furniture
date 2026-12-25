# Next Furniture

Sklep internetowy z meblami z asystentem AI, płatnościami Stripe i panelem administratora.
Projekt dyplomowy: Next.js 14 (App Router), TypeScript, Prisma i PostgreSQL.

**Demo:** https://next-furniture-delta.vercel.app

> Sklep jest projektem demonstracyjnym. Płatności działają w trybie testowym Stripe,
> więc żadne pieniądze nie są pobierane, a zamówienia nie są realizowane.

![Strona główna](docs/screenshots/home.jpg)

## Funkcje

### Sklep

- Katalog: 43 produkty w 8 kategoriach, ponad 100 wariantów (rozmiar, wersja) z osobnymi cenami i stanem magazynowym.
- Kolory z własnymi zdjęciami, galeria ujęć i dodatki do produktu (np. wymiana obicia, poduszki).
- Filtry: cena, kategoria główna (dom / meble komercyjne), pomieszczenia i strefy (biuro, kawiarnia, hotel); sortowanie i paginacja.
- Wyszukiwarka produktów, ulubione, podobne produkty na stronie produktu.
- Opinie z oceną 1–5. Wystawić je może tylko klient, który kupił produkt; takie opinie mają oznaczenie „Zakup potwierdzony”.

### Koszyk i zamówienia

- Koszyk dla gości i zalogowanych; po zalogowaniu obowiązuje koszyk przypisany do konta.
- Trzy sposoby dostawy: kurier (darmowy od 2000 zł), dostawa z wniesieniem, odbiór osobisty. Do tego opcjonalny montaż.
- Płatność przez Stripe Checkout: karta, BLIK, Klarna.
- Towar jest rezerwowany na czas płatności (30 minut). Nieopłacone zamówienie anuluje się samo, a towar wraca do magazynu.
- Webhook Stripe potwierdza płatność i zmienia status zamówienia.
- E-maile: po złożeniu zamówienia (z linkiem do płatności) i po jego opłaceniu.
- Każde zamówienie zapisuje kopię pozycji i cen, więc późniejsza zmiana cen nie zmienia historii.

### Konto użytkownika

- Rejestracja i logowanie e-mailem albo przez Google (NextAuth).
- Profil z danymi do dostawy i historią zamówień.
- Zmiana hasła i „Nie pamiętasz hasła?” z kodem wysyłanym e-mailem.

### Asystent AI

![Asystent AI](docs/screenshots/ai-chat.jpg)

Czat (CopilotKit + OpenAI gpt-6-luna) pomaga w zakupach poleceniami w języku naturalnym. Potrafi:

- wyszukać meble według kategorii, ceny i dostępności;
- pokazać szczegóły produktu, warianty i kolory;
- dodać produkt do koszyka, zmienić ilość, usunąć pozycję i pokazać koszyk;
- skompletować meble do pokoju w podanym budżecie i dodać cały zestaw do koszyka;
- pokazać zalogowanemu klientowi status jego zamówień i zwrotów;
- dodać produkt do ulubionych;
- przejść na wybraną stronę sklepu.

Gdy model jest niedostępny, bot przeprasza i podaje kontakt do sklepu.

### Panel administratora

![Panel administratora](docs/screenshots/admin-dashboard.jpg)

- Panel ze statystykami: przychód, liczba zamówień, średnia wartość zamówienia, wykres miesięczny, najlepiej sprzedające się produkty i kończące się warianty (okres: 30 dni / 12 miesięcy / cały okres).
- Magazyn: edycja stanów i cen wariantów.
- Zamówienia: wyszukiwanie, filtrowanie po statusie, zmiana statusu (anulowanie zwraca towar do magazynu).
- Dodawanie i edycja produktów, moderacja opinii.
- Wszystkie akcje administratora sprawdzają rolę `ADMIN` po stronie serwera.

### SEO i strony informacyjne

- Metadane i Open Graph dla produktów i kategorii, dane strukturalne schema.org `Product`.
- `sitemap.xml` i `robots.txt` generowane przez Next.js.
- Regulamin i polityka prywatności.

<table>
  <tr>
    <td><img src="docs/screenshots/product.jpg" alt="Strona produktu"></td>
    <td><img src="docs/screenshots/checkout.jpg" alt="Składanie zamówienia"></td>
  </tr>
  <tr>
    <td align="center">Strona produktu</td>
    <td align="center">Składanie zamówienia</td>
  </tr>
</table>

## Technologie

| Obszar | Technologia |
|---|---|
| Framework | Next.js 14 (App Router, Server Components, Server Actions), React 18, TypeScript |
| Baza danych | PostgreSQL (Neon), Prisma ORM |
| Autoryzacja | NextAuth.js (e-mail i hasło, Google), bcrypt |
| Płatności | Stripe Checkout + webhook |
| AI | CopilotKit, OpenAI gpt-6-luna |
| Stan po stronie klienta | Zustand |
| Formularze i walidacja | React Hook Form, Zod (te same schematy w przeglądarce i na serwerze) |
| UI | Tailwind CSS, shadcn/ui (Radix UI), lucide-react |
| E-mail | Nodemailer (Gmail SMTP), szablony w React; Resend jako kanał zapasowy |
| Testy | Vitest (testy jednostkowe), Playwright (testy E2E) |
| Hosting | Vercel |

## Struktura projektu

```
prisma/
  schema.prisma        model danych
  seed.ts              dane startowe (kategorie, produkty, warianty, konta testowe)
  seed-reviews.ts      przykładowe opinie
src/
  app/
    (root)/            sklep: strona główna, kategorie, produkt, profil, ulubione, panel admina
    (checkout)/        składanie zamówienia i strona po płatności
    actions/           Server Actions panelu administratora
    api/               koszyk, zamówienia, webhook Stripe, autoryzacja, asystent AI
  components/
    shared/            komponenty sklepu (koszyk, filtry, formularze, czat AI, panel admina)
    email/             szablony e-maili
    ui/                komponenty bazowe shadcn/ui
  lib/                 logika: ceny, dostawa, stan magazynu, statusy zamówień, SEO, e-mail
    __tests__/         testy jednostkowe logiki
e2e/                   testy E2E (Playwright)
```

## Uruchomienie lokalne

Wymagania: Node.js 20, baza PostgreSQL, konto Stripe (tryb testowy), klucz OpenAI.

```bash
npm install
cp .env.example .env      # uzupełnij wartości, patrz tabela niżej
npx prisma db push        # tworzy tabele
npm run prisma:seed       # kategorie, produkty i konta testowe
npm run seed:reviews      # opcjonalnie: przykładowe opinie
npm run dev               # http://localhost:3000
```

### Zmienne środowiskowe

| Zmienna | Do czego służy |
|---|---|
| `DATABASE_URL` | adres bazy PostgreSQL |
| `NEXTAUTH_URL` | adres aplikacji, np. `http://localhost:3000` (też w linkach Stripe) |
| `NEXTAUTH_SECRET` | losowy klucz do podpisywania sesji |
| `SITE_URL` | opcjonalnie: główny adres strony dla SEO i e-maili |
| `NEXT_PUBLIC_API_URL` | ścieżka API dla klienta, zwykle `/api` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | logowanie przez Google |
| `STRIPE_SECRET_KEY` | klucz Stripe (`sk_test_…`) |
| `STRIPE_WEBHOOK_SECRET` | sekret webhooka Stripe (`whsec_…`) |
| `OPENAI_API_KEY` | asystent AI |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD` | wysyłka e-maili przez Gmail (hasło aplikacji Google) |
| `RESEND_API_KEY` | opcjonalnie: zapasowa wysyłka przez Resend (tylko do testów) |
| `SEED_ADMIN_PASSWORD` | hasło konta administratora tworzonego przez `prisma:seed`; puste = losowe, wypisane w konsoli |

### Płatności testowe

Żeby webhook działał lokalnie, przekieruj zdarzenia Stripe przez [Stripe CLI](https://docs.stripe.com/stripe-cli):

```bash
stripe listen --forward-to localhost:3000/api/webhook
```

Do płatności użyj testowej karty `4242 4242 4242 4242`, dowolnej przyszłej daty ważności i dowolnego CVC.

## Skrypty

| Polecenie | Opis |
|---|---|
| `npm run dev` | serwer deweloperski |
| `npm run build` | `prisma generate` + build produkcyjny (z kontrolą TypeScript i ESLint) |
| `npm run start` | uruchomienie zbudowanej aplikacji |
| `npm run lint` | ESLint |
| `npm test` | testy jednostkowe (Vitest) |
| `npm run test:e2e` | testy E2E (Playwright); uruchamia `npm run dev`, jeśli serwer nie działa |
| `npm run prisma:seed` | dane startowe (usuwa istniejące dane) |
| `npm run seed:reviews` | przykładowe opinie |
| `npm run prisma:studio` | podgląd bazy w przeglądarce |

## Testy

**Jednostkowe** (`npm test`, ok. 2 s): 69 testów czystej logiki, od której zależą pieniądze i stan magazynu:

- ceny dostawy i próg darmowej dostawy (liczony od wartości mebli, bez montażu);
- zapis zamówienia i odczyt starych zamówień (montaż i korekty odtworzone z różnicy kwot);
- zwroty: 14 dni od doręczenia, zwrot kosztów dostawy tylko przy zwrocie całości i najwyżej do ceny kuriera, bez montażu, bez podwójnego zwrotu tych samych sztuk;
- kontrola stanów magazynowych w koszyku i zamówieniu;
- paginacja, parsowanie adresów URL, sortowanie po cenie, zasady haseł.

**E2E** (`npm run test:e2e`, ok. 3 min): scenariusze klienta w Chromium, na komputerze (1440 px) i na telefonie (Pixel 7):

- strona główna → karta produktu (nagłówek, okruszki, przycisk zakupu);
- wyszukiwarka: wyniki i pusty stan; strona 404;
- dodanie do koszyka: klient zostaje na stronie produktu, otwiera się koszyk, produkt można usunąć;
- checkout: koszt dostawy zmienia się zgodnie z wybraną metodą (kurier, wniesienie, odbiór osobisty).

Testy E2E nie składają zamówień, a koszyk gościa usuwają po sobie. Inny adres serwera: `E2E_BASE_URL=https://… npm run test:e2e`. Pierwsze uruchomienie wymaga przeglądarki: `npx playwright install chromium`.

## Autor

Artem Petriuk, projekt dyplomowy, 2026.
