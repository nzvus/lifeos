/**
 * Oggi opens with no network (W-237 A2, ADR-0070): the switch's level «oggi» turned on once with
 * the network; then the server stopped, the network cut and the browser started again, `/oggi`
 * and another day are drawn from the device, equal to what the server drew before. Another day is
 * no request at all; back and forward work; what needs the network says so and the page stays.
 * Made-up data (`made-up.ts`), the clock at `NOW`; run by `playwright.offline.config.ts`.
 */
import { expect, test, type Page } from "@playwright/test";
import {
  begin,
  context,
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
  await page.getByRole("button", { name: "Aggiungi 250 ml di acqua" }).click();
  await expect(page.getByText("Acqua · 250 ml")).toBeVisible();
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

test("with the network, a device that cannot draw: the server's day, by itself, once", async () => {
  await page.evaluate(() => localStorage.setItem("lifeos.locale.out", "1"));
  const loads: string[] = [];
  page.on("framenavigated", (f) => loads.push(new URL(f.url()).search));
  await page.goto(URL0 + BEFORE).catch(() => {});
  await page.waitForURL((u) => u.search === "?via=server");
  // the weather is only the server's to draw
  await expect(page.locator(".k-wxt")).toBeVisible();
  await page.waitForTimeout(3000);
  expect(loads).toEqual(["", "?via=server"]);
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
