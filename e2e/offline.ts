/**
 * What the two tests of Oggi with no network share (`offline.spec.ts`, `offline-writes.spec.ts`;
 * W-237, ADR-0070): the built app's server on the made-up account, started and stopped by the
 * test, and a browser on one profile, opened anew as a cold tab.
 */
import { execFileSync, spawn, spawnSync, type ChildProcess } from "node:child_process";
import { mkdtempSync, openSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { chromium, expect, type BrowserContext, type Page } from "@playwright/test";
import { MADE_UP, NOW } from "./places";

const PORT = Number(process.env.E2E_PORT); // `playwright.offline.config.ts`
export const URL0 = `http://localhost:${PORT}`;
/** This run's own, so two runs of one tree never share it. */
const DIR = `node_modules/.cache/offline-db-${PORT}`;
export const channel = process.env.E2E_CHANNEL;

const HELD = DIR + ".held";
/** The server takes no sync from any browser, as with no network, till it is freed. */
export const holdSync = () => writeFileSync(HELD, "");
export const freeSync = () => rmSync(HELD, { force: true });

let server: ChildProcess | null = null;
export async function serverUp() {
  const log = openSync("node_modules/.cache/offline-server.log", "a");
  server = spawn(
    process.execPath,
    [
      ...["--import", "./scripts/floors/serve.mjs", "--import", "./e2e/hold-sync.mjs"],
      "node_modules/next/dist/bin/next",
      ...["start", "shells/web", "-p", String(PORT)],
    ],
    {
      stdio: ["ignore", log, log],
      env: {
        ...process.env,
        PGLITE_DIR: DIR,
        HOLD_SYNC: HELD,
        FLOORS_NOW: NOW,
        BETTER_AUTH_URL: URL0,
        BETTER_AUTH_SECRET: "e2e-secret-only-for-the-kit-photos-0123456789",
        NEXT_TELEMETRY_DISABLED: "1",
      },
    },
  );
  await expect
    .poll(
      () =>
        fetch(URL0 + "/sign-in").then(
          (r) => r.status,
          () => 0,
        ),
      { timeout: 60_000 },
    )
    .toBe(200);
}
export async function serverDown() {
  const gone = server && new Promise((r) => server!.once("exit", r));
  server?.kill();
  await gone;
  server = null;
}

let profile = "";
export let context: BrowserContext;
/** The browser itself started anew on the same profile: a cold tab. */
export async function open(offline: boolean): Promise<Page> {
  context = await chromium.launchPersistentContext(profile, {
    ...(channel ? { channel } : {}),
    viewport: { width: 360, height: 780 },
    colorScheme: "dark",
    hasTouch: true,
  });
  await context.clock.setFixedTime(new Date(NOW));
  await context.setOffline(offline);
  return context.pages()[0] ?? context.newPage();
}

/**
 * The whole browser killed, not closed: what it had not yet put on the disk is gone. Its cookies and
 * its `localStorage` go there seconds later, so close it once after a sign-in, before this.
 */
export async function kill() {
  const own = ["-o", "-f", "--", "--user-data-dir=" + profile];
  process.kill(Number(execFileSync("pgrep", own).toString()), "SIGKILL");
  await new Promise((r) => setTimeout(r, 700));
  await context.close().catch(() => {});
  rmSync(join(profile, "SingletonLock"), { force: true });
}

/** The day drawn ahead (`offline-early.spec.ts`) has given its place to the live one, if it was there. */
export const live = (page: Page) =>
  expect(page.locator("#lifeos-early > *")).toHaveCount(0, { timeout: 20_000 });

/** Whether the page on screen is the one kept on the device, its day drawn. */
export async function kept(page: Page): Promise<boolean> {
  await live(page);
  return page.evaluate(
    () =>
      !!document.querySelector("meta[name=lifeos-files]") &&
      !!document.querySelector("h1"),
  );
}

/**
 * What the day says, top to bottom; the weather (the network's) and the minute now apart: the
 * server's clock runs on from `NOW` while the page's stands, a minute apart on a slow machine.
 */
export async function says(page: Page): Promise<string[]> {
  await live(page);
  return page.evaluate(() => {
    const main = document.querySelector("main")!.cloneNode(true) as HTMLElement;
    main.querySelectorAll(".k-wxt, .k-wxt-wrap, .k-now").forEach((e) => e.remove());
    const out: string[] = [];
    const walk = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const t = walk.currentNode.textContent!.trim();
      if (t) out.push(t);
    }
    return out;
  });
}

