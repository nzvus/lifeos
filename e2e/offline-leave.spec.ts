/**
 * The switch turned off with changes still to send (`?locale=no`; ADR-0070, `app/device/leave.ts`):
 * a glass drunk here with no network reaches the server exactly once, whatever comes between — no
 * network at the off link too, the tab closed, signed out, turned on again, another account signed
 * in — and the app installed from Chrome is left as it was. The server's own day is read from
 * another browser, at the level off. Made-up data (`made-up.ts`), a new database, profile and
 * server for each test; the clock at `NOW`.
 */
import { gunzipSync } from "node:zlib";
import { chromium, expect, test, type Browser, type Page } from "@playwright/test";
import { NOW } from "./places";
import {
  begin,
  channel,
  context,
  finish,
  kept,
  open,
  says,
  signIn,
  turnOn,
  URL0,
} from "./offline";

const SENT = "Spento: tutto è inviato.";
const WAITS = "1 modifica parte quando riapri lifeos in Chrome con la rete.";
const A_MEAL = /Riso, pollo e zucchine/;
const GLASS = "Aggiungi 250 ml di acqua";
const SECOND = { email: "second@example.invalid", password: "made-up-password-456" };

let page: Page;
let browser: Browser;
let other: Page;
let had: number;

type Entry = { kind: string; deletedAt: string | null };
/** The glasses the server holds, of whoever is signed in there. */
async function drinks(at: Page): Promise<number> {
  const r = await at.context().request.get(URL0 + "/api/sync/load");
  expect(r.status()).toBe(200);
  const { tables } = JSON.parse(gunzipSync(await r.body()).toString()) as {
    tables: { entries: Entry[] };
  };
  return tables.entries.filter((e) => e.kind === "water" && !e.deletedAt).length;
}
/** What the server's own page of today says, in the other browser. */
async function serverDay(): Promise<string[]> {
  await other.goto(URL0 + "/oggi");
  await other.waitForLoadState("networkidle");
  expect(await kept(other)).toBe(false);
  return says(other);
}
const mark = (at: Page) =>
  at.evaluate(() => localStorage.getItem("lifeos.locale.leaving"));
const said = (at: Page, text: string) =>
  expect(at.getByRole("status").filter({ hasText: text })).toBeVisible({
    timeout: 30_000,
  });
const off = (at: Page) => at.goto(URL0 + "/oggi?locale=no");
const holdSync = () => context.route("**/api/sync", (r) => r.abort());
const freeSync = () => context.unroute("**/api/sync");

/** Oggi on the device, no network, a glass drunk: what the day says then. */
async function drinkOffline(): Promise<string[]> {
  await context.setOffline(true);
  await page.goto(URL0 + "/oggi");
  await expect(page.locator("h1")).toBeVisible({ timeout: 20_000 });
  expect(await kept(page)).toBe(true);
  const before = await says(page);
  await page.getByRole("button", { name: GLASS }).click();
  await said(page, "Acqua · 250 ml");
  // said first, drawn a moment after
  await expect.poll(() => says(page)).not.toEqual(before);
  return says(page);
}
/** The glass is on the server once, a while later too, its page as the device drew the day. */
async function once(day: string[]) {
  await expect.poll(() => drinks(other), { timeout: 60_000 }).toBe(had + 1);
  await expect.poll(() => mark(page)).toBeNull();
  await page.waitForTimeout(3000);
  expect(await drinks(other)).toBe(had + 1);
  expect(await serverDay()).toEqual(day);
}

test.beforeEach(async () => {
  process.env.ALLOW_SIGNUP = "true";
  page = await begin();
  browser = await chromium.launch(channel ? { channel } : {});
  const its = await browser.newContext({
    viewport: { width: 360, height: 780 },
    colorScheme: "dark",
  });
  await its.clock.setFixedTime(new Date(NOW));
  other = await its.newPage();
  await signIn(other);
  had = await drinks(other);
  await signIn(page);
  await turnOn(page);
});
test.afterEach(async () => {
  delete process.env.ALLOW_SIGNUP;
  await browser?.close();
  await finish();
});

test("off with no network: the diary goes, the glass waits; the next page load with network sends it", async () => {
  const day = await drinkOffline();
  await off(page);
  await expect(page.getByText("La rete non risponde.")).toBeVisible();
  await expect(page.locator("h1")).toHaveCount(0);
  await said(page, WAITS);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + "-waits.png" });
  expect(await mark(page)).toBe("1");
  await context.close();

  page = await open(false);
  await page.goto(URL0 + "/oggi");
  expect(await kept(page)).toBe(false);
  await said(page, SENT);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + "-sent.png" });
  // the page was drawn before the glass came: it is asked again by itself
  await expect.poll(() => says(page)).toEqual(day);
  await once(day);
});

