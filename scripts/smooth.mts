/**
 * How smooth the app's moves are (VIS-90): each one played by a finger on the built app at 360 px,
 * the processor slowed 4 times, headless. Prints, a line a move, the middle run of N: frames later
 * than 16,7 and 33 ms, the longest one, the layout shift (the finger's own moves counted too), the
 * layouts done, the elements styled again and the ms of script, style and layout. Two builds, two
 * addresses with a comma: their runs take turns, so a busy computer weighs the same on both. The
 * elements are the number to trust there; the ms and the frames move with the load. The made-up
 * account served first, as `e2e/made-up.ts` says:
 *
 *   npx tsx scripts/smooth.mts http://localhost:3362[,http://…] [runs] [only,moves] > out.json
 */
import { chromium, devices, type CDPSession, type Page } from "@playwright/test";
import { MADE_UP, NOW, PAGES } from "../e2e/places";

const [urls = "http://localhost:3340", runs = "5", only] = process.argv.slice(2);
const GYM = PAGES["/corpo/sessione/:id (in corso)"]!;
const DAY = "/oggi/2026-12-15";

type Hand = {
  page: Page;
  tap: (sel: string, i?: number) => Promise<void>;
  hold: (sel: string, i?: number) => Promise<void>;
  drag: (sel: string, dx: number, i?: number) => Promise<void>;
};
/** A move: its page, what is done before it is watched, and the move. */
type Move = [string, (h: Hand) => Promise<unknown>, ((h: Hand) => Promise<unknown>)?];
const BOX = "main button.k-head:not(.k-cover):visible";
const LIST = "/cibo/elenco";
const NAME = "main button.k-head.k-hold:visible";
const open = (i: number) => (h: Hand) => h.tap(BOX, i);
const type = async (h: Hand, v: string) => {
  await h.page.locator("input.k-misin").first().fill(v);
  await h.page.keyboard.press("Enter");
};
const MOVES: Record<string, Move> = {
  "oggi: apri": [DAY, open(1)],
  "oggi: chiudi": [DAY, open(1), open(1)],
  "oggi: riga di lato, torna": [
    DAY,
    (h) => h.drag("main .k-swipe:visible .k-head", -60, 1),
  ],
  "oggi: ripiega una parte": [DAY, (h) => h.tap("main button.k-part.toggle:visible")],
  "oggi: mostra gli orari": [DAY, (h) => h.tap("main .k-chip:has-text('Orari')")],
  "oggi: apri il voto": [DAY, (h) => h.tap("main .k-dc-voto")],
  "oggi: aggiungi": [DAY, (h) => h.tap("button.k-kinadd[aria-label='Aggiungi']:visible")],
  "oggi: cambia giorno": [DAY, (h) => h.tap("[aria-label^='lunedì 14']:visible")],
  "oggi: cambia giorno, di lato": [DAY, (h) => h.drag("main button.k-part.toggle", 150)],
  "elenco: tieni un nome": [LIST, (h) => h.hold(NAME)],
  "elenco: salva": [
    LIST,
    (h) => type(h, "Mela " + (Date.now() % 97)),
    (h) => h.hold(NAME),
  ],
  "elenco: annulla": [
    LIST,
    (h) => h.tap(".k-toast button"),
    async (h) => {
      await h.hold(NAME);
      await type(h, "Mela rossa");
      await h.page.waitForSelector(".k-toast button");
    },
  ],
  "elenco: apri": [LIST, open(0)],
  "elenco: chiudi": [LIST, open(0), open(0)],
  "elenco: cambia ordine": [LIST, (h) => h.tap("main .k-chip:has-text('Nome')")],
  "elenco: cambia vista": [LIST, (h) => h.tap("main .k-chip:has-text('Pasti salvati')")],
  "andamento: cambia area": [
    "/oggi/andamento",
    (h) => h.tap("main .k-chip:has-text('Corpo')"),
  ],
  "andamento: apri": ["/oggi/andamento", open(0)],
  "impostazioni: un passo": ["/profilo", (h) => h.tap("[aria-label='Altezza: più 1']")],
  "palestra: cambia esercizio": [GYM, (h) => h.tap(".k-livechip[aria-pressed]", 1)],
  "palestra: cambia serie": [GYM, (h) => h.tap(".k-liveserie button.bar", 1)],
  "palestra: tieni un esercizio": [GYM, (h) => h.hold(".k-livechip[aria-pressed]", 1)],
  "palestra: apri il voto": [GYM, (h) => h.tap(".k-livevoto")],
};

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const hand = (page: Page, cdp: CDPSession): Hand => {
  const at = async (sel: string, i: number) => {
    const l = page.locator(sel).nth(i);
    await l.scrollIntoViewIfNeeded();
    const r = (await l.boundingBox())!;
    return { x: r.x + r.width / 2, y: Math.min(r.y + r.height / 2, 600) };
  };
  const touch = (kind: string, p?: { x: number; y: number }) =>
    cdp.send("Input.dispatchTouchEvent", {
      type: kind as "touchStart",
      touchPoints: p ? [p] : [],
    });
  return {
    page,
    tap: async (sel, i = 0) => {
      const p = await at(sel, i);
      await page.touchscreen.tap(p.x, p.y);
    },
    hold: async (sel, i = 0) => {
      await touch("touchStart", await at(sel, i));
      await wait(700);
      await touch("touchEnd");
    },
    drag: async (sel, dx, i = 0) => {
      const p = await at(sel, i);
      await touch("touchStart", p);
      for (let k = 1; k <= 12; k++) {
        await touch("touchMove", { x: p.x + (dx * k) / 12, y: p.y });
        await wait(16);
      }
      await touch("touchEnd");
    },
  };
};

