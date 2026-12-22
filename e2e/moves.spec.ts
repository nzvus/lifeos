// The app's moves against a page load, in a browser (DT-62, change 2026-12-13-send-changed 6d).
import { expect, test, type Page } from "@playwright/test";

/** A plain tap on a link of the page, wherever it stands: the layout's own handler takes it. */
const move = async (page: Page, href: string) => {
  await page.evaluate((to) => {
    const a = document.createElement("a");
    a.href = to;
    document.querySelector(".k-shell")!.append(a);
    a.click();
    a.remove();
  }, href);
  await page.waitForURL("**" + href);
};
const HOW = "/oggi/andamento/come-valutiamo";

test("a move to a criterion lands on it and rings it, as its address does (DT-62)", async ({
  page,
}) => {
  await page.goto("/oggi");
  await page.waitForLoadState("networkidle");
  await move(page, HOW + "?modello=food#c-variety");
  const it = page.locator("#c-variety");
  await expect(it).toBeInViewport();
  await expect(it).toHaveCSS("box-shadow", /2px/);
});

test("a page with no held list, reloaded, then Oggi by a move: drawn (DT-62)", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/oggi");
  await expect.poll(() => page.evaluate(() => document.cookie)).toMatch(/held=\w/);
  await move(page, HOW);
  await expect(page.locator(".k-crit").first()).toBeVisible();
  await page.reload();
  await page.waitForLoadState("networkidle");
  expect(await page.evaluate(() => document.cookie)).not.toMatch(/held=\w/);
  await move(page, "/oggi");
  await expect(page.locator("main.k-page")).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(errors).toEqual([]);
});
