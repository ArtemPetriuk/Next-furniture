import React from "react";
import { cn } from "@/lib/utils";
import { Container } from "./container";

interface Props {
  /** Іконка lucide у фіолетовому квадраті */
  icon: React.ReactNode;
  /** Невеликий підпис над заголовком, напр. «Błąd 404» */
  eyebrow: string;
  title: string;
  description: React.ReactNode;
  /** Кнопки дій (посилання на головну, «Spróbuj ponownie» тощо) */
  actions?: React.ReactNode;
  /** Дрібний технічний підпис унизу (напр. id помилки) */
  footnote?: React.ReactNode;
  className?: string;
}

/**
 * Спільний вигляд для сторінок 404 і помилок, щоб вони виглядали
 * як частина магазину, а не як стандартна сторінка Next.js.
 */
export const StatusPage: React.FC<Props> = ({
  icon,
  eyebrow,
  title,
  description,
  actions,
  footnote,
  className,
}) => {
  return (
    <Container className={cn("px-4 py-16 md:py-24", className)}>
      <section className="mx-auto flex max-w-xl flex-col items-center rounded-[30px] border border-gray-100 bg-white px-6 py-12 text-center shadow-lg sm:px-12">
        <div
          aria-hidden
          className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-50 text-violet-600"
        >
          {icon}
        </div>

        <p className="mb-2 text-sm font-bold uppercase tracking-widest text-violet-600">
          {eyebrow}
        </p>
        <h1 className="mb-3 text-3xl font-extrabold text-gray-900 md:text-4xl">
          {title}
        </h1>
        <p className="max-w-md text-base leading-relaxed text-gray-500">
          {description}
        </p>

        {actions && (
          <div className="mt-8 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
            {actions}
          </div>
        )}

        {footnote && (
          <p className="mt-6 text-xs text-gray-400">{footnote}</p>
        )}
      </section>
    </Container>
  );
};
