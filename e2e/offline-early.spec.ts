/**
 * Oggi on screen before the app's scripts (W-237, ADR-0070, `app/device/painted.ts`): the day
 * drawn ahead stands where the live one will, says nothing the live one does not, gives a tap
 * made on it once, and is not there after a write, nor on a diary that is shut. Made-up data
 * (`made-up.ts`); run by `playwright.offline.config.ts`.
 */
import { gunzipSync } from "node:zlib";
import { expect, test, type Page } from "@playwright/test";
import { NOW } from "./places";
import { begin, context, finish, open, signIn, turnOn, URL0 } from "./offline";

let page: Page;
test.describe.configure({ mode: "serial" });
test.beforeAll(async () => {
  page = await begin();
});
test.afterAll(finish);

type Seen = { place: string; box: number[]; text: string; unseen: boolean };
type Own = Window & {
  __early?: Seen[];
  __live?: Seen[];
  __hidden?: string | boolean;
  __fonts?: string[];
};

/** Each piece of the day drawn ahead, and of the live one in the moment it takes its place. */
const watching = (at: Page, tap = false) =>
  at.addInitScript((tap) => {
    const own = window as Own;
    const pieces = (main: Element): Seen[] =>
      [...main.querySelectorAll("*")]
        // the weather's tile fills its own room as it comes (`weather-here.ts`)
        .filter((e) => !e.parentElement!.closest("svg") && !e.closest("[class^=k-wxt]"))
        .map((e) => {
          const r = e.getBoundingClientRect();
          const text = [...e.childNodes]
            .map((n) => (n.nodeType === 3 ? n.textContent : ""))
            .join("");
          return {
            // the band that sticks once scrolled lights the meal in view, a script's work: its
            // parts are dim or not, in the same places
            place: e.tagName + "." + (e.getAttribute("class") ?? "").replace(/ dim$/, ""),
            // a line that ends in «…» may be cut sooner once the weather's word stands beside it
            box: [
              r.left,
              r.top + scrollY,
              getComputedStyle(e).textOverflow === "ellipsis" ? 0 : r.width,
              r.height,
            ],
            text,
            unseen: getComputedStyle(e).visibility === "hidden",
          };
        });
    const look = () => {
      const early = document.querySelector("#lifeos-early");
      const drawn = early?.querySelector("main");
      if (drawn && document.readyState !== "loading" && !own.__early) {
        own.__hidden = (early as HTMLElement).hidden;
        own.__early = pieces(drawn);
        own.__fonts = [...document.fonts]
          .filter((f) => f.status === "loading")
          .map((f) => f.family + " " + f.weight);
        // letters of another width till a font is in, as on the server's page: read again then
        if (own.__fonts.length)
          void document.fonts.ready.then(() => {
            if (!drawn.isConnected) return;
            own.__early = pieces(drawn);
            own.__fonts = [];
          });
        if (tap && !own.__hidden)
          drawn
            .querySelector<HTMLElement>('[aria-label="Aggiungi 250 ml di acqua"]')!
            .click();
      }
      const live = document.querySelector("main:not([aria-busy])");
      if (live && !live.closest("#lifeos-early") && !own.__live)
        own.__live = pieces(live);
    };
    new MutationObserver(look).observe(document, { childList: true, subtree: true });
    document.addEventListener("DOMContentLoaded", look);
  }, tap);
const seen = async (at: Page) => {
  await at.waitForFunction(() => (window as Own).__live);
  return at.evaluate(() => {
    const { __early, __live, __hidden, __fonts } = window as Own;
    return { early: __early, live: __live!, hidden: __hidden, fonts: __fonts };
  });
};

type Index = { ahead: number; looks: string; parts: { from: number; to: number }[] };
/** What the drawings' file says; null: nothing. `to`: as if the worker's clock stood there. */
const file = (at: Page, to?: number): Promise<Index | null> =>
  at.evaluate(
    async (ahead) => {
      const root = await navigator.storage.getDirectory();
      const h = await root.getFileHandle("lifeos.painted").catch(() => null);
      const f = await h?.getFile();
      const [size] = new Uint32Array((await f?.slice(0, 8).arrayBuffer()) ?? []);
      if (!f || !size) return null;
      const text = await f.slice(8, 8 + size).text();
      const it = JSON.parse(text) as Index;
      if (ahead !== null) {
        // the service worker's clock is the computer's: only `ahead` can stand it elsewhere
        const next = text.replace(/"ahead":-?\d+/, () => {
          const n = String(ahead);
          return '"ahead":' + n.padEnd(String(it.ahead).length, " ");
        });
        if (next.length !== text.length) throw new Error("another length");
        // the worker of the page just left lets go of it a moment later
        const open = async (left: number): Promise<FileSystemWritableFileStream> =>
          h!.createWritable({ keepExistingData: true }).catch(async (e: unknown) => {
            if (!left) throw e;
            await new Promise((r) => setTimeout(r, 100));
            return open(left - 1);
          });
        const w = await open(50);
        await w.write({ type: "write", position: 8, data: next });
        await w.close();
      }
      return it;
      // the page's own clock is the test's: the computer's is read here
    },
    to === undefined ? null : to - Date.now(),
  );

