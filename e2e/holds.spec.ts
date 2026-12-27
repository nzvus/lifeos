// Every kind of hold the kit has, pressed with a real touch on the `/kit` gallery (W-216, PAT-13:
// «one long press for the whole app»): it acts, and nothing the finger does after undoes it. One
// row a kind, from the code: each use of `useHold` and `useHoldAway`, and each piece on the engine
// of a value typed in place (`useValueEdit`). One is not here, since no page reaches it: a
// choice opened by a hold alone (`FactRow` `ChoiceHold` without `tap`).
import { expect, test, type CDPSession, type Locator, type Page } from "@playwright/test";
import { HOLD_MS, LOCK_PX, SIGN_MS } from "../packages/kit/src/hold";

// his phone's: 360 wide, what Chrome leaves of its height
test.use({ viewport: { width: 360, height: 649 } });

type On = (page: Page) => Locator;
type Kind = {
  kind: string;
  /** The piece pressed, in its middle. */
  at: On;
  /** Seen once the hold has acted, never before; null: there is nothing to change, it does nothing. */
  held: On | null;
  /** Seen once it is tapped, never before; null: its tap has nothing to do in the gallery. */
  tap: On | null;
  /** What to open first. */
  first?: On;
};

const at =
  (selector: string, n = 0): On =>
  (page) =>
    page.locator(selector).nth(n);
/** A piece in one of the samples made for this check (`holds-sample.tsx`). */
const own = (name: string, selector: string, n = 0) =>
  at(`[data-hold="${name}"] ${selector}`, n);
const FIELD = "input.k-misin";
const toast =
  (text: string): On =>
  (page) =>
    page.locator(".k-toast", { hasText: text });
const potato = "#stato > .k-statorow >> nth=0 >> ";
const choice = "#scelta .k-box >> nth=0 >> button";
const lamponi = "#stato .k-box >> nth=1 >> ";

