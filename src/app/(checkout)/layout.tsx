import { Metadata } from "next";
import { Header } from "@/components/shared/header";
import { NO_INDEX } from "@/lib/seo";

// Шаблон повторюємо: рядковий title в layout обірвав би шаблон для дочірніх сторінок
export const metadata: Metadata = {
  title: { default: "Zamówienie", template: "%s | Next Furniture" },
  robots: NO_INDEX,
};

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="flex min-h-screen flex-col bg-[#F4F1EE]">
      {/* 👇 ЗМІНИ ТУТ: Додали shadow-sm, relative та z-10 */}
      {/* shadow-sm = маленька тінь */}
      {/* relative z-10 = піднімаємо блок вище, щоб тінь падала НА наступний елемент */}
      <div className="relative z-10 bg-[#F4F1EE] shadow-sm">
        {/* Header уже має власний Container */}
        <Header
          hasSearch={false}
          hasCart={false}
          className="border-gray-200"
        />
      </div>

      {/* 3. Головний контент чекауту */}
      <div className="flex-1">{children}</div>
    </main>
  );
}
