// A finger, by the browser's own touch: what it scrolls (W-280, §241 (b)); and the day's bar with
// a toast, the arrows and its numbers (W-266).
import { readFileSync } from "node:fs";
import { devices, expect, test, type Browser, type Page } from "@playwright/test";
import { TOAST_MS } from "../packages/kit/src/toast";
import { galleryWhole } from "./gallery";
import { MADE_UP, NOW, PAGES } from "./places";

// each test sets its own widths: once is enough
test.skip(({ viewport }) => viewport?.width !== 390, "run at one width");

/** The user's phone, and the narrowest. */
const PHONES = [
  { width: 360, height: 705 },
  { width: 320, height: 649 },
];

/**
 * The browser's own finger, from a point, by `dx`, `dy`, lifted at rest: in ten moves, or in the
 * `jumps` given; `seen` is read before the lift, or before the phone takes it away (`taken`: its
 * «back», from the screen's edge).
 */
async function finger(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  const send = (
    type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel",
    at?: [number, number],
  ) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: at ? [{ x: at[0], y: at[1] }] : [],
    });
  return async <T = void>(
    x: number,
    y: number,
    dx: number,
    dy: number,
    how: { jumps?: number[]; taken?: boolean; seen?: () => Promise<T> } = {},
  ) => {
    await send("touchStart", [x, y]);
    for (const part of how.jumps ?? Array.from({ length: 10 }, (_, i) => (i + 1) / 10)) {
      await send("touchMove", [x + dx * part, y + dy * part]);
      if (!how.jumps) await page.waitForTimeout(16);
    }
    await page.waitForTimeout(100);
    const seen = await how.seen?.();
    await send(how.taken ? "touchCancel" : "touchEnd");
    await page.waitForTimeout(200);
    return seen;
  };
}

/** The kinds of row the one shared rule of kit.css names, by their selector. */
function kinds() {
  const css = readFileSync("packages/kit/styles/kit.css", "utf8");
  const rule = /\n:is\(([^{}]*)\) \{\n  overflow-y: hidden;\n  overscroll-behavior/.exec(
    css,
  );
  // a comma inside `:is(…)` parts no kind
  return rule![1]!
    .split(/,(?![^(]*\))/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** The made-up account's own page, on a phone. */
async function mine(browser: Browser, viewport: { width: number; height: number }) {
  const context = await browser.newContext({
    ...devices["iPhone 13"],
    viewport,
    colorScheme: "dark",
    baseURL: MADE_UP.url,
    storageState: MADE_UP.state,
  });
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date(NOW));
  return page;
}

/** A finger on one row of each of `kinds`, up and then along: what went wrong, what is not there. */
async function tryRows(page: Page, kinds: string[]) {
  const drag = await finger(page);
  const [bad, unseen]: [string[], string[]] = [[], []];
  for (const kind of kinds) {
    // one that has more to show, else one that fits: that too kept the scroll
    const wide = await page.evaluate((kind) => {
      document.querySelector("[data-row]")?.removeAttribute("data-row");
      const rows = [...document.querySelectorAll(kind)].filter(
        (e) => e.getClientRects().length && getComputedStyle(e).overflowX === "auto",
      );
      const more = rows.find((e) => e.scrollWidth > e.clientWidth + 40);
      (more ?? rows[0])?.setAttribute("data-row", "");
      return rows.length ? !!more : null;
    }, kind);
    if (wide === null) {
      unseen.push(kind);
      continue;
    }
    const row = page.locator("[data-row]");
    const at = await row.evaluate((e) => {
      e.scrollIntoView({ block: "center", behavior: "instant" });
      e.scrollLeft = 0;
      const r = e.getBoundingClientRect();
      // up, or down where the page ends
      const left = document.documentElement.scrollHeight - innerHeight - scrollY;
      return { x: r.x + r.width / 2, y: r.y + r.height / 2, dy: left > 120 ? -120 : 120 };
    });
    const where = () => row.evaluate((e) => [scrollY, e.scrollLeft, e.scrollTop]);
    const from = await where();
    await drag(at.x, at.y, 0, at.dy);
    const down = await where();
    if (Math.abs(down[0]! - from[0]!) < 60 || down[1] !== from[1] || down[2] !== 0)
      bad.push(`${kind}: up and down ${from} → ${down}`);
    if (!wide) continue;
    await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), from[0]!);
    await drag(at.x, at.y, -80, 0);
    const along = await where();
    if (along[0] !== from[0] || along[1]! <= from[1]!)
      bad.push(`${kind}: sideways ${from} → ${along}`);
  }
  return { bad, unseen };
}