const KINDS: Kind[] = [
  // useHold
  {
    kind: "the rail sideways: its clock",
    at: own("rail", ".k-rail"),
    held: own("rail", "p"),
    tap: own("rail", "p"),
  },
  {
    kind: "the gym's name: the session's verbs",
    at: at("#tenuti button.k-livename[aria-expanded=false]"),
    held: at("#tenuti .k-livehead.held"),
    tap: null,
  },
  {
    kind: "the micros' bars: the one under the finger typed",
    at: own("micro", ".k-msky-bars"),
    held: own("micro", FIELD),
    // the hold opens the label too, with its field
    tap: own("micro", ".k-msky-label:not(:has(input))"),
  },
  {
    kind: "a micro's line of a sum: why it is not typed",
    at: own("micro-sum", ".k-msky-name"),
    held: (page) =>
      page.locator('[data-hold="micro-sum"] [role=status]', { hasText: "somma" }),
    tap: own("micro-sum", ".k-msky-name[aria-expanded=true]"),
  },
  {
    kind: "a pack that can only go: its bin",
    at: own("bin", ".k-variant", 1),
    held: own("bin", ".k-grownpart .k-binkey"),
    tap: own("bin", ".k-grownpart .k-binkey"),
  },
  {
    kind: "a food's start: its choices",
    at: at(lamponi + ".k-stato", 0),
    held: at('#stato [aria-label="Come lo compri"]'),
    tap: at('#stato [aria-label="Come lo compri"]'),
  },
  {
    kind: "a prep with nothing to change",
    at: at(potato + '[aria-label^="Al forno"]'),
    held: null,
    tap: at(potato + '[aria-label^="Al forno"][aria-pressed=true]'),
  },
  {
    kind: "a yes/no: its choices",
    at: at('#scelta button[aria-label^="A digiuno"]'),
    held: at('#scelta button[aria-label^="A digiuno"][aria-expanded=true]'),
    tap: null,
  },
  {
    kind: "a long choice: its choices, as its tap",
    at: at('#scelta button.k-misnum[aria-label^="Gruppo"]'),
    held: at(choice + '[aria-label^="Gruppo"][aria-expanded=true]'),
    tap: at(choice + '[aria-label^="Gruppo"][aria-expanded=true]'),
  },
  // useHoldAway
  {
    kind: "a gym's exercise: its verbs",
    at: at('#dal-vivo .k-livechip:has-text("Lat pulldown")'),
    held: at('#dal-vivo .k-livechips.held:has-text("Lat pulldown")'),
    tap: at('#dal-vivo .k-livechip[aria-pressed=true]:has-text("Lat pulldown")'),
  },
  {
    kind: "a gym's set: the one the keys change",
    at: at('#dal-vivo .k-liveserie >> nth=0 >> [aria-label="serie 1"]'),
    held: at('#dal-vivo .k-liveserie >> nth=0 >> [aria-label="serie 1"].lit'),
    tap: at('#dal-vivo .k-liveserie >> nth=0 >> [aria-label="serie 1"].lit'),
  },
  {
    kind: "a set of the cube",
    at: own("cube", "button.col", 2),
    held: own("cube", "button.col:nth-of-type(3).lit"),
    tap: own("cube", "button.col:nth-of-type(3).lit"),
  },
  {
    kind: "a part of the cube's row: its verbs",
    at: own("cube", ".k-cubekey", 1),
    held: own("cube", ".k-cubelegend.held"),
    tap: own("cube", ".k-cubekey:nth-of-type(2)[aria-pressed=true]"),
  },
  // useValueEdit: the field over the value
  {
    kind: "the rail's time written out",
    at: own("rail-times", ".k-rail"),
    held: own("rail-times", FIELD),
    tap: null,
  },
  {
    kind: "a night's end",
    at: own("night", "button.k-misnum"),
    held: own("night", FIELD),
    tap: null,
  },
  {
    kind: "a box's name",
    at: at("#rinomina button.k-head"),
    held: at("#rinomina " + FIELD),
    tap: at("#rinomina button.k-head[aria-expanded=true]"),
  },
  {
    kind: "a line's grams",
    at: at("#ingredienti button.k-iamount"),
    held: at("#ingredienti " + FIELD),
    tap: at("#ingredienti " + FIELD),
  },
  {
    kind: "the dock's count",
    at: at("#dock .k-dock >> nth=0 >> .k-dockchip.count .k-misnum"),
    held: at("#dock .k-dock >> nth=0 >> .k-dockchip.count " + FIELD),
    tap: at("#dock .k-dock >> nth=0 >> .k-dockchip.count " + FIELD),
  },
  {
    kind: "a kcal asked for",
    at: at("#da-dire .k-mcell.k-hold"),
    held: at("#da-dire " + FIELD),
    tap: at("#da-dire " + FIELD),
  },
  {
    kind: "a sum's cell: why it is not typed",
    at: own("limits-sum", ".k-mcell.kcal"),
    held: toast("somma"),
    tap: own("limits-sum", ".k-mcell.kcal[aria-expanded=true]"),
  },
  {
    kind: "a macro's ring",
    at: at("#misure .k-ring-sq"),
    held: at("#misure " + FIELD),
    tap: at("#misure .k-ring-sq[aria-pressed=true]"),
  },
  {
    kind: "a sum's ring: why it is not typed",
    at: own("limits-sum", ".k-ring-sq"),
    held: toast("somma"),
    tap: own("limits-sum", ".k-ring-sq[aria-pressed=true]"),
  },
  {
    kind: "a micro's line",
    first: own("micro", ".k-msky-bars"),
    at: own("micro", ".k-msky-name"),
    held: own("micro", FIELD),
    tap: own("micro", ".k-msky-name[aria-expanded=true]"),
  },
  {
    kind: "the gym's number",
    at: at("#tenuti .k-steptap"),
    held: at("#tenuti .k-livestep " + FIELD),
    tap: at("#tenuti .k-steptap[aria-expanded=true]"),
  },
  {
    kind: "a drink's step",
    at: own("step", ".k-stepv"),
    held: own("step", FIELD),
    tap: own("step", ".k-stepends"),
  },
  {
    kind: "a drink's time",
    at: own("step", ".k-steppre"),
    held: own("step", FIELD),
    tap: own("step", ".k-stepends"),
  },
  {
    kind: "a brand's name",
    at: at("#confezioni .k-variant.k-hold", 1),
    held: at("#confezioni .k-grownpart " + FIELD),
    // its own row's part, with no field open: two samples lower down are drawn grown
    tap: at("#confezioni .k-stack >> nth=0 >> .k-grownpart:not(:has(input))"),
  },
];

