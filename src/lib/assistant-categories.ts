// Категорії, які знає AI-асистент: і екшени чату, і серверні інструкції
export const ASSISTANT_CATEGORIES = [
  { id: 1, name: "Sofy" },
  { id: 2, name: "Stoły" },
  { id: 3, name: "Szafy" },
  { id: 4, name: "Łóżka" },
  { id: 5, name: "Krzesła" },
  { id: 9, name: "Fotele" },
  { id: 6, name: "Półki" },
  { id: 7, name: "Meble ogrodowe" },
  { id: 8, name: "Meble łazienkowe" },
] as const;

export const CATEGORY_LIST = ASSISTANT_CATEGORIES.map(
  (c) => `${c.id} = ${c.name}`,
).join(", ");
