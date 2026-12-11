/* eslint-disable @next/next/no-img-element -- мініатюри товарів, як у product-card */
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Дрібні спільні блоки сторінок адмінки (серверні, без стану). */

export function AdminPageHeader({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
          <Icon size={24} aria-hidden />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">
            {title}
          </h1>
          {description && (
            <p className="mt-0.5 text-sm text-gray-500">{description}</p>
          )}
        </div>
      </div>
      {children}
    </div>
  );
}

export function StatTile({
  label,
  value,
  note,
  icon: Icon,
  tone = "default",
}: {
  label: string;
  value: string;
  note?: React.ReactNode;
  icon?: LucideIcon;
  tone?: "default" | "warning";
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border p-4 sm:p-5",
        tone === "warning"
          ? "border-amber-100 bg-amber-50/60"
          : "border-gray-100 bg-gray-50",
      )}
    >
      <div className="flex items-center justify-between gap-2 text-sm font-medium text-gray-500">
        {label}
        {Icon && (
          <Icon
            size={18}
            aria-hidden
            className={tone === "warning" ? "text-amber-500" : "text-gray-400"}
          />
        )}
      </div>
      <div className="mt-2 text-2xl font-bold tabular-nums text-gray-900 sm:text-3xl">
        {value}
      </div>
      {note && <div className="mt-1 text-xs text-gray-500">{note}</div>}
    </div>
  );
}

/** Сегментований перемикач-фільтр на посиланнях (стан у URL). */
export function FilterTabs({
  label,
  items,
}: {
  label: string;
  items: {
    href: string;
    label: string;
    count?: number;
    active: boolean;
    dot?: string;
  }[];
}) {
  return (
    <nav
      aria-label={label}
      className="flex w-full gap-1 overflow-x-auto rounded-xl bg-gray-100 p-1 sm:w-fit"
    >
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          scroll={false}
          aria-current={item.active ? "page" : undefined}
          className={cn(
            "inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
            item.active
              ? "bg-white text-gray-900 shadow-sm"
              : "text-gray-500 hover:text-gray-800",
          )}
        >
          {item.dot && (
            <span
              className={cn("h-2 w-2 rounded-full", item.dot)}
              aria-hidden
            />
          )}
          {item.label}
          {item.count !== undefined && (
            <span
              className={cn(
                "rounded-full px-1.5 text-xs tabular-nums",
                item.active
                  ? "bg-violet-100 text-violet-700"
                  : "bg-gray-200/70 text-gray-500",
              )}
            >
              {item.count}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-gray-200 px-6 py-16 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gray-50 text-gray-400">
        <Icon size={26} aria-hidden />
      </div>
      <p className="font-semibold text-gray-800">{title}</p>
      {children && (
        <div className="mt-1 max-w-sm text-sm text-gray-500">{children}</div>
      )}
    </div>
  );
}

export function Thumb({
  src,
  size = "md",
}: {
  src: string | null;
  size?: "sm" | "md" | "lg";
}) {
  const box = { sm: "h-10 w-10", md: "h-12 w-12", lg: "h-14 w-14" }[size];
  return src ? (
    <img
      src={src}
      alt=""
      loading="lazy"
      className={cn(box, "shrink-0 rounded-xl bg-[#F5F5F7] object-contain")}
    />
  ) : (
    <div className={cn(box, "shrink-0 rounded-xl bg-gray-100")} />
  );
}