/** A page of this origin with no script and no worker: the file is nobody's there. */
const aside = (at: Page) => at.goto(URL0 + "/robots.txt");
/** The page opened at this minute, the drawings left as the last one made them. */
async function openAt(
  ms: number,
  tap = false,
): Promise<Awaited<ReturnType<typeof seen>>> {
  await aside(page);
  await file(page, ms);
  await context.clock.setFixedTime(new Date(ms));
  const at = await context.newPage();
  await watching(at, tap);
  await at.goto(URL0 + "/oggi");
  const got = await seen(at);
  await page.close();
  page = at;
  return got;
}
const drawnAhead = () =>
  expect.poll(async () => (await file(page))?.parts.length ?? 0, { timeout: 30_000 });

test("at every hour it covers: the live day in the same places, and no other word", async () => {
  await signIn(page);
  await turnOn(page);
  await drawnAhead().toBeGreaterThan(0);
  const { parts } = (await file(page))!;
  const now = Date.parse(NOW);
  const covered = parts.reduce((a, p) => a + Math.min(p.to, now + 864e5) - p.from, 0);
  expect(covered / 864e5).toBeGreaterThan(0.8);
  // the middle of each stretch, where neither end was looked at
  const minutes = parts.map(
    (p) => Math.round((p.from + (p.to - p.from) * 0.4) / 6e4) * 6e4,
  );
  for (const ms of minutes) {
    const when = new Date(ms).toISOString();
    let day = await openAt(ms);
    // the live day came before the font did: opened again, it is kept by then
    for (let n = 0; n < 3 && day.fonts?.length; n += 1) day = await openAt(ms);
    const { early, live, hidden, fonts } = day;
    expect(hidden, when).toBe(false);
    expect(
      early!.map((p) => p.place),
      when,
    ).toEqual(live.map((p) => p.place));
    const moved = early!.flatMap((p, n) => {
      const by = Math.max(...p.box.map((x, k) => Math.abs(x - live[n]!.box[k]!)));
      return by > 1 && !p.unseen
        ? [[p.place, p.text, p.box, live[n]!.box].join(" · ")]
        : [];
    });
    expect(moved, when + " " + fonts).toEqual([]);
    const other = early!.flatMap((p, n) =>
      !p.unseen && p.text !== live[n]!.text ? [[p.text, live[n]!.text]] : [],
    );
    expect(other, when).toEqual([]);
  }
});

/** The glasses the server holds. */
async function water(): Promise<number> {
  const r = await context.request.get(URL0 + "/api/sync/load");
  expect(r.status()).toBe(200);
  const { tables } = JSON.parse(gunzipSync(await r.body()).toString()) as {
    tables: { entries: { kind: string; deletedAt: string | null }[] };
  };
  return tables.entries.filter((e) => e.kind === "water" && !e.deletedAt).length;
}

test("a tap on it is done once, on the live day; the write leaves no old drawing", async () => {
  await openAt(Date.parse(NOW));
  await expect(page.locator(".k-week")).toBeVisible();
  await page.waitForTimeout(2500);
  const before = await water();
  const { hidden } = await openAt(Date.parse(NOW), true);
  expect(hidden).toBe(false);
  await expect(page.getByText("Acqua · 250 ml").first()).toBeVisible();
  await page.waitForTimeout(1500);
  expect(await water()).toBe(before + 1);
  // written: the browser closed at once, the next opening shows no day from before the glass
  await context.close();
  page = await open(true);
  await watching(page);
  await page.goto(URL0 + "/oggi");
  const { early, live, hidden: shut } = await seen(page);
  if (early && !shut)
    for (const [n, p] of early.entries())
      if (!p.unseen) expect(p.text).toBe(live[n]!.text);
});

test("the diary shut, other levels, another minute: not shown, the page waits as before", async () => {
  await context.setOffline(false);
  await drawnAhead().toBeGreaterThan(0);
  const shown = async (set: [string, string] | null, ms = Date.parse(NOW)) => {
    await aside(page);
    await page.evaluate((s) => s && localStorage.setItem(...s), set);
    await file(page, Date.parse(NOW));
    await context.clock.setFixedTime(new Date(ms));
    const at = await context.newPage();
    await watching(at);
    await at.goto(URL0 + "/oggi");
    await at.waitForFunction(() => (window as Own).__hidden !== undefined);
    const hidden = await at.evaluate(() => (window as Own).__hidden);
    await page.close();
    page = at;
    await aside(page);
    await page.evaluate((s) => s && localStorage.removeItem(s[0]), set);
    return !hidden;
  };
  expect(await shown(null)).toBe(true);
  expect(await shown(["lifeos.locale.out", "1"])).toBe(false);
  expect(await shown(["lifeos.level.oggi.settimana", "0"])).toBe(false);
  expect(await shown(null, Date.parse(NOW) + 9 * 36e5)).toBe(false);
});