test("a scroll begun on a sideways row moves the page, one along it the row alone (W-280, §241 (b))", async ({
  page,
  browser,
}) => {
  await page.setViewportSize(PHONES[0]!);
  await page.goto("/kit");
  await page.waitForLoadState("networkidle");
  await galleryWhole(page);
  const gallery = await tryRows(page, kinds());
  expect(gallery.bad).toEqual([]);
  const day = await mine(browser, PHONES[0]!);
  await day.goto("/oggi");
  await day.waitForLoadState("networkidle");
  const today = await tryRows(day, gallery.unseen);
  await day.context().close();
  expect(today.bad).toEqual([]);
  // drawn neither in the gallery nor on Oggi: not tried
  expect(today.unseen).toEqual([".k-tabs", ".k-at-facts"]);
});

/**
 * Each piece a finger pulls sideways, as `useKeepPull` keeps it, those of the gallery and those of
 * Oggi: how far it is flicked, px, on Oggi short of what it does; and the ms till the tap, while
 * the throw that was left behind still ran.
 */
const PULLED: Record<string, [string, number, number]> = {
  "a pasto's line": ["#ingredienti .k-irow:has(.k-iamount)", 180, 400],
  "a clock": [".k-clock-ruler", 180, 400],
  "the day's food": [".k-daytotal [role=slider]", 180, 400],
};
const PULLED_TODAY: typeof PULLED = {
  "the week": [".k-week", 65, 150],
  "an entry": [".k-swipe:has(> .under):has(.k-box)", 95, 300],
};

test("after a piece is flicked sideways the next tap is a tap (W-216 (5))", async ({
  page,
  browser,
}) => {
  // the browser kept a throw no one saw, and the tap, on «Annulla» too, was the hand that stops it
  const flickThenTap = async (
    on: Page,
    [selector, by, wait]: [string, number, number],
  ) => {
    const finger = await on.context().newCDPSession(on);
    const send = (type: "touchStart" | "touchMove" | "touchEnd", at?: [number, number]) =>
      finger.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: at ? [{ x: at[0], y: at[1] }] : [],
      });
    const at = await on
      .locator(selector)
      .first()
      .evaluate((e) => {
        e.scrollIntoView({ block: "center", behavior: "instant" });
        const r = e.getBoundingClientRect();
        document.querySelector("#tap")?.remove();
        const key = document.createElement("button");
        key.id = "tap";
        key.style.cssText =
          "position:fixed;right:0;bottom:0;width:60px;height:60px;z-index:99";
        key.onclick = () => key.setAttribute("data-tapped", "");
        document.body.append(key);
        return { x: r.right - 30, y: r.y + Math.min(r.height / 2, 20) };
      });
    await on.waitForTimeout(300);
    await send("touchStart", [at.x, at.y]);
    for (const part of [0.25, 0.5, 0.75, 1])
      await send("touchMove", [at.x - by * part, at.y]);
    await send("touchEnd");
    await on.waitForTimeout(wait);
    const { width, height } = on.viewportSize()!;
    await send("touchStart", [width - 30, height - 30]);
    await send("touchEnd");
    await on.waitForTimeout(200);
    return on.locator("#tap[data-tapped]").count();
  };
  await page.goto("/kit");
  await page.waitForLoadState("networkidle");
  await galleryWhole(page);
  const tapped: Record<string, number> = {};
  for (const [name, piece] of Object.entries(PULLED))
    tapped[name] = await flickThenTap(page, piece);
  const { day } = await anEntry(browser);
  for (const [name, piece] of Object.entries(PULLED_TODAY))
    tapped[name] = await flickThenTap(day, piece);
  await day.context().close();
  const kinds = Object.keys({ ...PULLED, ...PULLED_TODAY });
  expect(tapped).toEqual(Object.fromEntries(kinds.map((k) => [k, 1])));
});

/** Its box's first entry opened, nothing it sends answered: what a test does is never kept. */
async function anEntry(browser: Browser) {
  const day = await mine(browser, { width: 360, height: 649 });
  await day.goto("/oggi");
  await day.waitForLoadState("networkidle");
  // the hour's own line stands in it too
  const entry = day.locator(".k-swipe:has(> .under):has(.k-box)").first();
  await entry.locator("button.k-head").first().click();
  await expect(entry.locator(".k-actrow")).toBeVisible();
  await day.waitForLoadState("networkidle");
  await day.waitForTimeout(700);
  await day.route("**/*", (r) =>
    r.request().method() === "POST" ? r.abort() : r.fallback(),
  );
  return { day, entry };
}

