/**
 * A tap made on Oggi as it opens is stored once or said not to be, never dropped (W-237 (8), W-279,
 * ADR-0070): the store held by a frozen tab with no network, the page closed before the live day or
 * before the database is open, and a list of the server's page gone from this phone (`HeldLost`).
 * Made-up data; run by `playwright.offline.config.ts`.
 */
import { expect, test, type Page } from "@playwright/test";
import {
  begin,
  context,
  finish,
  glasses,
  hold,
  kill,
  open,
  signIn,
  turnOn,
  URL0,
} from "./offline";

let page: Page;
/** The marks of the lists the server's Oggi hands over, as a page that holds them tells. */
let marks = "";
test.beforeAll(async () => {
  page = await begin();
  await signIn(page);
  await expect.poll(() => page.evaluate(() => document.cookie)).toMatch(/held=\w/);
  marks = (await page.evaluate(() => document.cookie)).match(/held=[\w.]+/)![0];
  await turnOn(page);
});
test.afterAll(finish);

const GLASS = '[aria-label="Aggiungi 250 ml di acqua"]';
type Own = Window & { tapped?: boolean };
/**
 * A new tab where the glass is tapped as soon as it is there, once: on the day drawn ahead
 * (`early`), or on the live one (`live`). `shut`: its database does not open in time.
 */
async function tapping(where: "early" | "live", shut: boolean): Promise<Page> {
  const at = await context.newPage();
  await at.addInitScript(
    ({ where, shut, GLASS }) => {
      const own = window as Own;
      if (sessionStorage.getItem("tapped")) return;
      // as React does on the document while it brings the page to life: a tap it cannot place yet
      // goes no further (3 of 96 rounds fell in that moment, and the tap was lost)
      document.addEventListener(
        "click",
        (e) => (e.target as Element).closest("#lifeos-early") && e.stopPropagation(),
        true,
      );
      const look = () => {
        const early = document.querySelector<HTMLElement>("#lifeos-early");
        const glass =
          where === "early"
            ? !early?.hidden && early?.querySelector<HTMLElement>(GLASS)
            : [
                ...document.querySelectorAll<HTMLElement>(
                  "main:not([aria-busy]) " + GLASS,
                ),
              ].find((e) => !e.closest("#lifeos-early"));
        if (!glass) return void requestAnimationFrame(look);
        glass.click();
        sessionStorage.setItem("tapped", "1");
        own.tapped = true;
      };
      requestAnimationFrame(look);
      if (!shut) return;
      // its worker takes no write, as while its database opens; for the drawing, no ask at all
      const Real = window.Worker;
      window.Worker = class extends Real {
        override postMessage(m: unknown) {
          const ask = m as { act?: unknown; day?: unknown; req?: { do: string } };
          const write = ask.act || (ask.req && ask.req.do !== "read");
          if (!write && !(where === "early" && ask.day)) super.postMessage(m);
        }
      };
    },
    { where, shut, GLASS },
  );
  return at;
}
const tapped = (at: Page) =>
  at.waitForFunction(() => (window as Own).tapped, null, { timeout: 40_000 });
/** The day opened, its rows and the hours to come kept beside the store. */
async function rested() {
  await page.goto(URL0 + "/oggi");
  await expect(page.locator(".k-week")).toBeVisible();
  // the worker writes the drawings last, once every answer is on the disk; empty till then
  const drawn = () =>
    page.evaluate(async () => {
      const root = await navigator.storage.getDirectory();
      const at = await root.getFileHandle("lifeos.painted").catch(() => null);
      const head = await (await at?.getFile())?.slice(0, 4).arrayBuffer();
      return head?.byteLength ? new Uint32Array(head)[0]! : 0;
    });
  await expect.poll(drawn, { timeout: 40_000 }).toBeGreaterThan(0);
  // nothing empties it again: no write under way
  await page.waitForTimeout(1500);
  await expect.poll(drawn, { timeout: 40_000 }).toBeGreaterThan(0);
}
const said = (at: Page, text: string) =>
  expect(at.getByRole("status").filter({ hasText: text }).first()).toBeVisible({
    timeout: 40_000,
  });