/** A piece's middle, once it hears a finger and nothing moves it. */
async function still(page: Page, piece: Locator) {
  // what the gallery draws late moves what is under it: pressed once it stands still
  const where = () =>
    piece.evaluate((e) => {
      e.scrollIntoView({ block: "center", inline: "center" });
      const r = e.getBoundingClientRect();
      // whole pixels: 12 is 12
      const [x, y] = [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)];
      // a part that is no button of its own: its tile hears the finger
      const on = (e.closest("button") ?? e).contains(document.elementFromPoint(x, y));
      // drawn by the server, deaf until React has taken it: a slow computer pressed it before
      const alive = Object.keys(e).some((k) => k.startsWith("__reactProps"));
      return { x, y, on: on && alive, page: document.documentElement.scrollHeight };
    });
  let [last, same] = ["", 0];
  await expect
    .poll(
      async () => {
        const [now, was] = [JSON.stringify(await where()), last];
        last = now;
        same = now === was && JSON.parse(now).on ? same + 1 : 0;
        return same >= 3;
      },
      {
        message: "the finger is on the piece, standing still",
        intervals: [150],
        timeout: 20_000,
      },
    )
    .toBe(true);
  return JSON.parse(last) as { x: number; y: number };
}

/** A finger on the piece: what it does, and what the browser made of it. */
async function finger(page: Page, k: Kind) {
  const cdp: CDPSession = await page.context().newCDPSession(page);
  // a slow computer, to try the trial itself: SLOW=6
  if (process.env.SLOW)
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: Number(process.env.SLOW) });
  await page.goto("/kit");
  await page.waitForLoadState("networkidle");
  // the samples drawn open, marked by React's effects or grown when their part has come late: till
  // then all that is under them moves. Once, at the load: any tap outside shuts them
  await page.waitForFunction(
    () =>
      document.querySelector("[data-press=open]") &&
      document.querySelector("#scelta .k-grownpart"),
  );
  let { x, y } = await still(page, k.first ? k.first(page) : k.at(page));
  const send = (type: "touchStart" | "touchMove" | "touchEnd", dx = 0, dy = 0) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x: x + dx, y: y + dy }],
    });
  /** Lifted at once, not when the page has answered: a slow one would make it a hold. */
  const tap = () => Promise.all([send("touchStart"), send("touchEnd")]);
  if (k.first) {
    await tap();
    ({ x, y } = await still(page, k.at(page)));
  }
  await page.evaluate(() => {
    const w = window as unknown as { cancels: number };
    w.cancels = 0;
    document.addEventListener("pointercancel", () => (w.cancels += 1), true);
  });
  return {
    down: () => send("touchStart"),
    /** In steps, as a finger goes: at once, so before the hold's time on any machine. */
    slide: async (dx: number, dy: number, steps = 4) => {
      for (let i = 1; i <= steps; i++)
        await send("touchMove", (dx * i) / steps, (dy * i) / steps);
    },
    up: () => send("touchEnd"),
    tap,
    cancels: () =>
      page.evaluate(() => (window as unknown as { cancels: number }).cancels),
  };
}

/** A slowed browser draws the gallery's late pieces in seconds: late, not lost (27 Dec, 26 of 26). */
const timeout = process.env.SLOW ? 20_000 : 5_000;
const seen = (page: Page, on: On | null, n: 0 | 1, why: string) =>
  on ? expect(on(page), why).toHaveCount(n, { timeout }) : Promise.resolve();
