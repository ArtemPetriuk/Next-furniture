import { getProduct3dModel } from "@/components/shared/product-3d/registry";

/**
 * Типовий порядок у каталозі («Najnowsze»): спершу товари з 3D-моделлю,
 * щоб покупці частіше їх бачили, далі решта. Сортування стабільне, тож
 * усередині кожної групи зберігається вхідний порядок (нові зверху).
 */
export const with3dFirst = <T extends { id: number }>(products: T[]) =>
  [...products].sort(
    (a, b) => Number(!!getProduct3dModel(b.id)) - Number(!!getProduct3dModel(a.id)),
  );
