/**
 * Oggi with no network (W-237 A2), in a browser on the built app: `npm run build` first, then
 *
 *   E2E_CHANNEL=chrome npx playwright test -c playwright.offline.config.ts
 *
 * Apart from `playwright.config.ts`: its build has no device's worker (a bare `next build`), and
 * these tests start and stop the server themselves (`e2e/offline.ts`). The made-up account's
 * data, never the user's.
 */
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  testMatch: /offline(-writes|-whole|-start|-early|-leave)?\.spec\.ts/,
  timeout: 180_000,
  workers: 1,
  reporter: "list",
});
