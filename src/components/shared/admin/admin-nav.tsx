"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardList,
  LayoutDashboard,
  MessageSquareText,
  Package,
  PlusCircle,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const LINKS: {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
  alsoActive?: RegExp;
}[] = [
  { href: "/admin", label: "Panel", icon: LayoutDashboard, exact: true },
  {
    href: "/admin/inventory",
    label: "Magazyn",
    icon: Package,
    // Редагування товару відкривається зі складу, тож підсвічуємо його
    alsoActive: /^\/admin\/products\/\d+/,
  },
  { href: "/admin/orders", label: "Zamówienia", icon: ClipboardList },
  { href: "/admin/returns", label: "Zwroty", icon: Undo2 },
  { href: "/admin/reviews", label: "Opinie", icon: MessageSquareText },
  { href: "/admin/products/new", label: "Dodaj produkt", icon: PlusCircle },
];

/** Спільна навігація всіх сторінок адмінки (живе в admin/layout). */
export const AdminNav = () => {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Panel administratora"
      className="mb-4 flex gap-1 overflow-x-auto rounded-2xl border border-gray-100 bg-white p-1.5 shadow-sm"
    >
      {LINKS.map(({ href, label, icon: Icon, exact, alsoActive }) => {
        const active =
          (exact ? pathname === href : pathname.startsWith(href)) ||
          Boolean(alsoActive?.test(pathname));
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-violet-600 text-white shadow-sm shadow-violet-600/25"
                : "text-gray-600 hover:bg-gray-50 hover:text-gray-900",
            )}
          >
            <Icon size={16} aria-hidden />
            {label}
          </Link>
        );
      })}
    </nav>
  );
};