test("in an entry a row with no more to show leaves the slide to the entry (W-219 (8))", async ({
  browser,
}) => {
  const { day, entry } = await anEntry(browser);
  const drag = await finger(day);
  const rows = entry.locator(":is(.k-hrow, .k-xor, .k-msky-scroll)");
  const tried = { more: 0, none: 0 };
  for (const row of await rows.all()) {
    if (!(await row.isVisible())) continue;
    const at = await row.evaluate((e) => {
      e.scrollIntoView({ block: "center", behavior: "instant" });
      e.scrollLeft = 0;
      // on a tile: the 4 px between two are the row's
      const r = [...e.children].find((c) => c.clientWidth > 20)!.getBoundingClientRect();
      return {
        ...{ x: r.x + r.width / 2, y: r.y + r.height / 2 },
        more: e.scrollWidth > e.clientWidth + 1,
        name: e.className,
      };
    });
    // not as far as it goes out: 35 % of its width
    const by = await drag(Math.max(at.x, 100), at.y, -90, 4, {
      seen: () =>
        entry.evaluate(
          (e) => new DOMMatrix(getComputedStyle(e.querySelector(".over")!).transform).m41,
        ),
    });
    const slid = await row.evaluate((e) => e.scrollLeft);
    tried[at.more ? "more" : "none"]++;
    expect({ entry: by! < -40, row: slid > 0 }, at.name).toEqual({
      entry: !at.more,
      row: at.more,
    });
  }
  expect(tried.none).toBeGreaterThan(1);
  await day.context().close();
});

test("a slide of the week turns the week alone; a scroll begun on a day, or a slide the phone takes, turns nothing (PAT-54, W-219 (8))", async ({
  browser,
}) => {
  const day = await mine(browser, { width: 360, height: 649 });
  const HERE = "/oggi/2026-12-15";
  await day.goto(HERE);
  await day.waitForLoadState("networkidle");
  const drag = await finger(day);
  const path = () => new URL(day.url()).pathname;
  const pill = () => day.locator(".k-pgswipe .pill").count();
  const week = (await day.locator(".k-week").boundingBox())!;
  const [x, y] = [week.x + week.width / 2, week.y + week.height / 2];
  await drag(x, y, 6, -200);
  expect([path(), await day.evaluate(() => scrollY > 60)]).toEqual([HERE, true]);
  await day.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  // from the screen's edge, on the week and where no piece keeps the finger
  await drag(3, y, 200, 0, { taken: true });
  const free = await day.evaluate(() => {
    const own = ".k-swipe, .k-iswipe, .k-week, .k-month, .k-band, [data-own-swipe]";
    for (let at = 60; at < innerHeight - 140; at += 12) {
      const it = document.elementFromPoint(6, at);
      if (it?.closest("main") && !it.closest(own)) return at;
    }
    return null;
  });
  expect(free).not.toBeNull();
  // the day beside it is drawn while the finger is there, and goes with it
  expect(await drag(6, free!, 200, 0, { taken: true, seen: pill })).toBe(1);
  expect(await pill()).toBe(0);
  expect(path()).toBe(HERE);
  // begun on the week, the page draws no day beside it
  expect(await drag(x, y, -100, 3, { seen: pill })).toBe(0);
  await day.waitForURL("**/oggi/2026-12-22");
  await day.context().close();
});

test("a scroll begun on a short panel that could scroll in place moves the page (W-219 (8))", async ({
  browser,
}) => {
  const { day, entry } = await anEntry(browser);
  await entry.locator(".k-xor > button").first().click();
  const panel = entry.locator(".k-xorpanel");
  await expect(panel).toBeVisible();
  await day.waitForTimeout(700);
  const at = await panel.evaluate((e) => {
    e.scrollIntoView({ block: "center", behavior: "instant" });
    const r = e.getBoundingClientRect();
    return {
      ...{ x: r.x + r.width / 2, y: r.y + r.height / 2, was: scrollY },
      short: e.scrollHeight <= e.clientHeight,
    };
  });
  expect(at.short).toBe(true);
  await (
    await finger(day)
  )(at.x, at.y, 0, at.was > 200 ? 120 : -120);
  expect(Math.abs((await day.evaluate(() => scrollY)) - at.was)).toBeGreaterThan(60);
  await day.context().close();
});

