"use client";

import {
  CopilotKit,
  useCopilotAction,
  useCopilotReadable,
} from "@copilotkit/react-core"; // 🔥 Додали useCopilotReadable
import { CopilotPopup } from "@copilotkit/react-ui";
import { useRouter } from "next/navigation";
import "@copilotkit/react-ui/styles.css";
import { useCartStore } from "./store/cart";
import toast from "react-hot-toast";
import { toggleFavorite } from "@/app/actions/toggle-favorite";

function FurnitureBotActions() {
  const router = useRouter();

  // Підключаємо твій Zustand стор кошика
  const addCartItem = useCartStore((s) => s.addCartItem);
  const cartItems = useCartStore((s) => s.items);

  // ==========================================
  // 🔥 ВИПРАВЛЕНО: Передаємо ШІ тільки чистий текст, щоб він не виснув
  // ==========================================
  useCopilotReadable({
    description:
      "The items currently present in the user's shopping cart (koszyk). Use this to tell the user what they have bought.",
    value:
      cartItems?.map((item: any) => {
        // Безпечно витягуємо назву та ціну, незалежно від структури стору
        const name =
          item.productItem?.product?.name ||
          item.name ||
          `Towar #${item.productItemId}`;
        const price = item.productItem?.price || item.price || 0;

        return {
          nazwa: name,
          cena: `${price} zł`,
          ilosc: item.quantity || 1,
          wariant: item.productItem?.options || "Standard",
        };
      }) || [],
  });

  // 1. НАВІГАЦІЯ
  useCopilotAction({
    name: "navigateToPage",
    description: `Web navigation. 
    CRITICAL RULE: ALWAYS use this action to redirect the user if they ask to see a category, if a specific search fails, or if they want to pay/checkout.
    ALLOWED PATHS:
    - Home page: '/'
    - Sofas (Sofy): '/category/1'
    - Tables (Stoły): '/category/2' 
    - Wardrobes (Szafy): '/category/3'
    - Beds (Łóżka): '/category/4'
    - Chairs (Krzesła): '/category/5'
    - Shelves (Półki): '/category/6'
    - Garden Furniture (Meble ogrodowe): '/category/7'
    - Bathroom Furniture (Meble łazienkowe): '/category/8'
    - Checkout/Cart (Оплата/Кошик): '/checkout'
    
    WARNING: NEVER invent URLs. NEVER use '/cart' or '/card'. ONLY use '/checkout' for purchases.`,
    parameters: [
      {
        name: "path",
        type: "string",
        description: "URL path for navigation.",
        required: true,
      },
    ],
    handler: async ({ path }) => {
      router.push(path);
      return `Successfully navigated to: ${path}`;
    },
  });

  // 2. ПОШУК ТОВАРІВ (+ РОЗУМНЕ ПОРІВНЯННЯ)
  useCopilotAction({
    name: "searchFurniture",
    description: `Searches for specific furniture.
    CRITICAL RULES:
    1. TRANSLATE TO POLISH.
    2. REMOVE words like 'najtańszy' or 'najdroższy' and search ONLY for the base noun.
    3. NO ABSTRACT WORDS: If asked for abstract "produkt" or "towar", ask the user for a specific category.
    4. MAIN IMAGE ONLY: Display the main product WITH its image using Markdown: ![Name](imageUrl).
    5. OPTIONS, COLORS & EXTRAS: If the product has 'items' (variants), 'colors', or 'additionally' (extras), list them cleanly as text bullets (Name - Price). DO NOT use images for them. 
    6. BEFORE ADDING TO CART: Always ask the user to specify their choice: "what variant, color, and additional options would you like?".
    7. PRODUCT COMPARISON: If the user asks to compare products, search for the base noun to fetch the items, read their descriptions/prices/dimensions from the database, and generate a beautiful, clean comparison table or list in the chat highlighting prices, materials, and variants.`,
    parameters: [
      {
        name: "query",
        type: "string",
        description:
          "The main keyword to search for (in Polish, e.g., 'kanapa', 'stół').",
        required: true,
      },
    ],
    handler: async ({ query }) => {
      try {
        const response = await fetch(
          `/api/products/search?query=${encodeURIComponent(query)}`,
        );
        if (!response.ok) return "Error fetching products.";

        const products = await response.json();
        if (!products || products.length === 0) return `No products found.`;

        const baseUrl = window.location.origin;
        return products.map((product: any) => ({
          ...product,
          imageUrl: product.imageUrl?.startsWith("http")
            ? encodeURI(product.imageUrl)
            : `${baseUrl}${encodeURI(product.imageUrl)}`,
          defaultVariantId: product.items?.[0]?.id,
          additionally:
            product.additionally?.map((add: any) => ({
              id: add.id,
              name: add.name,
              price: add.price,
            })) || [],
        }));
      } catch (error) {
        return "Error fetching products.";
      }
    },
  });

  // 3. ДОДАВАННЯ В КОШИК (Усі параметри включно з кольором)
  useCopilotAction({
    name: "addToCart",
    description: `Adds a product variant, color, and extras to the cart. 
    Call this when the user confirms their choices.`,
    parameters: [
      {
        name: "variantId",
        type: "number",
        description:
          "The 'id' of the chosen 'item' (variant). If user didn't specify, use the first item's ID.",
        required: true,
      },
      {
        name: "productName",
        type: "string",
        description: "The name of the product.",
        required: true,
      },
      {
        name: "colorId",
        type: "number",
        description:
          "The 'id' of the chosen color. Leave undefined if the product has no colors.",
        required: false,
      },
      {
        name: "additionallyIds",
        type: "number[]",
        description:
          "Array of IDs for the selected extras. Send empty array [] if none.",
        required: true,
      },
    ],
    handler: async ({ variantId, productName, colorId, additionallyIds }) => {
      try {
        if (!variantId) return "Error: Product variant ID not found.";

        await addCartItem({
          productItemId: variantId,
          additionally: additionallyIds || [],
          colorId: colorId,
        });

        toast.success(`${productName} dodano do koszyka`);

        return `Success! Product added. Ask the client if they want to proceed to checkout (if so, call navigateToPage with path '/checkout').`;
      } catch (error) {
        toast.error("Failed to add product to cart");
        return "Technical error occurred while adding to cart.";
      }
    },
  });

  // 4. ДОДАВАННЯ В УЛЮБЛЕНЕ (WISHLIST)
  useCopilotAction({
    name: "addToFavorites",
    description: `Adds a specific product to the user's wishlist/favorites.`,
    parameters: [
      { name: "productId", type: "number", required: true },
      { name: "productName", type: "string", required: true },
    ],
    handler: async ({ productId, productName }) => {
      try {
        if (!productId) return "Error: Product ID not found.";
        const result = await toggleFavorite(productId);
        if (!result.success) return "Error: Authorization or server error.";

        if (result.isFavorite) {
          toast.success(`"${productName}" added to favorites! ❤️`);
        } else {
          toast.success(`"${productName}" removed from favorites.`);
        }
        router.refresh();
        return `Success!`;
      } catch (error) {
        return "Failed to save.";
      }
    },
  });

  return <></>;
}

export function CopilotChat() {
  return (
    <CopilotKit runtimeUrl="/api/copilotkit">
      <FurnitureBotActions />
      <CopilotPopup
        labels={{
          title: "Next Furniture AI",
          initial: "Cześć! 👋 W czym mogę pomóc?",
        }}
        instructions={`You are a helpful and polite sales assistant for Next Furniture store. 
        You help users find furniture, add items to the cart, navigate categories, manage their wishlist, and read/check their current cart contents.
        
        STORE KNOWLEDGE & FAQ:
        - Returns (Повернення): User can return any furniture within 14 days if it's unused and in original packaging.
        - Delivery (Доставка): We deliver across Poland. Standard delivery takes 3-5 business days.`}
      />
    </CopilotKit>
  );
}
