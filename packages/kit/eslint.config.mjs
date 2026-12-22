/**
 * @lifeos/kit lint. The kit is presentation only (kit.md): it imports
 * React and itself, never an app, Next.js or a database.
 */
import tseslint from "typescript-eslint";
import { fitness } from "../../eslint/fitness.mjs";

export default tseslint.config(
  { ignores: ["node_modules/**"] },
  ...tseslint.configs.recommended,
  // a move is `Go`'s (DT-62); the two that load: with no app's move, and a held list lost
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/go.tsx", "src/held.ts", "src/**/*.test.{ts,tsx}"],
    plugins: { lifeos: fitness },
    rules: { "lifeos/no-page-load": "error" },
  },
  {
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["next", "next/*"],
              message: "the kit is framework-free beyond React",
            },
            {
              group: ["drizzle-orm", "drizzle-orm/*", "pg", "@electric-sql/*"],
              message: "the kit never reads data",
            },
            {
              group: [
                "@lifeos/core",
                "@lifeos/core/*",
                "@/*",
                "../core/*",
                "../../shells/*",
              ],
              message: "apps use the kit, not the reverse",
            },
          ],
        },
      ],
    },
  },
);
