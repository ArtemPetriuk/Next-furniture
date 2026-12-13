/**
 * Чи може next/image стиснути й зменшити це фото. Фото магазину лежать у
 * public/images ("/images/..."), а в адмінці можна вписати будь-яку адресу:
 * чужі домени не дозволені в next.config, тож такі віддаємо як є.
 */
export const canOptimizeImage = (src: string) =>
  src.startsWith("/") && !src.startsWith("//");
