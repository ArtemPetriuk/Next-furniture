import { redirect } from "next/navigation";

// Вибір варіанта відкривається модальним вікном поверх списку
// (перехоплення в @modal). Прямий захід або оновлення сторінки — на повну картку товару.
export default function ChooseVariantPage({
  params,
}: {
  params: { id: string };
}) {
  redirect(`/product/${encodeURIComponent(params.id)}`);
}