/** The made-up account's database, a new profile, the server up, the browser open. */
export async function begin(): Promise<Page> {
  spawnSync("npx", ["tsx", "e2e/made-up.ts", DIR], { stdio: "inherit" });
  profile = mkdtempSync(join(tmpdir(), "lifeos-offline-"));
  await serverUp();
  return open(false);
}
export async function finish() {
  await context?.close();
  await serverDown();
  rmSync(profile, { recursive: true, force: true });
  freeSync();
  rmSync(DIR, { recursive: true, force: true });
}

export async function signIn(page: Page) {
  await page.goto(URL0 + "/sign-in");
  await page.fill("input[type=email]", MADE_UP.email);
  await page.fill("input[type=password]", MADE_UP.password);
  await page.click("button[type=submit]");
  await page.waitForURL((u) => u.pathname === "/oggi");
}

type Row = Record<string, unknown>;
/** The rows the server holds of whoever is signed in there, as a device's first load asks. */
export async function loaded(
  at: BrowserContext,
): Promise<{ owner: { id: string }; tables: Record<string, Row[]> }> {
  const r = await at.request.get(URL0 + "/api/sync/load");
  expect(r.status()).toBe(200);
  return JSON.parse(gunzipSync(await r.body()).toString()) as never;
}
/** The glasses the server holds. */
export const glasses = async (at: BrowserContext) =>
  (await loaded(at)).tables["entries"]!.filter(
    (e) => e["kind"] === "water" && !e["deletedAt"],
  ).length;
/**
 * What the water's box says was drunk, of how much; nothing while its part of the day is shut.
 * To see a glass come: the whole page (`says`) may change for another thing, a moment before.
 */
export const drunk = (at: Page) =>
  at
    .locator('main [role=img][aria-label^="acqua "]')
    .evaluateAll((all) => all.map((e) => e.getAttribute("aria-label")));
/** The made-up day's own water, before any glass of a test. */
const OWN = ["acqua 1,1\u00a0/\u00a02\u00a0L"];
/**
 * A glass drawn: neither what was read `before`, nor the day's own water. That was nothing while its
 * part was shut; the glass opens another part, where the old sum may stand for a moment.
 */
export const glassDrawn = (at: Page, before: unknown) =>
  expect
    .poll(async () => {
      const now = JSON.stringify(await drunk(at));
      return [[], OWN, before].every((old) => now !== JSON.stringify(old));
    })
    .toBe(true);
/** 250 ml drunk on the page, said so. */
export const drink = async (page: Page) => {
  await page.getByRole("button", { name: "Aggiungi 250 ml di acqua" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Acqua · 250 ml" }),
  ).toBeVisible();
};

/** The level «oggi» turned on: the files kept, then his rows loaded and the day drawn here. */
export async function turnOn(page: Page) {
  await page.goto(URL0 + "/oggi?locale=oggi");
  await expect
    .poll(() => page.evaluate(async () => (await caches.keys()).includes("oggi-now")), {
      timeout: 90_000,
    })
    .toBe(true);
  // the store loaded too: the page kept on the device draws, by itself. Each look longer than the
  // one before: on a slow computer a page gone after 3 s, again and again, never ends making the
  // store (red at 60 s in 3 of 15 runs of CI, the run's first)
  let look = 1500;
  await expect
    .poll(
      async () => {
        await page.goto(URL0 + "/oggi");
        await page.waitForTimeout(look);
        look = Math.min(look * 1.5, 10_000);
        return (await kept(page)) && new URL(page.url()).search === "";
      },
      { timeout: 60_000 },
    )
    .toBe(true);
}

/** Another tab holds the store's file and does not let go, as one the phone froze. */
export async function hold(): Promise<Page> {
  const tab = await context.newPage();
  await tab.goto(URL0 + "/robots.txt");
  const got = await tab.evaluate(async () => {
    const src = `(async()=>{const r=await navigator.storage.getDirectory();const f=await(await r.getDirectoryHandle("lifeos")).getFileHandle("state.txt");for(let n=0;n<100;n++){try{self.f=await f.createSyncAccessHandle();return postMessage(true)}catch{await new Promise(d=>setTimeout(d,100))}}postMessage(false)})()`;
    const w = new Worker(URL.createObjectURL(new Blob([src])));
    (window as Window & { held?: Worker }).held = w;
    return new Promise((done) => (w.onmessage = (e) => done(e.data)));
  });
  expect(got).toBe(true);
  return tab;
}
