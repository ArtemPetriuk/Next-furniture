import { PlusCircle } from "lucide-react";
import prisma from "@prisma/prisma-client";
import { AdminPageHeader } from "@/components/shared/admin/admin-ui";
import { NewProductForm } from "@/components/shared/admin/new-product-form";

export const metadata = { title: "Dodaj produkt" };

export const dynamic = "force-dynamic";

export default async function NewProductPage() {
  const [categories, additions] = await Promise.all([
    prisma.category.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.additionally.findMany({
      select: { id: true, name: true, price: true, imageUrl: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="rounded-3xl border border-gray-100 bg-white p-4 shadow-md sm:p-8">
      <AdminPageHeader
        icon={PlusCircle}
        title="Dodaj produkt"
        description="Uzupełnij dane, warianty i dodatki. Podgląd karty aktualizuje się na bieżąco."
      />
      <NewProductForm categories={categories} additions={additions} />
    </div>
  );
}
