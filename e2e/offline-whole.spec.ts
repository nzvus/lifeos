/**
 * What Oggi on the device lacked beside the server's (W-237, ADR-0070; the switch's level «oggi»):
 * the weather, drawn after the day in a room kept for it, and with no network the one of that very
 * day; the sign of what still waits to be sent; a finished session's set changed here; a session
 * started from the add, by the server. Made-up data (`made-up.ts`), the clock at `NOW`.
 */
import { gunzipSync } from "node:zlib";
import { expect, test, type Page } from "@playwright/test";
import { TODAY } from "./places";
import {
  live,
  begin,
  context,
  finish,
  kept,
  open,
  serverDown,
  serverUp,
  signIn,
  turnOn,
  URL0,
} from "./offline";

const YESTERDAY = "2026-12-15";
/** No food on it: its weather stands under the day's title, not in the card. */
const TO_COME = "2026-12-23";
/** Never opened on the device while the network was there. */
const UNSEEN = "2026-12-12";
const KEPT_WX = "lifeos.locale.meteo";

const dayUrl = (day: string) => URL0 + "/oggi" + (day === TODAY ? "" : "/" + day);
/** The weather's piece on screen, in the card or under the title. */
const wx = (page: Page) => page.locator(".k-dc-head .k-wxt, .k-dnpage > .k-wx");
/** The weather's words, and what a tap on it says. */
const weather = async (page: Page) => {
  await live(page);
  return wx(page).evaluateAll((all) =>
    all
      .filter((e) => !e.hasAttribute("aria-hidden"))
      .map((e) =>
        [e.textContent, e.querySelector("button")?.ariaLabel ?? ""].join(" | "),
      ),
  );
};
/** Where the pieces of the page stand. */
const places = async (page: Page) => {
  await live(page);
  return page.evaluate(() =>
    [
      ...document.querySelectorAll(
        "main h1, main header a, main .k-dnpage .sub, main .k-week, main .k-dc-head, main .k-bal, main .k-dc-voto, main .k-swipe, main section",
      ),
    ].map((e) => {
      const r = e.getBoundingClientRect();
      const at = [r.left, r.top + scrollY, r.width, r.height];
      return `${e.tagName}.${String(e.className).split(" ")[0]} ${at.map((n) => Math.round(n * 10) / 10).join(" ")}`;
    }),
  );
};
const sign = (page: Page) => page.getByRole("img", { name: /da inviare$/ });
const drink = async (page: Page) => {
  await page.getByRole("button", { name: "Aggiungi 250 ml di acqua" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Acqua · 250 ml" }),
  ).toBeVisible();
};
const onServer = async () => {
  const r = await context.request.get(URL0 + "/api/sync/load");
  expect(r.status()).toBe(200);
  return (
    JSON.parse(gunzipSync(await r.body()).toString()) as {
      tables: Record<string, Record<string, unknown>[]>;
    }
  ).tables;
};
const drinks = async () =>
  (await onServer())["entries"]!.filter((e) => e["kind"] === "water" && !e["deletedAt"])
    .length;

let page: Page;
const drawn: Record<string, string[]> = {};
const errors: string[] = [];
const hear = (p: Page) => p.on("pageerror", (e) => errors.push(e.message));

test.describe.configure({ mode: "serial" });
test.beforeAll(async () => {
  page = await begin();
  hear(page);
});
test.afterEach(() => expect(errors).toEqual([]));
test.afterAll(finish);

test("the server's weather of three days, then the level turned on", async () => {
  await signIn(page);
  for (const day of [TODAY, YESTERDAY, TO_COME]) {
    await page.goto(dayUrl(day));
    await expect(wx(page)).toHaveCount(1);
    drawn[day] = await weather(page);
    // the day to come has no card: its weather is the one under the title
    await expect(page.locator(".k-dnpage > .k-wx")).toHaveCount(day === TO_COME ? 1 : 0);
  }
  // the stand-in's values go by the hour: today at 18, another day at midday
  expect(drawn[TODAY]).not.toEqual(drawn[YESTERDAY]);
  await turnOn(page);
});

for (const day of [TODAY, YESTERDAY, TO_COME])
  test(`${day}: drawn before its weather, which comes in its room and moves nothing`, async () => {
    await page.evaluate((k) => localStorage.removeItem(k), KEPT_WX);
    let answer = () => {};
    const held = new Promise<void>((go) => (answer = go));
    await context.route("**/api/meteo?*", async (r) => {
      await held;
      await r.continue();
    });
    await page.goto(dayUrl(day));
    await expect(page.locator(".k-week")).toBeVisible();
    expect(await kept(page)).toBe(true);
    await page.waitForTimeout(1500);
    expect(await weather(page)).toEqual([]);
    const before = await places(page);
    answer();
    await expect.poll(() => weather(page)).toEqual(drawn[day]);
    expect(await places(page)).toEqual(before);
    await context.unroute("**/api/meteo?*");
  });

test("the weather service does not answer: none, as on the server's page", async () => {
  await page.evaluate((k) => localStorage.removeItem(k), KEPT_WX);
  await context.route("**/api/meteo?*", (r) => r.fulfill({ json: null }));
  await page.goto(dayUrl(YESTERDAY));
  await expect(page.locator(".k-dc-head")).toBeVisible();
  await expect(page.locator(".k-dc-head .k-wxt-wrap")).toHaveCount(0);
  expect(await weather(page)).toEqual([]);
  await context.unroute("**/api/meteo?*");
});

test("no network, the browser started again: each day its own weather, a day never seen none", async () => {
  for (const day of [TODAY, YESTERDAY, TO_COME]) {
    await page.goto(dayUrl(day));
    await expect.poll(() => weather(page)).toEqual(drawn[day]);
  }
  await context.close();
  await serverDown();
  page = await open(true);
  hear(page);
  for (const day of [TODAY, YESTERDAY, TO_COME]) {
    await page.goto(dayUrl(day));
    await expect(page.locator(".k-week")).toBeVisible({ timeout: 20_000 });
    expect(await weather(page), day).toEqual(drawn[day]);
  }
  await page.goto(dayUrl(UNSEEN));
  await expect(page.locator(".k-dc-head")).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.locator(".k-wxt, .k-wxt-wrap, .k-wx")).toHaveCount(0);
});

