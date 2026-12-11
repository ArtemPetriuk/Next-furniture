import React from "react";
import Link from "next/link";
import { Container } from "./container";

export interface LegalSection {
  id: string;
  title: string;
  content: React.ReactNode;
}

interface Props {
  title: string;
  updatedAt: string;
  intro?: React.ReactNode;
  sections: LegalSection[];
  related: { href: string; label: string };
}

/** Спільний вигляд юридичних сторінок: зміст зверху, нумеровані розділи з якорями. */
export const LegalPage: React.FC<Props> = ({
  title,
  updatedAt,
  intro,
  sections,
  related,
}) => {
  return (
    <Container className="mb-20 mt-6 max-w-[900px] sm:mt-10">
      <article className="rounded-[30px] bg-white p-6 shadow-lg sm:p-10 lg:p-12">
        <header className="border-b border-gray-100 pb-6">
          <h1 className="text-3xl font-extrabold text-gray-900 sm:text-4xl">
            {title}
          </h1>
          <p className="mt-2 text-sm text-gray-400">
            Obowiązuje od: {updatedAt}
          </p>
          {intro && (
            <div className="mt-5 rounded-2xl bg-violet-50 px-5 py-4 text-sm leading-relaxed text-violet-900">
              {intro}
            </div>
          )}
        </header>

        <nav aria-label="Spis treści" className="border-b border-gray-100 py-6">
          <p className="mb-3 text-xs font-bold uppercase tracking-wider text-gray-400">
            Spis treści
          </p>
          <ol className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
            {sections.map((section, index) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="text-gray-600 transition hover:text-violet-600"
                >
                  <span className="mr-2 tabular-nums text-gray-400">
                    {index + 1}.
                  </span>
                  {section.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="divide-y divide-gray-100">
          {sections.map((section, index) => (
            <section
              key={section.id}
              id={section.id}
              className="scroll-mt-24 py-8"
            >
              <h2 className="mb-4 text-xl font-bold text-gray-900">
                <span className="mr-2 tabular-nums text-violet-600">
                  {index + 1}.
                </span>
                {section.title}
              </h2>
              <div className="legal-content space-y-3 text-[15px] leading-relaxed text-gray-600">
                {section.content}
              </div>
            </section>
          ))}
        </div>

        <footer className="border-t border-gray-100 pt-6 text-sm text-gray-500">
          Zobacz także:{" "}
          <Link
            href={related.href}
            className="font-semibold text-violet-600 hover:underline"
          >
            {related.label}
          </Link>
        </footer>
      </article>
    </Container>
  );
};
