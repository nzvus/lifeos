// What is typed in a form and not saved stands again after «back», a link and a reload (W-279 (7),
// PAT-13), and goes once it is saved or given up: the weights of «Come valutiamo», a meal named in
// the Elenco with its first food not picked yet. Made-up account; what a trial saves it puts back.
import { expect, test as base, type Page } from "@playwright/test";
import { mine } from "./phone";

const test = base.extend<{ mine: Page }>({
  mine: async ({ browser }, use, info) => {
    const page = await mine(browser, info.project.use.viewport!);
    await use(page);
    await page.context().close();
  },
});
const HOW = "/oggi/andamento/come-valutiamo";
const MEALS = "/cibo/elenco?vista=pasti";
const open = async (page: Page, to: string) => {
  await page.goto(to);
  await page.waitForLoadState("networkidle");
};

/** The ways out of a page and back on it. */
const WAYS: Record<string, (page: Page, at: string) => Promise<unknown>> = {
  "a link and back": async (page, at) => {
    await page.locator(".k-nav a").filter({ hasText: "Oggi" }).click();
    await page.waitForURL((u) => u.pathname === "/oggi");
    await page.goBack();
    await page.waitForURL((u) => u.pathname === at.split("?")[0]);
  },
  "a reload": (page) => page.reload(),
};

const slider = (page: Page) => page.getByRole("slider", { name: /^Peso di/ }).first();
const keep = (page: Page) => page.getByRole("button", { name: "Salva i pesi" });
/** The first weight moved by one step, from the keyboard. */
async function moved(page: Page) {
  await open(page, HOW);
  const was = await slider(page).inputValue();
  await slider(page).focus();
  await page.keyboard.press("ArrowRight");
  if ((await slider(page).inputValue()) === was) await page.keyboard.press("ArrowLeft");
  const now = await slider(page).inputValue();
  expect(now).not.toBe(was);
  return { was, now };
}
for (const [how, go] of Object.entries(WAYS))
  test("a weight moved stands after " + how, async ({ mine: page }) => {
    const { now } = await moved(page);
    await go(page, HOW);
    await expect(slider(page)).toHaveValue(now);
    await expect(keep(page)).toBeEnabled();
  });
test("weights saved, then the advised ones: no move of before comes back", async ({
  mine: page,
}) => {
  const { was, now } = await moved(page);
  await keep(page).click();
  const advised = page.getByRole("button", { name: "Valori consigliati" });
  await expect(advised).toBeVisible();
  await expect(slider(page)).toHaveValue(now);
  await expect(keep(page)).toBeDisabled();
  await advised.click();
  await expect(advised).toHaveCount(0);
  await expect(slider(page)).toHaveValue(was);
  await open(page, HOW);
  await expect(slider(page)).toHaveValue(was);
});

const NAME = "Torta di prova";
const first = (page: Page) => page.getByPlaceholder("Il suo primo ingrediente");
const search = (page: Page) => page.locator(".k-listhead input[type=search]").first();
async function named(page: Page) {
  await open(page, MEALS);
  await search(page).fill(NAME);
  await page.getByRole("button", { name: "Nuovo pasto" }).click();
  await expect(first(page)).toBeVisible();
}
for (const [how, go] of Object.entries(WAYS))
  test(
    "a meal named, its first food not picked, stands after " + how,
    async ({ mine: page }) => {
      await named(page);
      await go(page, MEALS);
      await expect(first(page)).toBeVisible();
      await expect(search(page)).toHaveValue(NAME);
    },
  );
test("its name taken out of the search: not proposed again", async ({ mine: page }) => {
  await named(page);
  await search(page).fill("");
  await expect(first(page)).toHaveCount(0);
  await page.reload();
  await page.waitForLoadState("networkidle");
  await expect(first(page)).toHaveCount(0);
  await expect(search(page)).toHaveValue("");
});
