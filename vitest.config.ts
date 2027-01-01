/** lifeos v2 tests (`npm test`): next to the code, `foo.ts` + `foo.test.ts`. */
import os from "node:os";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { BySeconds } from "./scripts/test-parts";
import { ownTmp } from "./scripts/test-tmp";

// Before vitest asks for a folder of its own (the kit's config imports this file, so it too).
ownTmp();

/** The local cap on vitest's workers (the 20 Dec freeze; `scripts/guards.test.mjs`). */
export const LOCAL_MAX_WORKERS = 6;

/**
 * Under the cap, the memory free when the run starts decides, as in the push guard
 * (`scripts/hooks/guard.py` `workers`): 2 GB a worker, 4 GB left to the rest, one at least. So a
 * run started by hand has the limit too (22 Dec: two at once left the laptop 2 GB of 31).
 */
export const localWorkers = (freeBytes = os.freemem()): number =>
  Math.max(1, Math.min(LOCAL_MAX_WORKERS, Math.floor((freeBytes / 2 ** 30 - 4) / 2)));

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
    // The run's folder of migrated databases (core/db/test-db.ts).
    globalSetup: "packages/core/src/db/test-setup.ts",
    include: [
      "packages/core/src/**/*.test.ts",
      "packages/app/src/**/*.test.ts",
      "shells/web/src/**/*.test.ts",
      "eslint/**/*.test.mjs",
      "scripts/**/*.test.mjs",
    ],
    // As v1's: a PGlite test database takes seconds to create when CI runs every file at
    // once; 10 s timed out a beforeAll (food.test.ts, 2026-10-24).
    // At most 6 workers on a PC (about 0,7 GiB each with PGlite): on 20 Dec two runs at once
    // (a session's and the Stop hook's, 29 workers on 20 cores) froze the desktop for 8 minutes.
    // CI keeps vitest's default (its runner is small).
    ...(process.env.CI ? {} : { maxWorkers: localWorkers() }),
    sequence: { sequencer: BySeconds },
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