test("the network back and the off link at once: sent once; the link's word turns nothing again", async () => {
  const day = await drinkOffline();
  await context.setOffline(false);
  await off(page);
  await said(page, SENT);
  expect(await kept(page)).toBe(false);
  await expect.poll(() => says(page)).toEqual(day);
  await once(day);
  // the word is out of the address, and the router knows: a step on and back is no page load
  expect(new URL(page.url()).search).toBe("");
  await page.evaluate(() => ((window as { stays?: boolean }).stays = true));
  await page.locator(".k-nav a").filter({ hasText: "Elenco" }).click();
  await page.waitForURL((u) => u.pathname !== "/oggi");
  await page.goBack();
  await expect(page).toHaveURL(URL0 + "/oggi");
  await expect(page.locator(".k-week")).toBeVisible();
  expect(await page.evaluate(() => (window as { stays?: boolean }).stays)).toBe(true);
});

test("the tab closed between the off link and the send: sent by the next one", async () => {
  const day = await drinkOffline();
  await holdSync();
  await context.setOffline(false);
  await off(page);
  await said(page, WAITS);
  await context.close();
  expect(await drinks(other)).toBe(had);
  page = await open(false);
  await page.goto(URL0 + "/oggi/andamento/come-valutiamo");
  await said(page, SENT);
  await once(day);
});

/** «Esci», by the app's own page. */
async function leaveAccount() {
  await page.goto(URL0 + "/profilo");
  await page.getByRole("button", { name: "Esci", exact: true }).click();
  await page.waitForURL((u) => u.pathname === "/sign-in");
}

test("signed out between: nothing lost, sent once signed in again", async () => {
  const day = await drinkOffline();
  await holdSync();
  await context.setOffline(false);
  await off(page);
  await said(page, WAITS);
  await leaveAccount();
  await freeSync();
  await page.goto(URL0 + "/oggi");
  await page.waitForTimeout(3000);
  expect(await mark(page)).toBe("1");
  expect(await drinks(other)).toBe(had);
  await signIn(page);
  await said(page, SENT);
  await once(day);
});

test("off, then on again: the same store, the glass in the day and on the server once", async () => {
  const day = await drinkOffline();
  await off(page);
  await said(page, WAITS);
  await context.setOffline(false);
  await turnOn(page);
  expect(await mark(page)).toBeNull();
  await expect.poll(() => says(page)).toEqual(day);
  await once(day);
});

/** The first one out, a second made-up account made and signed in, by the app's own pages. */
async function secondIn() {
  await leaveAccount();
  await page.goto(URL0 + "/sign-up");
  await page.fill("input[type=email]", SECOND.email);
  await page.fill("input[type=password]", SECOND.password);
  await page.click("button[type=submit]");
  await page.waitForURL((u) => u.pathname === "/oggi");
}
async function firstBack() {
  await leaveAccount();
  await signIn(page);
}
/** The second one's pages are the server's, with nothing of the first's in them. */
async function nothingOfFirst() {
  for (const to of ["/oggi", "/oggi/2026-12-15", "/oggi"]) {
    await page.goto(URL0 + to).catch(() => {});
    await expect(page.locator(".k-week")).toBeVisible();
    await page.waitForTimeout(2500);
    // come by a move from the kept page, whose name stays in the head: the address says the server
    const { search } = new URL(page.url());
    expect(search === "?via=server" || !(await kept(page)), to).toBe(true);
    await expect(page.getByText(A_MEAL)).toHaveCount(0);
  }
  expect(await drinks(page)).toBe(0);
  expect(await drinks(other)).toBe(had);
}

test("another account while it is on: only the server's pages; the first's glass whole, sent when back", async () => {
  const day = await drinkOffline();
  await expect(page.getByText(A_MEAL).first()).toBeVisible();
  await holdSync();
  await context.setOffline(false);
  await secondIn();
  await freeSync();
  await nothingOfFirst();
  await firstBack();
  await page.goto(URL0 + "/oggi");
  await once(day);
});

test("another account turns it off, on and off: nothing of the first's shown nor lost, sent when back", async () => {
  const day = await drinkOffline();
  await holdSync();
  await context.setOffline(false);
  await secondIn();
  await freeSync();
  await off(page);
  await page.waitForTimeout(6000);
  expect(await mark(page)).toBe("1");
  await expect(page.getByText(/modific(a|he) /)).toHaveCount(0);
  await nothingOfFirst();
  await page.goto(URL0 + "/oggi?locale=oggi");
  await nothingOfFirst();
  await off(page);
  // the page takes the link's word out of its address: left before that, it holds the next move
  await expect(page).toHaveURL(URL0 + "/oggi");
  await firstBack();
  await said(page, SENT);
  await once(day);
});