/** What the server holds, once the device had its time to send. */
const sent = async (n: number) => {
  await expect.poll(() => glasses(context), { timeout: 30_000 }).toBe(n);
  await page.waitForTimeout(2000);
  expect(await glasses(context)).toBe(n);
};

test("closed before the database is open, the tap on the live day: done at the next opening, once", async () => {
  await rested();
  const had = await glasses(context);
  await page.goto("about:blank");
  const at = await tapping("live", true);
  await at.goto(URL0 + "/oggi");
  await tapped(at);
  await at.waitForTimeout(300);
  await context.close();
  page = await open(false);
  await page.goto(URL0 + "/oggi");
  await expect(page.locator(".k-week")).toBeVisible();
  await sent(had + 1);
});

test("no network and the store held: said not saved; «Riprova» once it is free stores it, once", async () => {
  await rested();
  const had = await glasses(context);
  await page.goto("about:blank");
  const tab = await hold();
  await context.setOffline(true);
  const at = await tapping("early", false);
  await at.goto(URL0 + "/oggi");
  await tapped(at);
  await said(at, "Non è stato salvato. Riprova.");
  await tab.close();
  await at.getByRole("button", { name: "Riprova" }).click();
  await said(at, "Acqua · 250 ml");
  await context.setOffline(false);
  await page.close();
  page = at;
  await sent(had + 1);
});

test("closed on the day drawn ahead, before the live one: done at the next opening, once", async () => {
  await rested();
  const had = await glasses(context);
  await page.goto("about:blank");
  const at = await tapping("early", true);
  await at.goto(URL0 + "/oggi", { waitUntil: "commit" });
  await tapped(at);
  await context.close();
  page = await open(false);
  await page.goto(URL0 + "/oggi");
  await expect(page.locator(".k-week")).toBeVisible();
  await sent(had + 1);
});

test("the server's page lacks a list this phone said it holds: loaded again, the tap done once", async () => {
  await rested();
  const had = await glasses(context);
  await page.goto("about:blank");
  const tab = await hold();
  const at = await tapping("early", false);
  // another tab in view told its own lists last, in the cookie the two share, whenever this one
  // tells its own, till it is on the server's page. By no timer: an interval of 1 ms put the held
  // clock (`offline.ts`) ever further behind, till no timer of the page ran, React's neither, and
  // the page stayed on its wait (16 of 72)
  await at.addInitScript((marks) => {
    const real = Object.getOwnPropertyDescriptor(Document.prototype, "cookie")!;
    const others = marks + "; path=/; SameSite=Lax";
    const before = () => location.pathname === "/oggi" && !location.search;
    Object.defineProperty(document, "cookie", {
      get: () => real.get!.call(document) as string,
      set: (own: string) =>
        real.set!.call(document, before() && own.startsWith("held=") ? others : own),
    });
    if (before()) document.cookie = others;
  }, marks);
  let loads = 0;
  at.on("request", (r) => {
    if (r.isNavigationRequest() && r.url().includes("via=server")) loads += 1;
  });
  await at.goto(URL0 + "/oggi");
  await tapped(at);
  await said(at, "Acqua · 250 ml");
  expect(loads).toBe(1);
  await tab.close();
  await page.close();
  page = at;
  await sent(had + 1);
});

// 80 of 87 such taps were lost: Chrome had not put `localStorage` on the disk yet (`notes.ts`)
test.describe("the browser killed, not closed", () => {
  // an account of its own: at the day's 2 litres, four glasses from here, the page offers none
  test.beforeAll(async () => {
    await finish();
    page = await begin();
    await signIn(page);
    await turnOn(page);
    // once on the disk, the cookie and the switch: a kill would take them too
    await context.close();
    page = await open(false);
  });
  for (const where of ["early", "live"] as const)
    test(`the browser killed just after the tap, on the day ${where === "early" ? "drawn ahead" : "alive"}: done at the next opening, once`, async () => {
      await rested();
      const had = await glasses(context);
      await page.goto("about:blank");
      const at = await tapping(where, true);
      await at.goto(URL0 + "/oggi", { waitUntil: "commit" });
      await tapped(at);
      await at.waitForTimeout(50);
      await kill();
      page = await open(false);
      await page.goto(URL0 + "/oggi");
      await expect(page.locator(".k-week")).toBeVisible();
      await sent(had + 1);
    });
});