test("a fact tapped while one above it is open stays under the finger, on a slow phone too (W-273 (9))", async ({
  browser,
}) => {
  const page = await mine(browser, { width: 320, height: 649 });
  await page.goto("/oggi/2026-12-15");
  await page.waitForLoadState("networkidle");
  const shut = page.locator(
    'main button:is(.k-part.toggle, .k-head)[aria-expanded="false"]',
  );
  for (let i = 0; i < 20 && (await shut.count()); i++) await shut.first().click();
  const above = page.locator(".k-sfacts > button.k-sfact").first();
  await above.tap();
  await expect(page.locator(".k-sfacts > .k-grownpart")).toHaveCount(1);
  const below = page.locator(".k-zones .k-sfacts > button.k-sfact").last();
  await below.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }));
  await page.waitForTimeout(400);
  // slowed, the part above is gone well after the 180 ms its way out is made of
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 6 });
  const top = async () => (await below.boundingBox())!.y;
  const was = await top();
  await below.tap();
  await expect(below).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator(".k-sfacts > .k-grownpart")).toHaveCount(1);
  await page.waitForTimeout(500);
  expect(Math.abs((await top()) - was)).toBeLessThan(2);
  await page.context().close();
});

test("a muscle tapped in a session's cube stays under the finger as it says itself (PAT-115)", async ({
  browser,
}) => {
  const page = await mine(browser, { width: 360, height: 705 });
  await page.goto(PAGES["/corpo/sessione/:id (fatta)"]!);
  await page.waitForLoadState("networkidle");
  await page.locator(".k-cubecuts .k-chip").last().tap();
  const muscle = page.locator(".k-cubemu").first();
  const was = (await muscle.boundingBox())!.y;
  await muscle.tap();
  await expect(page.locator(".k-cube .k-infotile.explain")).toBeVisible();
  await page.waitForTimeout(500);
  expect(Math.abs((await muscle.boundingBox())!.y - was)).toBeLessThan(2);
  await page.context().close();
});

/** The pieces a toast stands on, by their class. */
const covered = (page: Page) =>
  page.evaluate(() => {
    const t = document.querySelector(".k-toasts .k-toast")!.getBoundingClientRect();
    if (t.top < 0 || t.bottom > innerHeight) return ["off the screen"];
    return [...document.querySelectorAll("[data-own-swipe]")].flatMap((e) => {
      const p = e.getBoundingClientRect();
      return t.top < p.bottom && t.bottom > p.top ? [e.className] : [];
    });
  });

