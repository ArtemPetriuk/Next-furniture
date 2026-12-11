import {
  ProductImage,
  Title,
  Container,
  ChooseProductModal,
} from "@/components/shared";
import { GroupVariants } from "@/components/shared/group-variants";
import prisma from "@prisma/prisma-client";
import { notFound } from "next/navigation";
import { parseRouteId } from "@/lib/parse-route-id";

export default async function ProductModalPage({
  params: { id },
}: {
  params: { id: string };
}) {
  const productId = parseRouteId(id);
  if (productId === null) notFound();

  const product = await prisma.product.findFirst({
    where: {
      id: productId,
    },
    include: {
      additionally: true,
      items: true,
      colors: true,
      colorImages: true,
    },
  });

  if (!product) {
    return notFound();
  }

  return <ChooseProductModal product={product} />;
}
