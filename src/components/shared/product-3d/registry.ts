/**
 * Які товари мають 3D-модель. Тут немає імпорту three.js, тож форма товару
 * може перевіряти це, не тягнучи бібліотеку в основний бандл.
 */
export type Model3dKey = "milano" | "pufa" | "wardrobe";

/** id товару → модель. Моделі побудовані в коді (product-3d/models). */
const PRODUCT_MODELS: Record<number, Model3dKey> = {
  1: "milano",
  2: "pufa",
  4: "wardrobe",
};

export const getProduct3dModel = (productId: number): Model3dKey | undefined =>
  PRODUCT_MODELS[productId];

/** Що з додатків (Dodatki) модель уміє показати з анімацією. */
export type Model3dFeature = "leather" | "pillows" | "bed" | "footstool" | "led" | "hangers";

const MODEL_FEATURES: Record<Model3dKey, Model3dFeature[]> = {
  milano: ["leather", "pillows", "bed", "footstool"],
  pufa: ["leather"],
  wardrobe: ["led", "hangers"],
};

/** Додаток упізнається за назвою (id в базі залежать від сіду). */
const FEATURE_PATTERNS: [Model3dFeature, RegExp][] = [
  ["leather", /skór/i], // «Wymiana obicia (skóra…)», «Obicie ze skóry…»
  ["pillows", /poduszk/i], // «Dodatkowe poduszki»
  ["bed", /rozkład|spani/i], // «Mechanizm rozkładany (funkcja spania)»
  ["footstool", /podnóż/i], // «Podnóżek dopasowany kolorystycznie»
  ["led", /\bLED\b|oświetleni/i], // «System oświetlenia LED (z czujnikiem ruchu)»
  ["hangers", /wieszak/i], // «Komplet wieszaków premium (10 szt)»
];

/** Яку частину 3D-моделі змінює цей додаток (або нічого). */
export const getAddonFeature = (
  model: Model3dKey | undefined,
  addonName: string,
): Model3dFeature | undefined => {
  if (!model) return undefined;
  return FEATURE_PATTERNS.find(
    ([feature, re]) => MODEL_FEATURES[model].includes(feature) && re.test(addonName),
  )?.[0];
};
