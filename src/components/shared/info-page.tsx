import React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Container } from "./container";
import { Breadcrumbs } from "./breadcrumbs";
import { HELP_PAGES, type HelpPageHref } from "@/lib/help-pages";

interface Props {
  /** Адреса сторінки: за нею підсвічується пункт у навігації */
  href: HelpPageHref;
  title: string;
  lead: React.ReactNode;
  children: React.ReactNode;
}

/** Спільний вигляд сторінок розділу «Pomoc». */
export const InfoPage: React.FC<Props> = ({ href, title, lead, children }) => {
  return (
    <Container className="mb-20 mt-6 max-w-[900px] sm:mt-8">
      <Breadcrumbs
        items={[{ name: "Strona główna", href: "/" }, { name: title }]}
        className="mb-4"
      />

      {/* Навігація між сторінками допомоги; на телефоні прокручується */}
      <nav
        aria-label="Pomoc"
        className="-mx-4 mb-5 overflow-x-auto px-4 sm:mx-0 sm:px-0"
      >
        <ul className="flex w-max gap-2">
          {HELP_PAGES.map((page) => {
            const isCurrent = page.href === href;
            return (
              <li key={page.href}>
                <Link
                  href={page.href}
                  aria-current={isCurrent ? "page" : undefined}
                  className={cn(
                    "block whitespace-nowrap rounded-2xl px-4 py-2 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                    isCurrent
                      ? "bg-primary text-white"
                      : "bg-white text-gray-600 hover:text-primary",
                  )}
                >
                  {page.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <article className="rounded-[30px] bg-white p-6 shadow-lg sm:p-10 lg:p-12">
        <header className="mb-8">
          <h1 className="text-3xl font-extrabold text-gray-900 sm:text-4xl">
            {title}
          </h1>
          <p className="mt-3 max-w-[640px] text-lg leading-relaxed text-gray-500">
            {lead}
          </p>
        </header>
        <div className="info-content space-y-10">{children}</div>
      </article>
    </Container>
  );
};

/** Розділ сторінки з заголовком і якорем. */
export const InfoSection: React.FC<{
  id: string;
  title: string;
  children: React.ReactNode;
}> = ({ id, title, children }) => (
  <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24">
    <h2 id={`${id}-title`} className="mb-4 text-xl font-bold text-gray-900">
      {title}
    </h2>
    <div className="space-y-3 text-[15px] leading-relaxed text-gray-600">
      {children}
    </div>
  </section>
);

/** Кроки процесу (справжня послідовність, тому з номерами). */
export const Steps: React.FC<{
  items: { title: string; text: React.ReactNode }[];
}> = ({ items }) => (
  <ol className="space-y-4">
    {items.map((item, index) => (
      <li key={item.title} className="flex gap-4">
        <span
          aria-hidden
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-violet-50 text-sm font-extrabold tabular-nums text-primary"
        >
          {index + 1}
        </span>
        <div className="pt-1">
          <p className="font-bold text-gray-900">{item.title}</p>
          <div className="mt-1 text-[15px] leading-relaxed text-gray-600">
            {item.text}
          </div>
        </div>
      </li>
    ))}
  </ol>
);

/** Помітка про демо-характер магазину (той самий текст, що в регламенті). */
export const DemoNote: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => (
  <p className="rounded-2xl bg-violet-50 px-5 py-4 text-sm leading-relaxed text-violet-900">
    {children}
  </p>
);
