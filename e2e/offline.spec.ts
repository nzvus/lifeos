/**
 * Oggi opens with no network (W-237 A2, ADR-0070): the switch's level «oggi» turned on once with
 * the network; then the server stopped, the network cut and the browser started again, `/oggi`
 * and another day are drawn from the device, equal to what the server drew before. Another day is
 * no request at all; back and forward work; what needs the network says so and the page stays.
 * Made-up data (`made-up.ts`), the clock at `NOW`; run by `playwright.offline.config.ts`.
 */
import { chromium, expect, test, type Page } from "@playwright/test";
import { NOW } from "./places";
import {
  begin,
  channel,
  context,
  drink,
  drunk,
  drunkBefore,
  finish,
  kept,
  open,
  says,
  serverDown,
  serverUp,
  signIn,
  turnOn,
  URL0,
} from "./offline";

const TODAY = "/oggi";
const BEFORE = "/oggi/2026-12-15";

test.describe.configure({ mode: "serial" });
let page: Page;
const drawn: Record<string, string[]> = {};

test.beforeAll(async () => {
  page = await begin();
});
test.afterAll(finish);

test("once with the network: the server's days, then the level turned on", async () => {
  await signIn(page);
  for (const day of [TODAY, BEFORE]) {
    await page.goto(URL0 + day);
    await page.waitForLoadState("networkidle");
    drawn[day] = await says(page);
    expect(drawn[day]!.length).toBeGreaterThan(80);
  }
  await turnOn(page);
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
  // the start's own send, made once the database is open: after the day is drawn
  // (listened for once the page before has gone, whose own retry is another send)
  await page.goto(URL0 + TODAY, { waitUntil: "commit" });
  const started = page.waitForRequest(URL0 + "/api/sync");
  await expect(page.locator("h1")).toBeVisible();
  await started;
  const asked: string[] = [];
  // the drawings of the hours to come load their code once, from the kept files, the worker idle
  page.on("request", (r) => {
    if (!/\/day-html-\w+\.js$/.test(r.url())) asked.push(r.url());
  });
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
  const before = await drunkBefore(page);
  await drink(page);
  await expect.poll(() => drunk(page)).not.toEqual(before);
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
    // the water's: a pasto's head, once open, is a link that says no «expanded»
    const box = page
      .locator("main .k-head[aria-expanded]")
      .filter({ has: page.getByText("Acqua", { exact: true }) });
    await box.click();
    await expect(box).toHaveAttribute("aria-expanded", "true");
    await box.evaluate((e) => e.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(800);
    const top = () => box.evaluate((e) => Math.round(e.getBoundingClientRect().top));
    const [was, at, y] = [
      await drunk(page),
      await top(),
      await page.evaluate(() => scrollY),
    ];
    expect(y).toBeGreaterThan(100);
    await drink(other);
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect.poll(() => drunk(page)).not.toEqual(was);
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

/** Each page load from here on: a document asked for; the router's own moves write only the address. */
const loadsOf = (at: Page) => {
  const loads: string[] = [];
  at.on("request", (r) => {
    if (r.isNavigationRequest() && r.frame() === at.mainFrame())
      loads.push(new URL(r.url()).search);
  });
  return loads;
};

test("with the network, a device that cannot draw: the server's day, by itself, once", async () => {
  await page.evaluate(() => localStorage.setItem("lifeos.locale.out", "1"));
  const loads = loadsOf(page);
  await page.goto(URL0 + BEFORE).catch(() => {});
  await page.waitForURL((u) => u.search === "?via=server");
  // the weather is only the server's to draw
  await expect(page.locator(".k-wxt")).toBeVisible();
  await page.waitForTimeout(3000);
  expect(loads).toEqual([""]);
});

test("no network and a device that cannot draw: it says so, and does not load again", async () => {
  await context.setOffline(true);
  await page.evaluate(() => localStorage.setItem("lifeos.locale.out", "1"));
  const loads = loadsOf(page);
  await page.goto(URL0 + TODAY);
  await expect(page.getByText("La rete non risponde.")).toBeVisible();
  await page.waitForTimeout(3000);
  expect(loads).toEqual([""]);
  await context.setOffline(false);
});

/** The page kept on the device, once its worker's sync has gone through. */
const drawnHere = (at: Page) =>
  expect
    .poll(
      async () => {
        await at.goto(URL0 + TODAY);
        await at.waitForTimeout(1500);
        return (await kept(at)) && new URL(at.url()).search === "";
      },
      { timeout: 60_000 },
    )
    .toBe(true);

test("a newer tab takes the device: the older one goes to the server's day, by itself", async () => {
  await drawnHere(page);
  const newer = await context.newPage();
  await newer.goto(URL0 + TODAY);
  await expect(newer.locator(".k-week")).toBeVisible();
  await page.waitForURL((u) => u.search === "?via=server", { timeout: 20_000 });
  await expect(page.locator(".k-wxt")).toBeVisible();
  expect(await kept(newer)).toBe(true);
  await newer.close();
});

test("the device's worker does not load: the server's day, not a page that waits", async () => {
  const other = await context.newPage();
  await other.addInitScript(() => {
    const Real = window.Worker;
    window.Worker = class extends Real {
      constructor(url: string | URL, o?: WorkerOptions) {
        super(String(url) + ".missing", o);
      }
    };
  });
  await other.goto(URL0 + TODAY).catch(() => {});
  await other.waitForURL((u) => u.search === "?via=server", { timeout: 20_000 });
  await expect(other.locator(".k-wxt")).toBeVisible();
  await other.close();
});

test("«Esci» shuts the diary at once, with no network too; signed in again, it comes back", async () => {
  await drawnHere(page);
  await page.goto(URL0 + "/profilo");
  await page.getByRole("button", { name: "Esci", exact: true }).click();
  await page.waitForURL((u) => u.pathname === "/sign-in");
  await context.setOffline(true);
  await page.goto(URL0 + TODAY);
  await expect(page.getByText("La rete non risponde.")).toBeVisible();
  await expect(page.locator("h1")).toHaveCount(0);
  await context.setOffline(false);
  await signIn(page);
  await drawnHere(page);
});

test("«?locale=no»: the server's page again, the push's worker stays, nothing kept", async () => {
  await page.goto(URL0 + TODAY + "?locale=no");
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const reg = await navigator.serviceWorker.getRegistration("/");
        const files = (await caches.keys()).filter((n) => n.startsWith("oggi-"));
        // the push's own, at a number where its place was not free at once (`device/tend.ts`)
        const plain = /\/sw\.js(\?\d+)?$/.test(reg?.active?.scriptURL ?? "");
        return [plain, !!reg?.waiting, files.length];
      }),
    )
    .toEqual([true, false, 0]);
  await page.goto(URL0 + TODAY);
  expect(await kept(page)).toBe(false);
});
