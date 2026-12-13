import { PrismaClient } from "@prisma/client";
import { hashSync } from "bcrypt";
import { randomBytes } from "crypto";
import {
  _additionally,
  products,
  categories,
  filterOptions,
} from "./constants";

const prisma = new PrismaClient();

// Паролі тестових акаунтів не зберігаємо в репозиторії: беремо з .env
// (SEED_ADMIN_PASSWORD, SEED_USER_PASSWORD), а якщо змінної немає —
// генеруємо випадковий пароль і показуємо в консолі.
const getSeedPassword = (envName: string, email: string) => {
  const fromEnv = process.env[envName]?.trim();
  if (fromEnv) return fromEnv;
  const generated = randomBytes(12).toString("base64url");
  console.log(`${envName} не задано, пароль ${email}: ${generated}`);
  return generated;
};

interface CategoryAdditionallyMap {
  [key: number]: number[];
}

const randomDecimalNumber = (min: number, max: number) => {
  return Math.floor(Math.random() * (max - min) * 10 + min * 10) / 10;
};

const processProductOptions = (options: string | null) => {
  if (!options) return [];

  try {
    const parsedOptions = JSON.parse(options);

    if (
      Array.isArray(parsedOptions) &&
      parsedOptions[0]?.name &&
      parsedOptions[0]?.price
    ) {
      return parsedOptions.map((option: { name: string; price: number }) => ({
        name: option.name,
        price: option.price,
      }));
    }

    if (Array.isArray(parsedOptions)) {
      return parsedOptions.map((option: string) => ({
        name: option,
        price: randomDecimalNumber(500, 5000),
      }));
    }
  } catch (e) {
    console.error("Error parsing options:", e);
  }

  return [];
};

async function up() {
  // 1. Користувачі
  await prisma.user.createMany({
    data: [
      {
        fullName: "User Test",
        email: "user@test.gmail",
        password: hashSync(
          getSeedPassword("SEED_USER_PASSWORD", "user@test.gmail"),
          10,
        ),
        verified: new Date(),
        role: "USER",
      },
      {
        fullName: "Admin Admin",
        email: "admin@test.gmail",
        password: hashSync(
          getSeedPassword("SEED_ADMIN_PASSWORD", "admin@test.gmail"),
          10,
        ),
        verified: new Date(),
        role: "ADMIN",
      },
    ],
  });

  // 2. Категорії
  await prisma.category.createMany({
    data: categories,
  });

  // 3. Додаткові опції
  await prisma.additionally.createMany({
    data: _additionally,
  });

  // 4. Фільтри (з constants.ts)
  await prisma.filterOption.createMany({
    data: filterOptions,
  });

  // Отримуємо створені фільтри з ID
  const allFilters = await prisma.filterOption.findMany();

  const categoryAdditionallyMap: CategoryAdditionallyMap = {
    1: [1, 2, 3, 4], // Дивани
    2: [5, 6, 7], // Столи
    3: [8, 9], // Шафи
    4: [10, 11], // Ліжка
    5: [], // Крісла
    6: [], // Полиці
    7: [12, 13, 14, 15], // Садові меблі
    8: [],
    9: [], // Fotele
  };

  // Додатки окремих товарів (поверх тих, що дає категорія)
  const productAdditionallyMap: Record<string, number[]> = {
    "Pufa tapicerowana ze schowkiem": [16], // Obicie ze skóry ekologicznej
  };

  // 5. ПРОДУКТИ
  const createdProducts = await Promise.all(
    products.map(async (product) => {
      // @ts-ignore
      const tags = product._filterTags || [];
      const categoryId = product.categoryId;

      const connectFilters = allFilters
        .filter((f) => tags.includes(f.value))
        .map((f) => ({ id: f.id }));

      const additionallyIds = [
        ...(categoryAdditionallyMap[categoryId] || []),
        ...(productAdditionallyMap[product.name] || []),
      ];

      const productColors = product.colors || [];

      return prisma.product.create({
        data: {
          name: product.name,
          imageUrl: product.imageUrl,
          categoryId: product.categoryId,

          // @ts-ignore (бо в типі products в constants.ts цього поля може ще не бути в типах TS)
          description: product.description ?? null,

          // options — рядок, передаємо як є
          options: product.options || undefined,

          additionally: {
            connect: additionallyIds.map((id) => ({ id })),
          },
          filterOptions: {
            connect: connectFilters,
          },
          ...(productColors.length > 0 && {
            colors: {
              create: productColors.map(
                (color: { name: string; hex: string }) => ({
                  name: color.name,
                  hex: color.hex,
                }),
              ),
            },
          }),
        },
        include: { colors: true },
      });
    }),
  );

  // 5.1 Основне фото ↔ колір, у якому воно зроблене (photoColor у constants.ts).
  // Цей колір вибраний за замовчуванням, тож фото збігається з вибраним кольором.
  const photoColorLinks = createdProducts.flatMap((created, index) => {
    // @ts-ignore (photoColor є не в усіх товарів)
    const photoColor: string | undefined = products[index].photoColor;
    const color = created.colors.find((c) => c.name === photoColor);
    return color
      ? [{ productId: created.id, colorId: color.id, imageUrl: created.imageUrl }]
      : [];
  });
  await prisma.productColorImage.createMany({ data: photoColorLinks });

  // 6. Варіанти (ProductItems)
  for (const product of createdProducts) {
    const optionsWithPrices = processProductOptions(product.options);

    if (optionsWithPrices.length > 0) {
      await prisma.productItem.createMany({
        data: optionsWithPrices.map((option) => ({
          productId: product.id,
          price: option.price,
          options: option.name,
          stock: Math.floor(Math.random() * 16),
        })),
      });
    } else {
      await prisma.productItem.create({
        data: {
          productId: product.id,
          price: randomDecimalNumber(500, 5000),
          options: product.options,
          stock: Math.floor(Math.random() * 16),
        },
      });
    }
  }

  // 7. Кошики
  await prisma.cart.createMany({
    data: [
      { userId: 1, totalAmount: 0, token: "11111" },
      { userId: 2, totalAmount: 0, token: "222222" },
    ],
  });

  await prisma.cartItem.create({
    data: {
      productItemId: 1,
      cartId: 1,
      quantity: 2,
      additionally: {
        connect: [{ id: 1 }, { id: 2 }, { id: 3 }],
      },
    },
  });
}

async function down() {
  await prisma.$executeRaw`TRUNCATE TABLE "User" RESTART IDENTITY CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE "Category" RESTART IDENTITY CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE "Cart" RESTART IDENTITY CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE "CartItem" RESTART IDENTITY CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE "Additionally" RESTART IDENTITY CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE "Product" RESTART IDENTITY CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE "ProductItem" RESTART IDENTITY CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE "FilterOption" RESTART IDENTITY CASCADE`;
  // Кольори створюються окремо для кожного товару → без очищення накопичувалися б дублікати.
  await prisma.$executeRaw`TRUNCATE TABLE "Color" RESTART IDENTITY CASCADE`;
}

async function main() {
  try {
    await down();
    console.log("🗑️  Базу даних очищено");
    await up();
    console.log("✅ Базу даних успішно заповнено з constants.ts!");
  } catch (e) {
    console.error("❌ Помилка:", e);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
