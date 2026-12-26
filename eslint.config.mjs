/**
 * lifeos v2 lint (ADR-0056). TypeScript's recommended rules, and the
 * boundaries (one way: app → features → core; the kit from anywhere but core):
 *   - core/ is framework-free (ADR-0001): no UI framework, no auth client,
 *     no app, feature or kit;
 *   - features/ never import app/ (server actions arrive as props);
 *   - packages/app (the client app, ADR-0070) imports core and the kit, never Next or the web
 *     shell, and no database but in its worker (core's repositories do it); core never imports it;
 *   - the engines are pure functions (ADR-0053): no database either.
 *     Only core/db and the repositories use Drizzle (ADR-0057).
 */
import tseslint from "typescript-eslint";
import { fitness, SCREEN_RULES } from "./eslint/fitness.mjs";

const FRAMEWORK = [
  "next",
  "next/*",
  "react",
  "react-dom",
  "react/*",
  "better-auth/react",
  "better-auth/client",
];
// `@/` is the web app (shells/web/src): core never reaches it.
const UPWARD = ["@/*", "@lifeos/kit", "@lifeos/kit/*", "@lifeos/app", "@lifeos/app/*"];
// The client app (packages/app) runs in both shells, the browser and the phone (ADR-0070).
const SHELL = ["next", "next/*", "@/*", "@lifeos/web", "@lifeos/web/*"];
const DATABASE = [
  "drizzle-orm",
  "drizzle-orm/*",
  "pg",
  "@electric-sql/*",
  "../db/*",
  "../../db/*",
];

const restrict = (groups) => ({
  "no-restricted-imports": ["error", { patterns: groups }],
});

export default tseslint.config(
  {
    ignores: [
      "node_modules/**",
      "packages/kit/**", // the kit lints itself (npm run lint -w packages/kit)
      "docs/**",
      "private/**",
      "playwright-report/**",
      "drizzle/**",
      "**/.next/**",
      ".pglite/**",
      ".pglite-e2e/**",
      "test-results/**",
      "playwright-report/**",
      "**/next-env.d.ts",
      "shells/web/public/device/**", // the device's worker, built by scripts/device-worker.mjs
    ],
  },
  ...tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  {
    files: ["packages/core/src/**/*.ts"],
    rules: restrict([
      { group: FRAMEWORK, message: "core/ is framework-free (ADR-0001)." },
      { group: UPWARD, message: "core/ imports only core/ (ADR-0002)." },
    ]),
  },
  {
    files: ["packages/app/src/**/*.{ts,tsx}"],
    rules: restrict([
      {
        group: SHELL,
        message: "packages/app runs in every shell: no Next, no web shell (ADR-0070).",
      },
      {
        group: DATABASE,
        message:
          "packages/app reaches its database through core/ (sync/outbox.ts, ADR-0057).",
      },
    ]),
  },
  // The worker makes the device's database (PGlite, Drizzle), as `_server/runtime.ts` the
  // server's; tests build their own.
  {
    files: ["packages/app/src/device/worker.ts", "packages/app/src/**/*.test.ts"],
    rules: restrict([
      {
        group: SHELL,
        message: "packages/app runs in every shell: no Next, no web shell (ADR-0070).",
      },
    ]),
  },
  {
    files: ["shells/web/src/features/**/*.{ts,tsx}"],
    rules: restrict([
      {
        group: ["@/app/*"],
        message: "features never import app/: actions arrive as props.",
      },
      {
        group: DATABASE,
        message: "features read data through core/'s repositories, from a page.",
      },
    ]),
  },
  // PAT-90 fitness rules (eslint/fitness.mjs): screens compose kit pieces and never compare a
  // type key; the rest of core/ only the latter, except the specialisation folders and the
  // registry (model.md §8, MOD-02). Breaches of 6 Nov: lint-baseline.json, may only shrink.
  {
    files: ["packages/core/src/**/*.ts", "shells/web/src/**/*.{ts,tsx}"],
    plugins: { lifeos: fitness },
  },
  {
    files: ["shells/web/src/app/**/*.{ts,tsx}", "shells/web/src/features/**/*.{ts,tsx}"],
    rules: SCREEN_RULES,
  },
  // Leaving must reload: nothing of his stays in the page's memory (DT-60).
  // The device's switch is read from the address of a page load (`device/start.ts`, W-237 (6)).
  {
    files: ["shells/web/src/features/account/{SignOut,OwnDay}.tsx"],
    rules: { "lifeos/no-page-load": "off" },
  },
  {
    files: ["packages/core/src/**/*.ts"],
    ignores: ["packages/core/src/{food,training,money,engines,kinds}/**"],
    rules: { "lifeos/no-type-key-compare": "error" },
  },
  {
    files: [
      "{packages/core,shells/web}/src/**/*.test.{ts,tsx}",
      "{packages/core,shells/web}/src/**/testing/**",
    ],
    rules: Object.fromEntries(Object.keys(SCREEN_RULES).map((r) => [r, "off"])),
  },
  // What the tests share has one home, and never enters the app (W-225).
  {
    files: ["{packages/core,shells/web}/src/**/*.test.{ts,tsx}"],
    rules: { "lifeos/no-own-fake-day": "error", "lifeos/no-own-undo-loop": "error" },
  },
  {
    files: ["{packages/core,packages/app,shells/web}/src/**/*.{ts,tsx}"],
    ignores: [
      "**/*.test.{ts,tsx}",
      "**/test-*.ts",
      // only tests import these three: random inputs, the undo loop, rows
      "packages/core/src/verbs/catalog-inputs.ts",
      "packages/core/src/verbs/property.ts",
      "packages/core/src/read/seed.ts",
    ],
    plugins: { lifeos: fitness },
    rules: { "lifeos/no-test-helper-in-app": "error" },
  },
  {
    files: ["packages/core/src/engines/**/*.ts"],
    rules: restrict([
      { group: FRAMEWORK, message: "core/ is framework-free (ADR-0001)." },
      { group: UPWARD, message: "core/ imports only core/ (ADR-0002)." },
      {
        group: DATABASE,
        message: "engines are pure functions: no database (ADR-0053, ADR-0057).",
      },
    ]),
  },
);
