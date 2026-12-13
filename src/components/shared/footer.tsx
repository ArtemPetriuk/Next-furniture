import React from "react";
import { Container } from "./container";
import Link from "next/link";
import prisma from "@prisma/prisma-client";
import { Phone, Mail, MapPin, CreditCard, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { STORE } from "@/lib/store-info";
import { sortCategories } from "@/lib/category-order";
import { HELP_PAGES } from "@/lib/help-pages";

interface Props {
  className?: string;
}

export async function Footer({ className }: Props) {
  // Футер не повинен валити сторінку, якщо база тимчасово недоступна
  const categories = await prisma.category
    .findMany({ select: { id: true, name: true } })
    .then(sortCategories)
    .catch(() => []);

  return (
    <footer className={cn("mt-auto border-t bg-white", className)}>
      <Container className="py-10">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          {/* 1. Логотип та опис */}
          <div className="col-span-2 flex flex-col gap-4 md:col-span-1">
            <div className="flex items-center gap-2">
              <h2 className="text-2xl font-black uppercase">Next Furniture</h2>
            </div>
            <p className="text-sm text-gray-500">
              Twój ulubiony sklep meblowy. Tworzymy komfort i styl w Twoim domu.
              Wygodniej się nie da!
            </p>
          </div>

          {/* 2. Категорії (Oferta) — з бази, щоб назви й посилання не розходились */}
          <div>
            <h3 className="mb-4 text-lg font-bold">Oferta</h3>
            <ul className="flex flex-col gap-2 text-sm text-gray-500">
              {categories.map((category) => (
                <li key={category.id}>
                  <Link
                    href={`/category/${category.id}`}
                    className="transition hover:text-primary"
                  >
                    {category.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* 3. Допомога */}
          <div>
            <h3 className="mb-4 text-lg font-bold">Pomoc</h3>
            <ul className="flex flex-col gap-2 text-sm text-gray-500">
              {HELP_PAGES.map((page) => (
                <li key={page.href}>
                  <Link
                    href={page.href}
                    className="transition hover:text-primary"
                  >
                    {page.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* 4. Контакти */}
          <div className="col-span-2 md:col-span-1">
            <h3 className="mb-4 text-lg font-bold">Kontakt</h3>
            <ul className="flex flex-col gap-3 text-sm text-gray-500">
              <li>
                <a
                  href={`tel:${STORE.phoneHref}`}
                  className="flex items-center gap-3 transition hover:text-primary"
                >
                  <Phone size={18} />
                  <span>{STORE.phone}</span>
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${STORE.email}`}
                  className="flex items-center gap-3 transition hover:text-primary"
                >
                  <Mail size={18} />
                  <span>{STORE.email}</span>
                </a>
              </li>
              <li className="flex items-start gap-3">
                <MapPin size={18} className="mt-0.5" />
                <span>
                  {STORE.street}
                  <br />
                  {STORE.city}
                </span>
              </li>
              <li className="flex items-start gap-3">
                <Clock size={18} className="mt-0.5" />
                <span>
                  {STORE.hours.map(({ days, time }) => (
                    <span key={days} className="block">
                      {days}: {time}
                    </span>
                  ))}
                </span>
              </li>
              <li className="mt-2 flex items-center gap-3">
                <CreditCard size={18} />
                <span>Karta / BLIK / Klarna</span>
              </li>
            </ul>
          </div>
        </div>
      </Container>

      <div className="border-t bg-gray-50 pb-24 pt-6 lg:pb-6">
        <Container className="flex flex-col items-center justify-between text-sm text-gray-400 md:flex-row">
          <span>
            © {new Date().getFullYear()} {STORE.name}. Wszelkie prawa
            zastrzeżone.
          </span>
          <div className="mt-2 flex gap-4 md:mt-0">
            <Link href="/polityka-prywatnosci" className="hover:text-gray-600">
              Polityka prywatności
            </Link>
            <Link href="/regulamin" className="hover:text-gray-600">
              Regulamin
            </Link>
          </div>
        </Container>
      </div>
    </footer>
  );
}
