// Сторінки розділу «Pomoc»: футер, навігація між ними і sitemap
export const HELP_PAGES = [
  { href: "/dostawa-i-platnosci", label: "Dostawa i płatności" },
  { href: "/zwroty-i-reklamacje", label: "Zwroty i reklamacje" },
  { href: "/faq", label: "Częste pytania" },
  { href: "/kontakt", label: "Kontakt" },
  { href: "/o-nas", label: "O nas" },
] as const;

export type HelpPageHref = (typeof HELP_PAGES)[number]["href"];
