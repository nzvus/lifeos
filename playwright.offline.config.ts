/**
 * Oggi with no network (W-237 A2), in a browser on the built app: `npm run build` first, then
 *
 *   E2E_CHANNEL=chrome npx playwright test -c playwright.offline.config.ts
 *
 * CI runs it on every pull request marked ready and on main (`offline` in `ci.yml`).
 * Apart from `playwright.config.ts`: its build has no device's worker (a bare `next build`), and
 * these tests start and stop the server themselves (`e2e/offline.ts`). The made-up account's
 * data, never the user's.
 */
import { defineConfig } from "@playwright/test";
import { freePort } from "./scripts/free-port";

// a port of this run's own, chosen once: the tests' process finds it in the environment
process.env.E2E_PORT ??= String(await freePort());

export default defineConfig({
  testDir: "e2e",
  testMatch: /offline(-writes|-whole|-start|-early|-leave|-held|-taps)?\.spec\.ts/,
  timeout: 180_000,
  workers: 1,
  reporter: "list",
  // a red test leaves what the page and the network said: some are red once in a few runs only
  use: { trace: "retain-on-failure" },
});
