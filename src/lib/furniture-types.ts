/**
 * Типи меблів для комплектів AI-асистента. У базі є лише категорія (у «Stoły»
 * лежать і столики, і бюрка), тож тип визначаємо за категорією й назвою.
 * Товар без типу в комплекти не потрапляє, але решта магазину працює з ним як завжди.
 */
type FurnitureTypeRule = {
  label: string;
  categoryId: number;
  /** Основи слів у назві без польських знаків; немає — підходить уся категорія */
  name?: RegExp;
  not?: RegExp;
};

const RULES = {
  sofa: { label: "Sofa", categoryId: 1 },
  armchair: { label: "Fotel", categoryId: 9, name: /fotel/, not: /obrotow|gaming/ },
  pouf: { label: "Pufa", categoryId: 9, name: /puf/ },
  coffee_table: { label: "Stolik kawowy", categoryId: 2, name: /kawow/ },
  dining_table: { label: "Stół", categoryId: 2, name: /jadaln|rozkladan/ },
  desk: { label: "Biurko", categoryId: 2, name: /biurk/ },
  nightstand: { label: "Stolik nocny", categoryId: 2, name: /nocn/ },
  dressing_table: { label: "Toaletka", categoryId: 2, name: /toaletk/ },
  wardrobe: { label: "Szafa", categoryId: 3, name: /szafa/ },
  dresser: { label: "Komoda", categoryId: 3, name: /komod/ },
  shoe_cabinet: { label: "Szafka na buty", categoryId: 3, name: /buty/ },
  bed: { label: "Łóżko", categoryId: 4, not: /pietrow/ },
  bunk_bed: { label: "Łóżko piętrowe", categoryId: 4, name: /pietrow/ },
  dining_chair: { label: "Krzesło", categoryId: 5, name: /jadaln/ },
  bar_stool: { label: "Krzesło barowe", categoryId: 5, name: /barow/ },
  office_chair: { label: "Krzesło biurowe", categoryId: 5, name: /biurow/ },
  swivel_chair: { label: "Fotel obrotowy", categoryId: 9, name: /obrotow|gaming/ },
  bookcase: { label: "Regał", categoryId: 6, name: /regal/, not: /wino|wisz/ },
  wall_shelf: { label: "Półka ścienna", categoryId: 6, name: /polk|wisz/ },
  wine_rack: { label: "Regał na wino", categoryId: 6, name: /wino/ },
  garden_set: { label: "Zestaw ogrodowy", categoryId: 7, name: /zestaw/ },
  garden_bench: { label: "Ławka ogrodowa", categoryId: 7, name: /lawk/ },
  garden_chair: { label: "Krzesło ogrodowe", categoryId: 7, name: /krzesl/ },
  sun_lounger: { label: "Leżak", categoryId: 7, name: /lezak/ },
  garden_chest: { label: "Skrzynia ogrodowa", categoryId: 7, name: /skrzyn/ },
  washbasin_cabinet: { label: "Szafka pod umywalkę", categoryId: 8, name: /umywalk/ },
  mirror_cabinet: { label: "Szafka lustrzana", categoryId: 8, name: /lustrzan/ },
  bathroom_cabinet: { label: "Słupek łazienkowy", categoryId: 8, name: /slupek/ },
  bathroom_shelf: { label: "Regał łazienkowy", categoryId: 8, name: /regal/ },
} satisfies Record<string, FurnitureTypeRule>;

export type FurnitureType = keyof typeof RULES;

export const FURNITURE_TYPES = Object.keys(RULES) as FurnitureType[];

const rule = (type: FurnitureType): FurnitureTypeRule => RULES[type];

export const furnitureTypeLabel = (type: FurnitureType) => rule(type).label;
export const furnitureTypeCategory = (type: FurnitureType) =>
  rule(type).categoryId;

/** "Łóżko" → "lozko" */
const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

export const isFurnitureType = (
  product: { name: string; categoryId: number },
  type: FurnitureType,
) => {
  const { categoryId, name, not } = rule(type);
  if (product.categoryId !== categoryId) return false;
  const text = normalize(product.name);
  return (!name || name.test(text)) && !not?.test(text);
};

/** Кімнати = значення FilterOption у базі */
export const ROOMS = {
  salon: "Salon",
  sypialnia: "Sypialnia",
  kuchnia: "Kuchnia i jadalnia",
  gabinet: "Gabinet",
  dzieciecy: "Pokój dziecięcy",
  przedpokoj: "Przedpokój",
  lazienka: "Łazienka",
  taras: "Taras i ogród",
} as const;

export type Room = keyof typeof ROOMS;
export const ROOM_IDS = Object.keys(ROOMS) as Room[];

/** Що зазвичай стоїть у кімнаті: з цього бот складає комплект, якщо клієнт сам не назвав меблі */
export const ROOM_FURNITURE: Record<Room, FurnitureType[]> = {
  salon: ["sofa", "coffee_table", "armchair", "bookcase", "dresser", "pouf", "wall_shelf"],
  sypialnia: ["bed", "wardrobe", "nightstand", "dresser", "dressing_table", "pouf"],
  kuchnia: ["dining_table", "dining_chair", "bar_stool", "wine_rack"],
  gabinet: ["desk", "office_chair", "bookcase", "sofa"],
  dzieciecy: ["bed", "desk", "swivel_chair", "bookcase", "dresser", "wall_shelf", "bunk_bed"],
  przedpokoj: ["wardrobe", "shoe_cabinet", "dresser", "pouf"],
  lazienka: ["washbasin_cabinet", "mirror_cabinet", "bathroom_cabinet", "bathroom_shelf"],
  taras: ["garden_set", "sun_lounger", "garden_chest", "garden_bench"],
};

/** Як можна замінити товар у готовому комплекті */
export const SET_CHANGES = ["cheaper", "better", "different"] as const;
export type SetChange = (typeof SET_CHANGES)[number];