/** A tile's sign as it starts: how it moves, that it has a colour, that it is the tile's size. */
type Sign = { after: number; move: string; filled: boolean; whole: boolean };
/** Heard in the page: between two calls from here the whole hold may be over. */
function recordSigns() {
  const w = window as unknown as { signs: Sign[] };
  w.signs = [];
  let from = 0;
  document.addEventListener("pointerdown", () => (from = performance.now()), true);
  new MutationObserver((all) => {
    for (const { target } of all) {
      const tile = target as HTMLElement;
      if (tile.getAttribute("data-press") !== "down") continue;
      const bar = getComputedStyle(tile, "::after");
      const near = (a: string, b: number) => Math.abs(parseFloat(a) - b) < 1.5;
      w.signs.push({
        after: performance.now() - from,
        move: bar.animationName + " " + bar.animationDuration,
        filled: !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(bar.backgroundColor),
        whole: near(bar.width, tile.clientWidth) && near(bar.height, tile.clientHeight),
      });
    }
  }).observe(document, {
    subtree: true,
    attributes: true,
    attributeFilter: ["data-press"],
  });
}

/** The page is busy as the finger lands: it hears nothing more for that long. */
const busyAtPress = (page: Page, ms: number) =>
  page.evaluate(
    (ms) =>
      document.addEventListener(
        "pointerdown",
        () => {
          const end = performance.now() + ms;
          while (performance.now() < end);
        },
        { once: true },
      ),
    ms,
  );

/** Long enough for what a lift sets off (a late click, a focus lost, a move) to have been. */
const SETTLED = 300;
const PAST = HOLD_MS + 150;

// its tests one by one over the browsers and CI's four parts: nothing here is written or shared
test.describe.configure({ mode: "parallel" });
/** How far and how long is the one hook's own (`hold.test.ts`): in CI pressed on its first kinds. */
const all = (i: number) => !process.env.CI || i < 3;

