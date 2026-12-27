/**
 * The kit gallery photographed (PAT-94, change 2026-11-06-guards): every phase 3 piece, dark,
 * at 390 and 320 px, compared with the committed images in `e2e/kit.spec.ts-snapshots/`.
 * The app runs as built for production on a fresh PGlite folder: no database, no secret.
 *
 *   npm run shots            compare (CI)
 *   npm run shots:update     rewrite the images after a wanted change; look at them
 */
import { defineConfig, devices } from "@playwright/test";
import { MADE_UP, NOW } from "./e2e/places";
import { freePort } from "./scripts/free-port";

const env = {
  BETTER_AUTH_SECRET: "e2e-secret-only-for-the-kit-photos-0123456789",
  ALLOW_SIGNUP: "true",
  KIT_GALLERY: "true",
  NEXT_TELEMETRY_DISABLED: "1",
};
// By hand, on a computer without Playwright's Chromium (E2E_CHANNEL=chrome) or on the two
// servers already up (E2E_REUSE=1), while the measure is being written; CI sets neither.
const channel = process.env.E2E_CHANNEL;
const reuseExistingServer = !!process.env.E2E_REUSE;
// The two servers' ports: free ones, so two worktrees run at once; the fixed ones in CI and for the
// servers a person has started. Chosen once: each worker loads this file again and finds them in the
// environment.
const fixed = !!process.env.CI || reuseExistingServer;
process.env.E2E_PORT ??= String(fixed ? 3300 : await freePort());
process.env.E2E_MADE_UP_PORT ??= String(fixed ? MADE_UP.port : await freePort());
const PORT = Number(process.env.E2E_PORT);

/** Its own config: a build with the device's worker. A project's own list replaces the shared one. */
const OFFLINE = /offline(-\w+)?\.spec\.ts/;

export default defineConfig({
  testDir: "e2e",
  testIgnore: OFFLINE,
  globalSetup: "./e2e/setup.ts",
  timeout: 60_000,
  // One worker: the sign-up and the sheets share one database and one server.
  workers: 1,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  expect: {
    // A count, never a share of the photo: 1 % let up to 5.700 pixels pass, and the seven dots with
    // them (W-280). Measured on all 108 photos: three runs differ by no pixel at this colour step;
    // seven dim 4 px dots are 42 at least, a piece moved by 2 px 73, by 1 px 12. At Playwright's own
    // step, 0.2, the dim dots are none.
    toHaveScreenshot: {
      maxDiffPixels: 10,
      threshold: 0.05,
      animations: "disabled",
      caret: "hide",
    },
  },
  use: {
    baseURL: `http://localhost:${PORT}`,
    colorScheme: "dark",
    storageState: "test-results/.auth.json",
    ...(channel ? { channel } : {}),
    // letters in greys on every computer: with LCD text they take coloured rims where it is set
    launchOptions: { args: ["--disable-lcd-text"] },
  },
  // 360: his phone; its places are measured, the gallery's photos stay at two widths
  projects: [390, 320, 360].map((width) => ({
    name: String(width),
    ...(width === 360 ? { testMatch: "layout.spec.ts" } : {}),
    // it sets its own width, his phone's: once is enough
    ...(width === 320 ? { testIgnore: [OFFLINE, "holds.spec.ts"] } : {}),
    use: {
      ...devices["iPhone 13"],
      viewport: { width, height: 844 },
      browserName: "chromium",
    },
  })),
  // one after the other: the first builds the app both run
  webServer: [
    {
      command: `rm -rf .pglite-e2e && npx next build shells/web && npx next start shells/web -p ${PORT}`,
      url: `http://localhost:${PORT}/sign-in`,
      timeout: 300_000,
      reuseExistingServer,
      env: {
        ...env,
        PGLITE_DIR: ".pglite-e2e",
        BETTER_AUTH_URL: `http://localhost:${PORT}`,
      },
    },
    {
      // the made-up account's own (e2e/made-up.ts), its clock at NOW, no outside service asked
      command: `npx tsx e2e/made-up.ts ${MADE_UP.dir} && node --import ./scripts/floors/serve.mjs node_modules/next/dist/bin/next start shells/web -p ${MADE_UP.port}`,
      url: `${MADE_UP.url}/sign-in`,
      timeout: 60_000,
      reuseExistingServer,
      env: {
        ...env,
        PGLITE_DIR: MADE_UP.dir,
        BETTER_AUTH_URL: MADE_UP.url,
        FLOORS_NOW: NOW,
      },
    },
  ],
});
