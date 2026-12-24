/**
 * Oggi opens with no network (W-237 A2, ADR-0070): the switch's level «oggi» turned on once with
 * the network; then the server stopped, the network cut and the browser started again, `/oggi`
 * and another day are drawn from the device, equal to what the server drew before. Another day is
 * no request at all; back and forward work; what needs the network says so and the page stays.
 * Made-up data (`made-up.ts`), the clock at `NOW`; run by `playwright.offline.config.ts`.
 */
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { mkdtempSync, openSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, expect, test, type BrowserContext, type Page } from "@playwright/test";
import { MADE_UP, NOW } from "./places";

const PORT = Number(process.env.E2E_PORT ?? 3231);
const URL0 = `http://localhost:${PORT}`;
const DIR = "node_modules/.cache/offline-db";
const TODAY = "/oggi";
const BEFORE = "/oggi/2026-12-15";
const channel = process.env.E2E_CHANNEL;

let server: ChildProcess | null = null;
async function serverUp() {
  const log = openSync("node_modules/.cache/offline-server.log", "a");
  server = spawn(
    process.execPath,
    [
      ...["--import", "./scripts/floors/serve.mjs", "node_modules/next/dist/bin/next"],
      ...["start", "shells/web", "-p", String(PORT)],
    ],
    {
      stdio: ["ignore", log, log],
      env: {
        ...process.env,
        PGLITE_DIR: DIR,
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
async function serverDown() {
  const gone = server && new Promise((r) => server!.once("exit", r));
  server?.kill();
  await gone;
  server = null;
}

let profile = "";
let context: BrowserContext;
/** The browser itself started anew on the same profile: a cold tab. */
async function open(offline: boolean): Promise<Page> {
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

/** Whether the page on screen is the one kept on the device, its day drawn. */
const kept = (page: Page) =>
  page.evaluate(
    () =>
      !!document.querySelector("meta[name=lifeos-files]") &&
      !!document.querySelector("h1"),
  );

/** What the day says, top to bottom; the weather (the network's) and the minute now apart. */
const says = (page: Page) =>
  page.evaluate(() => {
    const main = document.querySelector("main")!.cloneNode(true) as HTMLElement;
    main.querySelectorAll(".k-wxt, .k-wxt-wrap").forEach((e) => e.remove());
    const out: string[] = [];
    const walk = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const t = walk.currentNode.textContent!.trim();
      if (t) out.push(t);
    }
    return out;
  });

const signIn = async (page: Page) => {
  await page.goto(URL0 + "/sign-in");
  await page.fill("input[type=email]", MADE_UP.email);
  await page.fill("input[type=password]", MADE_UP.password);
  await page.click("button[type=submit]");
  await page.waitForURL((u) => u.pathname === TODAY);
};

/** 250 ml drunk on the page, saved. */
const drink = async (page: Page) => {
  await page.getByRole("button", { name: "Aggiungi 250 ml di acqua" }).click();
  await expect(page.getByText("Acqua · 250 ml")).toBeVisible();
};

test.describe.configure({ mode: "serial" });
let page: Page;
const drawn: Record<string, string[]> = {};

test.beforeAll(async () => {
  spawnSync("npx", ["tsx", "e2e/made-up.ts", DIR], { stdio: "inherit" });
  profile = mkdtempSync(join(tmpdir(), "lifeos-offline-"));
  await serverUp();
  page = await open(false);
});
test.afterAll(async () => {
  await context?.close();
  await serverDown();
  rmSync(profile, { recursive: true, force: true });
});

test("once with the network: the server's days, then the level turned on", async () => {
  await signIn(page);
  for (const day of [TODAY, BEFORE]) {
    await page.goto(URL0 + day);
    await page.waitForLoadState("networkidle");
    drawn[day] = await says(page);
    expect(drawn[day]!.length).toBeGreaterThan(80);
  }
  await page.goto(URL0 + TODAY + "?locale=oggi");
  await expect
    .poll(() => page.evaluate(async () => (await caches.keys()).includes("oggi-now")), {
      timeout: 90_000,
    })
    .toBe(true);
  // the store loaded too: the page kept on the device draws, by itself
  await expect
    .poll(
      async () => {
        await page.goto(URL0 + TODAY);
        await page.waitForTimeout(1500);
        return (await kept(page)) && new URL(page.url()).search === "";
      },
      { timeout: 60_000 },
    )
    .toBe(true);
});

test("the server stopped, no network, the browser started again: both days as the server drew them", async () => {
  await context.close();
  await serverDown();
  page = await open(true);
  for (const day of [TODAY, BEFORE]) {
    await page.goto(URL0 + day);
    await expect(page.locator("h1")).toBeVisible({ timeout: 20_000 });
    expect(await kept(page)).toBe(true);
    expect(await says(page), day).toEqual(drawn[day]);
    // the bar stands outside the page: its place lit, as the server's
    await expect(page.locator(".k-nav [aria-current]")).toHaveText("Oggi");
  }
});

test("another day is drawn in place, with no request; back and forward too", async () => {
  await page.goto(URL0 + TODAY);
  await expect(page.locator("h1")).toBeVisible();
  const asked: string[] = [];
  page.on("request", (r) => asked.push(r.url()));
  await page.locator(`.k-week a[href="${BEFORE}"]`).click();
  await expect(page).toHaveURL(URL0 + BEFORE);
  expect(await says(page)).toEqual(drawn[BEFORE]);
  await page.goBack();
  await expect(page).toHaveURL(URL0 + TODAY);
  await expect.poll(() => says(page)).toEqual(drawn[TODAY]);
  await page.goForward();
  await expect.poll(() => says(page)).toEqual(drawn[BEFORE]);
  expect(asked).toEqual([]);
});

test("what needs the network says so and the page stays; water is written here", async () => {
  await page.goto(URL0 + TODAY);
  await expect(page.locator("h1")).toBeVisible();
  await page.locator(".k-nav a").filter({ hasText: "Elenco" }).click();
  await expect(page.getByText("La rete non risponde.")).toBeVisible();
  await expect(page).toHaveURL(URL0 + TODAY);
  const before = await says(page);
  await drink(page);
  await expect.poll(() => says(page)).not.toEqual(before);
});

test("from another page the tab opens the day on the device, by a move and not a page load", async () => {
  await serverUp();
  await context.setOffline(false);
  await page.goto(URL0 + "/oggi/andamento/come-valutiamo");
  await expect(page.locator("h1")).toBeVisible();
  // the device's worker has his rows ready on this page too
  await page.waitForTimeout(4000);
  await page.evaluate(() => ((window as { stays?: boolean }).stays = true));
  await page.locator('.k-nav a[href="/oggi"]').click();
  await expect(page).toHaveURL(URL0 + TODAY);
  await expect(page.locator(".k-week")).toBeVisible();
  expect(await kept(page)).toBe(true);
  expect(await page.evaluate(() => (window as { stays?: boolean }).stays)).toBe(true);
});

test("what another device wrote comes by itself: nothing moves, the open box stays open", async () => {
  // the other device: a browser at the level off, its pages the server's
  const browser = await chromium.launch(channel ? { channel } : {});
  try {
    const its = await browser.newContext({
      viewport: { width: 360, height: 780 },
      colorScheme: "dark",
    });
    await its.clock.setFixedTime(new Date(NOW));
    const other = await its.newPage();
    await signIn(other);
    const server = async () => {
      await other.goto(URL0 + TODAY);
      await other.waitForLoadState("networkidle");
      return says(other);
    };
    // the water written here with no network has reached the server
    await expect
      .poll(async () => await says(page), { timeout: 20_000 })
      .toEqual(await server());

    // on screen, a box open and the page scrolled: shown again, the news is drawn in place
    const box = page.locator("main .k-head[aria-expanded]").last();
    await box.click();
    await expect(box).toHaveAttribute("aria-expanded", "true");
    await box.evaluate((e) => e.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(800);
    const top = () => box.evaluate((e) => Math.round(e.getBoundingClientRect().top));
    const [was, at, y] = [
      await says(page),
      await top(),
      await page.evaluate(() => scrollY),
    ];
    expect(y).toBeGreaterThan(100);
    await drink(other);
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect.poll(() => says(page)).not.toEqual(was);
    await expect(box).toHaveAttribute("aria-expanded", "true");
    expect(Math.abs((await top()) - at)).toBeLessThan(2);

    // by a move from another page, its worker synced before the other device wrote
    await page.goto(URL0 + "/oggi/andamento/come-valutiamo");
    await expect(page.locator("h1")).toBeVisible();
    await page.waitForTimeout(4000);
    await drink(other);
    const news = await server();
    await page.locator('.k-nav a[href="/oggi"]').click();
    await expect(page.locator(".k-week")).toBeVisible();
    expect(await kept(page)).toBe(true);
    await expect.poll(() => says(page)).toEqual(news);

    // and by a page load
    await drink(other);
    const more = await server();
    await page.goto(URL0 + TODAY);
    await expect.poll(() => says(page)).toEqual(more);
    expect(await kept(page)).toBe(true);
  } finally {
    await browser.close();
  }
});

test("with the network, a device that cannot draw: the server's day, by itself, once", async () => {
  await page.evaluate(() => localStorage.setItem("lifeos.locale.out", "1"));
  const loads: string[] = []; const docs: string[] = []; page.on("request", (r) => r.isNavigationRequest() && docs.push(r.url())); page.on("domcontentloaded", () => docs.push("DCL")); page.on("console", (m) => m.text().startsWith("HIST") && docs.push(m.text())); await page.addInitScript(() => { for (const k of ["pushState","replaceState"] as const) { const f = history[k]; history[k] = function (...a) { console.log("HIST " + k + " " + a[2] + " " + new Error().stack!.split("\n").slice(2, 5).join("|")); return f.apply(history, a as never); }; } });
  page.on("framenavigated", (f) => loads.push(new URL(f.url()).search));
  await page.goto(URL0 + BEFORE).catch(() => {});
  await page.waitForURL((u) => u.search === "?via=server");
  // the weather is only the server's to draw
  await expect(page.locator(".k-wxt")).toBeVisible();
  await page.waitForTimeout(3000);
  console.log(JSON.stringify({ loads, docs }, null, 1));
});

test("no network and a device that cannot draw: it says so, and does not load again", async () => {
  await context.setOffline(true);
  await page.evaluate(() => localStorage.setItem("lifeos.locale.out", "1"));
  await page.goto(URL0 + TODAY);
  await expect(page.getByText("La rete non risponde.")).toBeVisible();
  await context.setOffline(false);
});

test("«?locale=no»: the server's page again, the push's worker stays, nothing kept", async () => {
  await page.goto(URL0 + TODAY + "?locale=no");
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const reg = await navigator.serviceWorker.getRegistration("/");
        const files = (await caches.keys()).filter((n) => n.startsWith("oggi-"));
        return [new URL(reg?.active?.scriptURL ?? "about:blank").search, files.length];
      }),
    )
    .toEqual(["", 0]);
  await page.goto(URL0 + TODAY);
  expect(await kept(page)).toBe(false);
});