/** In the page: every frame's length and every shift, from now on. */
const watch = () => {
  const w = window as unknown as { seen: { frames: number[]; shift: number } };
  const seen = (w.seen = { frames: [] as number[], shift: 0 });
  new PerformanceObserver((l) => {
    for (const e of l.getEntries())
      seen.shift += (e as unknown as { value: number }).value;
  }).observe({ type: "layout-shift" });
  let last = performance.now();
  const next = (t: number) => {
    seen.frames.push(t - last);
    last = t;
    if (w.seen === seen) requestAnimationFrame(next);
  };
  requestAnimationFrame(next);
};

const b = await chromium.launch({ channel: "chrome", headless: true });
/** A build's own page, signed in, and what it has cost so far. */
const enter = async (url: string) => {
  const ctx = await b.newContext({
    ...devices["iPhone 13"],
    viewport: { width: 360, height: 705 },
    colorScheme: "dark",
    baseURL: url,
    timezoneId: "Europe/Rome",
  });
  // tsx names the functions it compiles; the page has not its helper
  await ctx.addInitScript({ content: "globalThis.__name = (f) => f" });
  const page = await ctx.newPage();
  page.setDefaultTimeout(9000);
  await page.clock.setSystemTime(NOW);
  await page.goto("/sign-in");
  await page.fill("input[type=email]", MADE_UP.email);
  await page.fill("input[type=password]", MADE_UP.password);
  await page.click("button[type=submit]");
  await page.waitForURL((u) => u.pathname.startsWith("/oggi"));
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Performance.enable");
  /** What the page has cost so far: layouts, and the ms of script, style and layout. */
  const cost = async () => {
    const { metrics } = await cdp.send("Performance.getMetrics");
    const of = (name: string) => metrics.find((m) => m.name === name)!.value;
    return {
      layouts: of("LayoutCount"),
      script: of("ScriptDuration") * 1000,
      style: of("RecalcStyleDuration") * 1000,
      layout: of("LayoutDuration") * 1000,
    };
  };
  let styled = 0;
  cdp.on("Tracing.dataCollected", ({ value }) => {
    for (const e of value as unknown as Styled[])
      if (e.name === "UpdateLayoutTree") styled += e.args?.elementCount ?? 0;
  });
  const trace = async () => {
    styled = 0;
    await cdp.send("Tracing.start", { categories: "devtools.timeline" });
  };
  const traced = async () => {
    const done = new Promise((ok) => cdp.once("Tracing.tracingComplete", ok));
    await cdp.send("Tracing.end");
    await done;
    return styled;
  };
  return { url, page, cdp, cost, trace, traced };
};
type Styled = { name: string; args?: { elementCount?: number } };
const builds = [];
for (const u of urls.split(",")) builds.push(await enter(u));
const mid = (n: number[]) => n.sort((x, y) => x - y)[Math.floor(n.length / 2)]!;
const slow = (cdp: CDPSession, rate: number) =>
  cdp.send("Emulation.setCPUThrottlingRate", { rate });
/** One run of a move on a build. */
async function run({ page, cdp, cost, trace, traced }: (typeof builds)[0], m: Move) {
  const [path, move, before] = m;
  try {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const h = hand(page, cdp);
    await before?.(h);
    await wait(900);
    await slow(cdp, 4);
    await page.evaluate(watch);
    await wait(200);
    await trace();
    const from = await cost();
    await page.evaluate(() => {
      const s = (window as unknown as { seen: { frames: number[] } }).seen;
      s.frames.length = 0;
    });
    await move(h);
    await wait(1100);
    const s = await page
      .evaluate(
        () => (window as unknown as { seen: { frames: number[]; shift: number } }).seen,
      )
      .catch(() => null);
    const to = await cost();
    if (!s) throw new Error("the page was loaded again");
    return {
      // half a millisecond is the clock's own noise
      late: s.frames.filter((f) => f > 17.2).length,
      later: s.frames.filter((f) => f > 33.9).length,
      worst: Math.round(Math.max(...s.frames)),
      shift: Math.round(s.shift * 1000) / 1000,
      ...Object.fromEntries(
        Object.entries(to).map(([k, v]) => [k, Math.round(v - from[k as "script"])]),
      ),
      styled: await traced(),
    };
  } catch (e) {
    await traced().catch(() => 0);
    throw e;
  } finally {
    await slow(cdp, 1);
  }
}
const out: Record<string, Record<string, number>[]> = {};
for (const [name, move] of Object.entries(MOVES)) {
  if (only && !only.split(",").some((o) => name.includes(o))) continue;
  const got = builds.map(() => ({}) as Record<string, number[]>);
  try {
    for (let r = 0; r < Number(runs); r++)
      for (const [i, build] of builds.entries())
        for (const [k, v] of Object.entries(await run(build, move)))
          (got[i]![k] ??= []).push(v);
    out[name] = got.map((g) =>
      Object.fromEntries(Object.entries(g).map(([k, v]) => [k, mid(v)])),
    );
    for (const row of out[name]) console.error(name.padEnd(32), JSON.stringify(row));
  } catch (e) {
    console.error(name.padEnd(32), "not measured:", String(e).split("\n")[0]);
  }
}
console.log(JSON.stringify(out, null, 1));
await b.close();
