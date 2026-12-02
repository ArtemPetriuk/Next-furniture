import { Additionally } from "@prisma/client";

export const getCartItemDetails = (
  additionally: Additionally[],
  variant?: string | null,
  color?: string | null,
): string => {
  const details = [];

  if (variant) {
    details.push(variant);
  }

  if (color) {
    details.push(`kolor: ${color}`);
  }

  if (additionally) {
    details.push(...additionally.map((additionally) => additionally.name));
  }

  return details.join(", ");
};
