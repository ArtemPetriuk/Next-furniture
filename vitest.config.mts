import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const fromRoot = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// Юніт-тести чистої логіки (src/lib). Аліаси — як у tsconfig.json;
// @prisma/* там вказує на ./prisma, але @prisma/client — це пакет.
export default defineConfig({
  resolve: {
    alias: [
      { find: /^@\/(.*)$/, replacement: fromRoot("./src/$1") },
      {
        find: /^@prisma\/prisma-client$/,
        replacement: fromRoot("./prisma/prisma-client.ts"),
      },
    ],
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
