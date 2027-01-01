// A cooked dish made an ingrediente (Q-693 (a), W-286 (2b)), on the made-up account: a dish of two
// ricette, the second on. The pasto's box, as the drawn one takes its place, says it is shut, and a dish
// shut has no ricetta on: read from that, the two boxes took each other's place for ever. Put back at
// the end.
import { devices, expect, test as base, type Page } from "@playwright/test";
import { MADE_UP } from "./places";

const test = base.extend<{ mine: Page }>({
  mine: async ({ browser }, use, info) => {
    const context = await browser.newContext({
      ...devices["iPhone 13"],
      viewport: info.project.use.viewport!,
      baseURL: MADE_UP.url,
      storageState: MADE_UP.state,
    });
    await use(await context.newPage());
    await context.close();
  },
});

test("a further ricetta is drawn, made once, and taken back", async ({ mine: page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto("/cibo/elenco?vista=pasti&cerca=Porridge%20alla%20mela");
  const box = page.locator(".k-box", { hasText: "Porridge alla mela" }).first();
  const make = page.getByRole("button", { name: "Fanne un ingrediente" });
  await box.getByText("Con le mandorle").first().tap();
  // its script comes at the first tap: with no network the tap says so, and the next one opens it
  await page.waitForLoadState("networkidle");
  await page.context().setOffline(true);
  await make.tap();
  await expect(page.getByText("Non è stato salvato. Riprova.")).toBeVisible();
  await page.context().setOffline(false);
  await make.tap();
  const field = page.getByRole("textbox", { name: /^Peso cotto/ });
  // a weight that cannot hold it: no tick
  await field.fill("3");
  await expect(make).toHaveCount(0);
  await field.fill("312,5");
  await make.dblclick();
  await expect(page.getByText(/Con le mandorle tra gli ingredienti/)).toBeVisible();
  // the pasto is back, open, with its key
  await expect(make).toBeVisible();
  await page.getByRole("button", { name: "Annulla" }).tap();
  await expect
    .poll(async () => {
      await page.goto("/cibo/elenco?cerca=Con%20le%20mandorle");
      return page.locator(".k-box", { hasText: "Con le mandorle" }).count();
    })
    .toBe(0);
  expect(errors).toEqual([]);
});
