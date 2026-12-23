import { PlusCircle } from "lucide-react";
import prisma from "@prisma/prisma-client";
import { AdminPageHeader } from "@/components/shared/admin/admin-ui";
import { ProductForm } from "@/components/shared/admin/product-form";

export const metadata = { title: "Dodaj produkt" };

export const dynamic = "force-dynamic";

export default async function NewProductPage() {
  const [categories, additions, rooms] = await Promise.all([
    prisma.category.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.additionally.findMany({
      select: { id: true, name: true, price: true, imageUrl: true },
      orderBy: { name: "asc" },
    }),
    prisma.filterOption.findMany({
      select: { id: true, name: true, group: true },
      orderBy: { id: "asc" },
    }),
  ]);

  return (
    <div className="rounded-3xl border border-gray-100 bg-white p-4 shadow-md sm:p-8">
      <AdminPageHeader
        icon={PlusCircle}
        title="Dodaj produkt"
        description="Uzupełnij dane, warianty, kolory i pomieszczenia. Podgląd karty aktualizuje się na bieżąco."
      />
      <ProductForm
        categories={categories}
        additions={additions}
        rooms={rooms}
      />
    </div>
  );
}
