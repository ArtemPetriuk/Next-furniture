import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink, Pencil } from "lucide-react";
import prisma from "@prisma/prisma-client";
import { AdminPageHeader } from "@/components/shared/admin/admin-ui";
import { ProductForm } from "@/components/shared/admin/product-form";

export const metadata = { title: "Edytuj produkt" };

export const dynamic = "force-dynamic";

export default async function EditProductPage({
  params,
}: {
  params: { id: string };
}) {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const [product, categories, additions, rooms] = await Promise.all([
    prisma.product.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        description: true,
        imageUrl: true,
        categoryId: true,
        additionally: { select: { id: true } },
        filterOptions: { select: { id: true } },
        colors: {
          select: { id: true, name: true, hex: true },
          orderBy: { id: "asc" },
        },
        items: {
          select: { id: true, options: true, price: true, stock: true },
          orderBy: { id: "asc" },
        },
      },
    }),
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

  if (!product) notFound();

  return (
    <div className="rounded-3xl border border-gray-100 bg-white p-4 shadow-md sm:p-8">
      <AdminPageHeader
        icon={Pencil}
        title="Edytuj produkt"
        description={product.name}
      >
        <Link
          href={`/product/${product.id}`}
          target="_blank"
          className="inline-flex w-fit items-center gap-2 rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50"
        >
          <ExternalLink size={16} aria-hidden />
          Zobacz w sklepie
        </Link>
      </AdminPageHeader>
      <ProductForm
        categories={categories}
        additions={additions}
        rooms={rooms}
        product={{
          id: product.id,
          name: product.name,
          description: product.description ?? "",
          imageUrl: product.imageUrl,
          categoryId: product.categoryId,
          additionallyIds: product.additionally.map((a) => a.id),
          filterOptionIds: product.filterOptions.map((o) => o.id),
          colors: product.colors,
          variants: product.items.map((item) => ({
            ...item,
            options: item.options ?? "",
          })),
        }}
      />
    </div>
  );
}