for (const [i, k] of KINDS.entries())
  test.describe("held: " + k.kind, () => {
    for (const [press, dx, dy, ms] of [
      ["still", 0, 0, 0],
      ["drifted 12 px sideways", LOCK_PX, 0, 0],
      ["drifted 12 px down", 0, LOCK_PX, 0],
      ["kept 2,5 s", 0, 0, 2500 - HOLD_MS],
    ].filter(() => all(i)) as [string, number, number, number][])
      test(press, async ({ page }) => {
        const f = await finger(page, k);
        await seen(page, k.held, 0, "nothing before the press");
        await f.down();
        if (dx || dy) await f.slide(dx, dy);
        if (k.held) await seen(page, k.held, 1, "the hold acts, the finger still down");
        else await page.waitForTimeout(PAST);
        await page.waitForTimeout(ms);
        await seen(page, k.held, 1, "it stands while the finger stays");
        await f.up();
        await page.waitForTimeout(SETTLED);
        await seen(page, k.held, 1, "it stands once the finger has lifted");
        // the hold's lift is no tap; where both do the same thing there is nothing to tell apart
        if (!k.held || (k.tap && k.tap(page).toString() !== k.held(page).toString()))
          await seen(page, k.tap, 0, "the tap's job is not done too");
        expect(await f.cancels(), "the browser took the press for a scroll").toBe(0);
      });

    test("16 px sideways, then still: neither a hold nor a tap", async ({ page }) => {
      test.skip(!all(i), "pressed on the first kinds");
      const f = await finger(page, k);
      await f.down();
      await f.slide(LOCK_PX + 4, 0, 1); // at once: a full computer took 400 ms over four
      await page.waitForTimeout(PAST);
      await f.up();
      await page.waitForTimeout(SETTLED);
      await seen(page, k.held, 0, "no hold");
      await seen(page, k.tap, 0, "no tap");
    });

    test("the one sign: the bar while held, nothing for a tap (W-216)", async ({
      page,
    }) => {
      const signs = () =>
        page.evaluate(() => (window as unknown as { signs: Sign[] }).signs);
      let f = await finger(page, k);
      await page.evaluate(recordSigns);
      await f.tap();
      await page.waitForTimeout(PAST);
      expect(await signs(), "a tap shows nothing").toEqual([]);
      f = await finger(page, k);
      await page.evaluate(recordSigns);
      await f.down();
      // waited for, not timed: a slow computer is late with the hold too
      if (k.held) await seen(page, k.held, 1, "the hold acts");
      else await page.waitForTimeout(PAST);
      await f.up();
      await page.waitForTimeout(SETTLED);
      await seen(page, k.held, 1, "it stands once the finger has lifted");
      const shown = await signs();
      if (!k.held) return expect(shown, "nothing to change: no sign").toEqual([]);
      expect(shown, "one tile, once").toHaveLength(1);
      const { after, ...drawn } = shown[0]!;
      expect(after, "a tap is over by then").toBeGreaterThanOrEqual(SIGN_MS - 5);
      expect(drawn).toEqual({ move: "k-hold 0.28s", filled: true, whole: true });
    });

    test("the lift heard late, the page busy: a hold all the same (W-216)", async ({
      page,
    }) => {
      test.skip(!all(i), "pressed on the first kinds");
      const f = await finger(page, k);
      await busyAtPress(page, 900);
      const down = f.down();
      await page.waitForTimeout(600);
      await Promise.all([down, f.up()]);
      await page.waitForTimeout(900 + SETTLED);
      await seen(page, k.held, 1, "the hold's job");
      if (!k.held || (k.tap && k.tap(page).toString() !== k.held(page).toString()))
        await seen(page, k.tap, 0, "never the tap's");
    });

    test("tapped: its own job, never the hold's", async ({ page }) => {
      const f = await finger(page, k);
      await seen(page, k.tap, 0, "nothing before the tap");
      await f.tap();
      await seen(page, k.tap, 1, "the tap's job");
      await page.waitForTimeout(PAST);
      if (k.held && (!k.tap || k.tap(page).toString() !== k.held(page).toString()))
        await seen(page, k.held, 0, "the hold's is not done too");
    });
  });

test("held, then slid: no row goes and no page turns (PAT-13, PAT-54, W-216)", async ({
  page,
}) => {
  const grams = KINDS.find((k) => k.kind === "a line's grams")!;
  const lines = page.locator("#ingredienti .k-irow");
  let f = await finger(page, grams);
  const all = await lines.count();
  await f.down();
  await seen(page, grams.held, 1, "the hold acts");
  await f.slide(-100, 0);
  const moved = await lines.evaluateAll(
    (all) => all.filter((e) => (e as HTMLElement).style.transform).length,
  );
  expect(moved, "no line moved aside").toBe(0);
  await f.up();
  await page.waitForTimeout(SETTLED);
  await expect(lines).toHaveCount(all);
  await seen(page, grams.held, 1, "the field is still open");
  // the same slide with no hold before it takes the line away
  f = await finger(page, grams);
  await f.down();
  await f.slide(-100, 0);
  await f.up();
  await expect(lines).toHaveCount(all - 1);

  // where no row is under the finger the slide is the page's: the gallery's leads to «#scorri»
  const name = KINDS.find((k) => k.kind === "a box's name")!;
  f = await finger(page, name);
  await f.down();
  await seen(page, name.held, 1, "the hold acts");
  await f.slide(-100, 0);
  await f.up();
  await page.waitForTimeout(SETTLED);
  expect(new URL(page.url()).hash).toBe("");
  await seen(page, name.held, 1, "the field is still open");
  f = await finger(page, name);
  await f.down();
  await f.slide(-100, 0);
  await f.up();
  await expect.poll(() => new URL(page.url()).hash).toBe("#scorri");
});