for (const size of PHONES)
  test(`a toast covers no bar to pull, and moves only as the page scrolls, at ${size.width} (W-266, PAT-74)`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    // it leaves after 5 s and this looks at it for longer on a slow computer: its way out is a
    // move of its own, so here it stays
    await page.addInitScript((ms) => {
      const real = window.setTimeout;
      window.setTimeout = ((run: TimerHandler, after?: number, ...more: unknown[]) =>
        after === ms ? 0 : real(run, after, ...more)) as typeof window.setTimeout;
    }, TOAST_MS);
    await page.goto("/kit?aperto=toast");
    const toast = page.locator(".k-toasts .k-toast");
    // the gallery's scripts wake as one block, long on a slow computer, and the toast after them
    await expect(toast).toBeVisible({ timeout: 20_000 });
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await page.waitForTimeout(400);
    const place = (await toast.boundingBox())!;
    // the gallery stacks more of them than a page has, with no room for a toast: one at a time
    const n = await page.evaluate(() => {
      const all = document.querySelectorAll("[data-own-swipe]");
      all.forEach((e, i) => e.setAttribute("data-nth", String(i)));
      return all.length;
    });
    expect(n).toBeGreaterThan(5);
    const only = (nth: string) =>
      page.evaluate((nth) => {
        const one = document.querySelector(nth)!;
        document.querySelectorAll("[data-nth]").forEach((e) => {
          e.toggleAttribute("data-own-swipe", e.contains(one) || one.contains(e));
        });
        // its middle brought to the toast's own place
        const r = one.getBoundingClientRect();
        const bar = document.querySelector(".k-toasts .k-toast")!.parentElement!;
        const place = innerHeight - parseFloat(getComputedStyle(bar).bottom);
        const y = place - bar.offsetHeight / 2;
        scrollBy({ top: r.y + r.height / 2 - y, behavior: "instant" });
      }, nth);
    const bad: string[] = [];
    for (let i = 0; i < n; i++) {
      await only(`[data-nth="${i}"]`);
      await page.waitForTimeout(60);
      bad.push(...(await covered(page)).map((c) => `${c} ${i}`));
    }
    expect(bad).toEqual([]);

    // pressed, it waits for the press to end
    await only(".k-daytotal");
    await page.waitForTimeout(60);
    const at = (await toast.boundingBox())!;
    await page.mouse.move(at.x + 30, at.y + at.height / 2);
    await page.mouse.down();
    await page.evaluate(() => scrollBy({ top: 20, behavior: "instant" }));
    await page.waitForTimeout(60);
    expect((await toast.boundingBox())!.y).toBe(at.y);
    await page.mouse.up();
    await expect.poll(async () => (await toast.boundingBox())!.y).toBeLessThan(at.y - 15);

    // a slow scroll over the day's bar: the toast moves only in a frame the page moved in
    await only(".k-daytotal");
    await page.evaluate(() => scrollBy({ top: -300, behavior: "instant" }));
    await page.waitForTimeout(100);
    const steps = await page.evaluate(async () => {
      const t = document.querySelector(".k-toasts .k-toast")!;
      const bar = document.querySelector(".k-daytotal")!;
      const read = async () => {
        await new Promise((r) => requestAnimationFrame(r));
        // the frame's own work done
        await new Promise((r) => setTimeout(r));
        return [scrollY, t.getBoundingClientRect().top, bar.getBoundingClientRect().top];
      };
      const steps = [await read()];
      for (let i = 0; i < 100; i++) {
        // on for three frames, still for one
        if (i % 4) scrollBy({ top: 8, behavior: "instant" });
        steps.push(await read());
      }
      return steps;
    });
    const moves = steps.slice(1).map((now, i) => ({ was: steps[i]!, now }));
    expect(moves.filter((m) => m.now[1] !== m.was[1]).length).toBeGreaterThan(1);
    expect(moves.filter((m) => m.now[1] !== m.was[1] && m.now[2] === m.was[2])).toEqual(
      [],
    );

    // no bar there: its own place again
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await expect.poll(async () => (await toast.boundingBox())!.y).toBe(place.y);
  });

test("no number of the day's scale touches another, nor leaves its tile (W-266, BD-46)", async ({
  page,
}) => {
  await page.goto("/kit");
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  for (const size of PHONES) {
    await page.setViewportSize(size);
    const near = await page.evaluate(() =>
      [...document.querySelectorAll(".k-daytotal-bar")].flatMap((bar) => {
        const at = [...bar.querySelectorAll(":scope > small")].map((s) =>
          s.getBoundingClientRect(),
        );
        const tile = bar.parentElement!.getBoundingClientRect();
        return at.flatMap((r, i) => {
          const next = at[i + 1]?.left ?? tile.right + 4;
          return next - r.right < 4 ? [[r.right, next]] : [];
        });
      }),
    );
    expect(near, String(size.width)).toEqual([]);
  }
});

for (const size of PHONES)
  test(`the day's bar said on Oggi keeps its arrows, and no toast is on it, at ${size.width} (W-266, BD-46)`, async ({
    browser,
  }) => {
    const page = await mine(browser, size);
    // a day gone, so that both arrows lead somewhere
    const day = "/oggi/2026-12-10";
    await page.goto(day);
    await page.waitForLoadState("networkidle");
    // what is said waits for its answer, then it is lost: nothing is written on the shared account
    let drop = () => {};
    const dropped = new Promise<void>((r) => (drop = r));
    await page.route("**/*", async (r) => {
      if (r.request().method() !== "POST") return r.fallback();
      await dropped;
      await r.abort();
    });
    const tick = page.locator(".k-daytotal > .tick");
    await tick.focus();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(100);
    for (const arrow of ["ArrowRight", "ArrowLeft"]) {
      await page.keyboard.press(arrow);
      await page.waitForTimeout(400);
      expect(new URL(page.url()).pathname, arrow).toBe(day);
      await expect(tick).toBeFocused();
    }
    await page.evaluate(() => scrollTo({ top: 1e6, behavior: "instant" }));
    drop();
    await expect(page.locator(".k-toasts .k-toast")).toBeVisible();
    // its way in played
    await page.waitForTimeout(500);
    expect(await covered(page)).toEqual([]);
    await page.context().close();
  });
