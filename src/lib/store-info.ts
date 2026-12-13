// Дані магазину в одному місці: футер, регламент і політика приватності
export const STORE = {
  name: "Next Furniture",
  address: "ul. Meblowa 12, 00-001 Warszawa",
  street: "ul. Meblowa 12",
  city: "00-001 Warszawa",
  email: "kontakt@next-furniture.pl",
  phone: "+48 123 456 789",
  phoneHref: "+48123456789",
  // Години роботи салону й телефону (приклад, як і адреса)
  hours: [
    { days: "Poniedziałek–piątek", time: "9:00–18:00" },
    { days: "Sobota", time: "10:00–14:00" },
  ],
  legalUpdatedAt: "13 grudnia 2026 r.",
  demoNotice:
    "Next Furniture to projekt dyplomowy. Dane firmy są przykładowe, a płatności działają w trybie testowym Stripe — żadne pieniądze nie są pobierane.",
} as const;
