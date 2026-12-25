/**
 * Oggi writes with no network (W-237 A3, ADR-0070): the switch's level «oggi», the server stopped
 * and the network cut; an amount changed, a row removed and put back by «Annulla», a cibo added to
 * a pasto and one taken out, a water, a pasto ticked. Each is drawn at once and is still there
 * when the browser is started again offline; with the network back the server holds each once, and
 * its own page says what the device's does. Made-up data (`made-up.ts`), the clock at `NOW`.
 */
import { gunzipSync } from "node:zlib";
import { expect, test, type Page } from "@playwright/test";
import { giveBand } from "./band-hand";
import { idOf, TODAY } from "./places";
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

/** Today's rows of the made-up account, by the ids `made-up.ts` gives them. */
const LUNCH = idOf("meal" + TODAY + "13:00");
const SNACK = idOf("meal" + TODAY + "16:30");
const DINNER = idOf("meal" + TODAY + "20:15" + idOf("recipeRiso, pollo e zucchine"));
const [RICE, , , OIL] = [0, 1, 2, 3].map((n) => idOf(LUNCH + n));

type Row = Record<string, unknown>;
/** His rows as the server holds them, asked as a device's first load asks. */
async function loaded(): Promise<{
  owner: { id: string };
  tables: Record<string, Row[]>;
}> {
  const r = await context.request.get(URL0 + "/api/sync/load");
  expect(r.status()).toBe(200);
  return JSON.parse(gunzipSync(await r.body()).toString()) as never;
}
const onServer = async () => (await loaded()).tables;
const ids = (rows: Row[]) => rows.map((r) => String(r["id"])).sort();

const rowOf = (page: Page, id: string) => page.locator(`.k-swipe[data-part="${id}"]`);
const lineOf = (page: Page, id: string, name: string) =>
  rowOf(page, id).locator(".k-iswipe").filter({ hasText: name });
const said = (page: Page, text: string) =>
  expect(page.getByRole("status").filter({ hasText: text })).toBeVisible();
/** The afternoon, folded once it is past, opened: its rows are drawn only then. */
const openAfternoon = (page: Page) =>
  page.getByRole("button", { name: /^Pomeriggio, .*tocca per aprire/ }).click();
async function openLunch(page: Page) {
  await rowOf(page, LUNCH).locator(".k-box").first().click();
  // the box opens on its measures: the ingredients are the band's other half
  await rowOf(page, LUNCH)
    .getByRole("button", { name: "Ingredienti", exact: true })
    .click();
  await expect(rowOf(page, LUNCH).locator(".k-itable")).toBeVisible();
}

test.describe.configure({ mode: "serial" });
let page: Page;
let before: Record<string, Row[]>;
/** What the day said on the device after the last write. */
let written: string[];
const errors: string[] = [];
const hear = (p: Page) => p.on("pageerror", (e) => errors.push(e.message));

test.beforeAll(async () => {
  page = await begin();
  hear(page);
});
test.afterAll(finish);

test("the level turned on with the network", async () => {
  await signIn(page);
  await turnOn(page);
  before = await onServer();
  expect(ids(before["entries"]!)).toEqual(expect.arrayContaining([LUNCH, SNACK, DINNER]));
});

