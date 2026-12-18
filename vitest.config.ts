/** lifeos v2 tests (`npm test`): next to the code, `foo.ts` + `foo.test.ts`. */
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // The same `@/`, `@lifeos/core/` and `@lifeos/app/` as tsconfig's paths.
  resolve: {
    alias: {
      "@lifeos/core": fileURLToPath(new URL("./packages/core/src", import.meta.url)),
      "@lifeos/app": fileURLToPath(new URL("./packages/app/src", import.meta.url)),
      "@": fileURLToPath(new URL("./shells/web/src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: [
      "packages/core/src/**/*.test.ts",
      "packages/app/src/**/*.test.ts",
      "shells/web/src/**/*.test.ts",
      "eslint/**/*.test.mjs",
      "scripts/**/*.test.mjs",
    ],
    // As v1's: a PGlite test database takes seconds to create when CI runs every file at
    // once; 10 s timed out a beforeAll (food.test.ts, 2026-10-24).
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