test("no network: a sign of what waits, that moves nothing; gone once the server has it", async () => {
  await context.setOffline(true);
  await serverDown();
  await page.goto(dayUrl(TODAY));
  await expect(page.locator(".k-week")).toBeVisible();
  await page.waitForTimeout(1000);
  // no network, and nothing waits: nothing drawn
  await expect(sign(page)).toHaveCount(0);
  const head = async () =>
    (await places(page)).filter((p) => /^(H1|A|DIV|NAV)\b/.test(p)).slice(0, 5);
  const before = await head();
  await drink(page);
  await expect(sign(page)).toHaveAccessibleName("1 modifica da inviare");
  expect(await head()).toEqual(before);
  await drink(page);
  await expect(sign(page)).toHaveAccessibleName("2 modifiche da inviare");
  // opened again, still offline: still said
  await page.goto(dayUrl(TODAY));
  await expect(sign(page)).toHaveAccessibleName("2 modifiche da inviare");
  await serverUp();
  const had = await drinks();
  await context.setOffline(false);
  await expect(sign(page)).toHaveCount(0, { timeout: 60_000 });
  expect(await drinks()).toBe(had + 2);
  expect(await kept(page)).toBe(true);
});

test("the network up: a tick shows no sign, not for a moment", async () => {
  await page.goto(dayUrl(TODAY));
  await expect(page.locator(".k-week")).toBeVisible();
  await page.evaluate(() => {
    const seen: string[] = [];
    (window as unknown as { seen: string[] }).seen = seen;
    new MutationObserver(() => {
      const it = document.querySelector("[role=img][aria-label$='da inviare']");
      if (it) seen.push(it.getAttribute("aria-label")!);
    }).observe(document.body, { subtree: true, childList: true, attributes: true });
  });
  const had = await drinks();
  await drink(page);
  await expect.poll(drinks).toBe(had + 1);
  await page.waitForTimeout(1500);
  expect(
    await page.evaluate(() => (window as unknown as { seen: string[] }).seen),
  ).toEqual([]);
});

/** The day's parts all open: a past stretch of the day starts shut. */
const unfold = async () => {
  await expect(page.locator(".k-week")).toBeVisible({ timeout: 20_000 });
  const shut = page.getByRole("button", { name: /: tocca per aprire$/ });
  for (let n = await shut.count(); n > 0; n--) await shut.first().click();
};