test("no network, the server stopped: every write drawn at once", async () => {
  await context.setOffline(true);
  await serverDown();
  await openAfternoon(page);
  await openLunch(page);

  const amount = lineOf(page, LUNCH, "Riso basmati").locator("button.k-iamount");
  await expect(amount).toHaveText(/80\s*g/);
  await amount.click();
  await page.locator("input.k-misin:focus").fill("95");
  await page.keyboard.press("Enter");
  await expect(amount).toHaveText(/95\s*g/);

  // a line taken out, its amount's key away from the field it would type in
  await lineOf(page, LUNCH, "Olio").locator(".k-iamount").focus();
  await page.keyboard.press("Delete");
  await said(page, "tolto da");
  await expect(lineOf(page, LUNCH, "Olio")).toHaveCount(0);

  await rowOf(page, LUNCH).getByText("Aggiungi un ingrediente").click();
  await rowOf(page, LUNCH).locator(".k-findwin").getByText("Mandorle").first().click();
  await said(page, "«Mandorle» aggiunto");
  await expect(lineOf(page, LUNCH, "Mandorle")).toHaveCount(1);

  await rowOf(page, SNACK).focus();
  await page.keyboard.press("Delete");
  await expect(rowOf(page, SNACK)).toHaveCount(0);
  await said(page, "eliminato");
  await page.getByRole("button", { name: "Annulla", exact: true }).click();
  await expect(rowOf(page, SNACK)).toBeVisible();

  await page.getByRole("button", { name: "Aggiungi 250 ml di acqua" }).click();
  await said(page, "Acqua · 250 ml");

  const tick = page.getByRole("button", { name: /Riso, pollo e zucchine: segna fatto/ });
  await expect(tick).toHaveCount(1);
  await tick.click();
  await said(page, "segnato fatto");
  await expect(tick).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("the browser started again, still offline: all of it is there", async () => {
  await context.close();
  page = await open(true);
  hear(page);
  await page.goto(URL0 + "/oggi");
  await expect(page.locator("h1")).toBeVisible({ timeout: 20_000 });
  expect(await kept(page)).toBe(true);
  written = await says(page);
  await expect(page.getByRole("button", { name: /: segna fatto/ })).toHaveCount(0);
  await openAfternoon(page);
  await expect(rowOf(page, SNACK)).toBeVisible();
  await openLunch(page);
  await expect(lineOf(page, LUNCH, "Riso basmati")).toContainText(/95\s*g/);
  await expect(lineOf(page, LUNCH, "Mandorle")).toHaveCount(1);
  await expect(lineOf(page, LUNCH, "Olio")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("the network back: the server holds each once, and its page says the same", async () => {
  await serverUp();
  await context.setOffline(false);
  await page.goto(URL0 + "/oggi");
  await expect
    .poll(async () => (await onServer())["entries"]!.length, { timeout: 60_000 })
    .toBe(before["entries"]!.length + 1);
  const now = await onServer();
  const line = (id: string) => now["entry_lines"]!.filter((l) => l["id"] === id);
  expect(line(RICE!).map((l) => Number(l["quantity"]))).toEqual([95]);
  expect(line(OIL!)).toEqual([]);
  const made = (table: string) => {
    const had = new Set(ids(before[table]!));
    return now[table]!.filter((r) => !had.has(String(r["id"])));
  };
  expect(made("entry_lines")).toMatchObject([{ entryId: LUNCH, name: "Mandorle" }]);
  expect(made("entries")).toMatchObject([{ kind: "water", day: TODAY }]);
  for (const t of ["entries", "entry_lines"])
    expect(new Set(ids(now[t]!)).size, t).toBe(now[t]!.length);
  const of = (id: string) => now["entries"]!.find((e) => e["id"] === id)!;
  expect(of(SNACK)["deletedAt"]).toBeNull();
  expect(of(DINNER)["status"]).toBe("done");
  // the server's own page, then the device's, taken after the sync
  await page.goto(URL0 + "/oggi?via=server");
  await expect(page.locator(".k-wxt, .k-week").first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(await kept(page)).toBe(false);
  expect(await says(page)).toEqual(written);
  expect(errors).toEqual([]);
});

test("the band's file never chosen: the day drawn here says so, not one to come (BD-44)", async () => {
  await giveBand(context, "none");
  await page.goto(URL0 + "/oggi");
  await expect(page.locator(".k-week")).toBeVisible();
  const pick = page.getByRole("button", { name: "Scegli il file della smartband" });
  await expect(pick).toBeVisible();
  expect(await kept(page)).toBe(true);
  const next = new Date(Date.parse(TODAY) + 864e5).toISOString().slice(0, 10);
  await page.goto(URL0 + "/oggi/" + next);
  await expect(page.locator(".k-week")).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(pick).toHaveCount(0);
  expect(await kept(page)).toBe(true);
  expect(errors).toEqual([]);
  // another hand for the next test: the browser anew
  await context.close();
  page = await open(false);
  hear(page);
});

test("the phone app's band is read here too, its facts sent with the device's writes", async () => {
  const band = async () =>
    (await onServer())["entries"]!.filter((e) => e["source"] === "device").length;
  expect(await band()).toBe(0);
  await giveBand(context);
  await page.goto(URL0 + "/oggi");
  await expect(page.locator(".k-week")).toBeVisible();
  expect(await kept(page)).toBe(true);
  await expect.poll(band, { timeout: 60_000 }).toBeGreaterThan(0);
  // no action of the server's page ran: the day is still the device's
  expect(await kept(page)).toBe(true);
  expect(errors).toEqual([]);
});

test("a sync refused: with the network the server draws the day, by itself and once; what was written waits, and is sent once taken", async () => {
  const drinks = async () =>
    (await onServer())["entries"]!.filter((e) => e["kind"] === "water").length;
  const had = await drinks();
  await context.route("**/api/sync", (r) =>
    r.fulfill({
      status: 409,
      json: { ok: false, refused: "conflict", detail: "made up" },
    }),
  );
  const loads: string[] = [];
  page.on("request", (r) => {
    if (r.isNavigationRequest() && r.frame() === page.mainFrame()) loads.push(r.url());
  });
  await page.getByRole("button", { name: "Aggiungi 250 ml di acqua" }).click();
  await page.waitForURL((u) => u.search === "?via=server");
  await expect(page.locator(".k-week")).toBeVisible();
  expect(await kept(page)).toBe(false);
  await page.waitForTimeout(3000);
  expect(loads).toEqual([]);
  expect(await drinks()).toBe(had);

  // the app opened again while still refused: the server's day, one page load
  await page.goto(URL0 + "/oggi");
  await page.waitForURL((u) => u.search === "?via=server");
  await expect(page.locator(".k-week")).toBeVisible();
  await page.waitForTimeout(3000);
  expect(loads).toEqual([URL0 + "/oggi"]);

  // no network: the device's day, the glass in it
  await context.setOffline(true);
  await page.goto(URL0 + "/oggi");
  await expect(page.locator("h1")).toBeVisible({ timeout: 20_000 });
  expect(await kept(page)).toBe(true);
  await context.setOffline(false);

  await context.unroute("**/api/sync");
  await page.goto(URL0 + "/oggi?via=server");
  await expect.poll(drinks, { timeout: 30_000 }).toBe(had + 1);
  // and the page has heard so: opened before, the server would still draw the day
  const refused = () =>
    page.evaluate(() => localStorage.getItem("lifeos.locale.refused"));
  await expect.poll(refused).toBeNull();
  await page.goto(URL0 + "/oggi");
  await expect(page.locator("h1")).toBeVisible({ timeout: 20_000 });
  expect(await kept(page)).toBe(true);
  expect(errors).toEqual([]);
});

test("a drink undone on another device and its ml changed here: said once, kept here, the next glass stored (Q-683 (a))", async () => {
  const drink = idOf("water" + TODAY + "09:30");
  const drinks = async () =>
    ids((await onServer())["entries"]!.filter((e) => e["kind"] === "water"));
  // nothing of this device goes nor comes while its ml are changed
  await context.route("**/api/sync", (r) => r.abort());
  await page.goto(URL0 + "/oggi");
  await expect(page.locator("h1")).toBeVisible({ timeout: 20_000 });
  expect(await kept(page)).toBe(true);
  const head = page.getByRole("button", { name: /^Acqua .*Tocca per/ });
  if (!(await head.count())) await openAfternoon(page);
  await head.click();
  await page.getByRole("button", { name: "Acqua delle 09:30 500 ml" }).tap();
  await page.getByRole("button", { name: "Più acqua delle 09:30", exact: true }).tap();
  await head.click();

  // the «Annulla» of its add on another device: its rows gone, in the list of changes
  const { owner, tables } = await loaded();
  const rows = (table: string, key: string) => ({
    table,
    before: tables[table]!.filter((r) => r[key] === drink).map((r) => ({
      ...r,
      userId: owner.id,
    })),
    after: [],
  });
  const undone = await context.request.post(URL0 + "/api/sync", {
    data: {
      device: "another",
      mark: 0,
      changes: [
        {
          changeId: crypto.randomUUID(),
          rows: [rows("entry_values", "entryId"), rows("entries", "id")],
        },
      ],
    },
  });
  expect(undone.status()).toBe(200);
  const had = await drinks();
  expect(had).not.toContain(drink);

  await context.unroute("**/api/sync");
  await page.getByRole("button", { name: "Aggiungi 250 ml di acqua" }).click();
  await said(page, "Una modifica fatta qui non è stata accettata: resta da parte.");
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  await expect.poll(async () => (await drinks()).length).toBe(had.length + 1);
  expect(await drinks()).not.toContain(drink);
  expect(await kept(page)).toBe(true);
  // the page opened again: not said twice, the day the server's
  await page.goto(URL0 + "/oggi");
  await expect(page.locator("h1")).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(3000);
  await expect(page.getByText("resta da parte")).toHaveCount(0);
  expect(errors).toEqual([]);
});
