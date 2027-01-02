/**
 * A tap on the day drawn ahead (`offline-early.spec.ts`) while another tab holds the store, as one
 * the phone froze (ADR-0070, W-237, W-279): the live day never comes from the device. With the
 * network the server's page takes its place and the tap is done there, once. Made-up data; run by
 * `playwright.offline.config.ts`.
 */
import { expect, test, type Page } from "@playwright/test";
import { begin, context, finish, glasses, hold, signIn, turnOn, URL0 } from "./offline";

let page: Page;
test.beforeAll(async () => {
  page = await begin();
});
test.afterAll(finish);

test("the store held by a frozen tab: a tap on the day drawn ahead is done by the server's page, once", async () => {
  await signIn(page);
  await turnOn(page);
  // the hours to come drawn, and kept
  await page.goto(URL0 + "/oggi");
  await expect(page.locator(".k-week")).toBeVisible();
  await page.waitForTimeout(5000);
  const had = await glasses(context);
  await page.goto("about:blank");
  const tab = await hold();
  await page.addInitScript(() => {
    const look = () => {
      const early = document.querySelector<HTMLElement>("#lifeos-early");
      const glass = early?.querySelector<HTMLElement>(
        '[aria-label="Aggiungi 250 ml di acqua"]',
      );
      if (!glass) return void requestAnimationFrame(look);
      if (early!.hidden) return;
      (window as { tapped?: boolean }).tapped = true;
      glass.click();
    };
    requestAnimationFrame(look);
  });
  await page.goto(URL0 + "/oggi");
  await page.waitForFunction(() => (window as { tapped?: boolean }).tapped);
  await expect(
    page.getByRole("status").filter({ hasText: "Acqua · 250 ml" }),
  ).toBeVisible({ timeout: 40_000 });
  expect(new URL(page.url()).search).toBe("?via=server");
  await page.waitForTimeout(2000);
  expect(await glasses(context)).toBe(had + 1);
  await tab.close();
});