test("the app installed from Chrome: the server's pages, and Chrome's own left as it was", async () => {
  await drinkOffline();
  await holdSync();
  await context.setOffline(false);
  const state = () =>
    page.evaluate(async () => ({
      level: localStorage.getItem("lifeos.locale"),
      leaving: localStorage.getItem("lifeos.locale.leaving"),
      files: (await caches.keys()).filter((n) => n.startsWith("oggi-")).length,
      keeper: (await navigator.serviceWorker.getRegistration("/"))?.active?.scriptURL,
    }));
  const was = await state();
  expect(was).toMatchObject({ level: "oggi", leaving: null });

  const own = await context.newPage();
  // `Emulation.setEmulatedMedia` does not change this one (tried, 25 Dec): the page's own answer
  await own.addInitScript(() => {
    const real = window.matchMedia.bind(window);
    window.matchMedia = (q) =>
      real(q === "(display-mode: standalone)" ? "(min-width: 1px)" : q);
  });
  let begun = 0;
  own.on("worker", () => begun++);
  for (const to of ["/oggi", "/oggi/2026-12-15", "/oggi?locale=no", "/oggi?locale=si"]) {
    await own.goto(URL0 + to).catch(() => {});
    await expect(own.locator(".k-week")).toBeVisible();
    const alone = () => matchMedia("(display-mode: standalone)").matches;
    expect(await own.evaluate(alone)).toBe(true);
    await own.waitForTimeout(2500);
    expect(await kept(own), to).toBe(false);
    if (!to.includes("locale")) expect(new URL(own.url()).search, to).toBe("?via=server");
    expect(await state(), to).toEqual(was);
  }
  // its own glass goes to the server, by the server's page
  await own.getByRole("button", { name: GLASS }).click();
  await expect.poll(() => drinks(other)).toBe(had + 1);
  expect(begun).toBe(0);

  // turned off in Chrome: the mark is not worked here, and Chrome's own tab sends
  await off(page);
  await said(page, WAITS);
  await page.close();
  await freeSync();
  await own.goto(URL0 + "/oggi");
  await own.waitForTimeout(4000);
  expect([begun, await mark(own)]).toEqual([0, "1"]);
  await own.close();
  page = await context.newPage();
  await page.goto(URL0 + "/oggi");
  await said(page, SENT);
  await expect.poll(() => drinks(other)).toBe(had + 2);
});

test("a browser never turned on: nothing kept, no worker, no file of the device asked for", async () => {
  const asked: string[] = [];
  let begun = 0;
  const its = await browser.newContext({ viewport: { width: 360, height: 780 } });
  const fresh = await its.newPage();
  fresh.on("request", (r) => asked.push(new URL(r.url()).pathname));
  fresh.on("worker", () => begun++);
  await signIn(fresh);
  await fresh.goto(URL0 + "/oggi");
  await fresh.waitForLoadState("networkidle");
  const keys = () =>
    fresh.evaluate(() =>
      Object.keys(localStorage).filter((k) => k.startsWith("lifeos.locale")),
    );
  const ofDevice = () => asked.filter((p) => /^\/(device\/|locale|api\/sync)/.test(p));
  expect([await keys(), begun, ofDevice()]).toEqual([[], 0, []]);
  // the off link there: nothing was ever here, so nothing is loaded for it
  await off(fresh);
  await expect.poll(keys).toEqual([]);
  expect([begun, ofDevice()]).toEqual([0, []]);
});

/** Another tab holds the store's file and does not let go, as one the phone froze. */
async function held(): Promise<Page> {
  await page.goto("about:blank");
  const tab = await context.newPage();
  await tab.goto(URL0 + "/robots.txt");
  const got = await tab.evaluate(async () => {
    const src = `(async()=>{const r=await navigator.storage.getDirectory();const f=await(await r.getDirectoryHandle("lifeos")).getFileHandle("state.txt");for(let n=0;n<100;n++){try{self.f=await f.createSyncAccessHandle();return postMessage(true)}catch{await new Promise(d=>setTimeout(d,100))}}postMessage(false)})()`;
    const w = new Worker(URL.createObjectURL(new Blob([src])));
    (window as Window & { held?: Worker }).held = w;
    return new Promise((done) => (w.onmessage = (e) => done(e.data)));
  });
  expect(got).toBe(true);
  return tab;
}

test("the store held by a frozen tab: said that it waits, on and off; sent once it is free", async () => {
  const day = await drinkOffline();
  await holdSync();
  await context.setOffline(false);
  const tab = await held();
  await page.goto(URL0 + "/oggi");
  await said(
    page,
    "1 modifica fatta qui non è ancora inviata: non rifarla, è conservata.",
  );
  await off(page);
  await said(page, WAITS);
  expect(await mark(page)).toBe("1");
  await tab.close();
  await freeSync();
  await page.goto(URL0 + "/oggi");
  await said(page, SENT);
  await once(day);
});

test("Chrome's files cleared with a glass waiting: said lost, never «all sent»", async () => {
  await drinkOffline();
  await holdSync();
  await context.setOffline(false);
  await page.goto(URL0 + "/robots.txt");
  await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    for (let n = 0; ; n++)
      try {
        return await root.removeEntry("lifeos", { recursive: true });
      } catch (e) {
        if (n === 50) throw e;
        await new Promise((done) => setTimeout(done, 200));
      }
  });
  await freeSync();
  await off(page);
  await said(
    page,
    "1 modifica mai inviata è andata persa: i dati di Chrome sono stati cancellati.",
  );
  expect(await mark(page)).toBeNull();
  expect(await drinks(other)).toBe(had);
});