test("a set of a finished session changed with no network: drawn, kept, then on the server", async () => {
  const set = (reps: number) =>
    page.getByRole("button", { name: `serie 1 di 3: ${reps} × 40 kg` });
  const light = async () => {
    await page.goto(dayUrl(YESTERDAY));
    await unfold();
    await page.getByRole("button", { name: /^Total body .*Tocca per aprire$/ }).click();
  };
  const stored = async () =>
    (await onServer())["training_sets"]!.filter((s) => s["reps"] === 11).length;
  const had = await stored();
  await context.setOffline(true);
  await light();
  await set(10).click();
  await page.getByRole("button", { name: "ripetizioni: più" }).click();
  await expect(set(11)).toBeVisible();
  await expect(sign(page)).toHaveAccessibleName("1 modifica da inviare");
  // read again from the device's rows, not from what the page held
  await light();
  await expect(set(11)).toBeVisible();
  expect(await stored()).toBe(had);
  await context.setOffline(false);
  await expect.poll(stored, { timeout: 60_000 }).toBe(had + 1);
  await expect(sign(page)).toHaveCount(0);
});

const pick = (name: string) => page.locator(".k-pick").filter({ hasText: name });
/** The add open on today's day, its search on a word. */
const search = async (word: string) => {
  const box = page.getByRole("searchbox", { name: /^Cerca tra/ });
  if (!(await box.isVisible()))
    await page.getByRole("button", { name: "Aggiungi", exact: true }).click();
  await box.fill(word);
};

test("from the add: with no network no session is offered; with it the server starts it, and the day has it", async () => {
  await page.goto(dayUrl(TODAY));
  await expect(page.locator(".k-week")).toBeVisible();
  await context.setOffline(true);
  // a food is found, so the search answers
  await search("Mela");
  await expect(pick("Mela").first()).toBeVisible();
  for (const word of ["Panca piana", "Total body"]) {
    await search(word);
    await page.waitForTimeout(500);
    await expect(pick(word)).toHaveCount(0);
  }
  await context.setOffline(false);
  await search("Total body");
  await expect(pick("Total body")).toHaveCount(1);
  await search("Panca piana");
  // the network is there, the server is not: said, nothing started
  await serverDown();
  await pick("Panca piana").click();
  await expect(page.getByText("La rete non risponde.").first()).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/oggi");
  await serverUp();
  await page.goto(dayUrl(TODAY));
  await expect(page.locator(".k-week")).toBeVisible();
  await search("Panca piana");
  await pick("Panca piana").click();
  await page.waitForURL((u) => u.pathname.startsWith("/corpo/sessione/"));
  const id = new URL(page.url()).pathname.split("/").at(-1)!;
  await page.goto(dayUrl(TODAY));
  const there = page.getByRole("button", { name: /^Panca piana.*: inizia in palestra$/ });
  await expect(there).toHaveCount(1, { timeout: 20_000 });
  expect(await kept(page)).toBe(true);
  // that very session, by its own door
  await there.click();
  await page.waitForURL("**/corpo/sessione/" + id);
});

test("a drink the server wrote: here no «Annulla» of the server's; taken off here, and put back", async () => {
  const had = await drinks();
  await page.goto(dayUrl(TODAY) + "?via=server");
  await expect(page.locator(".k-week")).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(await kept(page)).toBe(false);
  await drink(page);
  await expect.poll(drinks).toBe(had + 1);
  await page.goto(dayUrl(TODAY));
  await unfold();
  expect(await kept(page)).toBe(true);
  const undo = page.getByRole("button", { name: "Annulla", exact: true });
  await expect(undo).toHaveCount(0);
  await page.getByRole("button", { name: /^Acqua .*Tocca per aprire$/ }).click();
  await page
    .getByRole("button", { name: /^Acqua delle .* 250 ml$/ })
    .last()
    .click();
  await page.getByRole("button", { name: /^Elimina la bevuta delle/ }).click();
  await expect.poll(drinks, { timeout: 20_000 }).toBe(had);
  await undo.click();
  await expect.poll(drinks, { timeout: 20_000 }).toBe(had + 1);
});
