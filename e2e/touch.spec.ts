// A finger, by the browser's own touch: what it scrolls (W-280, §241 (b)); and the day's bar with
// a toast, the arrows and its numbers (W-266).
import { readFileSync } from "node:fs";
import { devices, expect, test, type Page } from "@playwright/test";
import { MADE_UP, NOW } from "./places";

// each test sets its own widths: once is enough
test.skip(({ viewport }) => viewport?.width !== 390, "run at one width");

/** The user's phone, and the narrowest. */
const PHONES = [
  { width: 360, height: 705 },
  { width: 320, height: 649 },
];

/** The browser's own finger, from a point, by `dx`, `dy`, lifted at rest. */
async function finger(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type: "touchStart" | "touchMove" | "touchEnd", at?: [number, number]) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: at ? [{ x: at[0], y: at[1] }] : [],
    });
  return async (x: number, y: number, dx: number, dy: number) => {
    await send("touchStart", [x, y]);
    for (let i = 1; i <= 10; i++) {
      await send("touchMove", [x + (dx * i) / 10, y + (dy * i) / 10]);
      await page.waitForTimeout(16);
    }
    await page.waitForTimeout(100);
    await send("touchEnd");
    await page.waitForTimeout(200);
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

test("a scroll begun on a sideways row moves the page, one along it the row alone (W-280, §241 (b))", async ({
  page,
}) => {
  await page.setViewportSize(PHONES[0]!);
  await page.goto("/kit");
  await page.waitForLoadState("networkidle");
  const drag = await finger(page);
  const [bad, unseen]: [string[], string[]] = [[], []];
  for (const kind of kinds()) {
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
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    });
    const where = () => row.evaluate((e) => [scrollY, e.scrollLeft, e.scrollTop]);
    const from = await where();
    await drag(at.x, at.y, 0, -120);
    const down = await where();
    if (down[0]! - from[0]! < 60 || down[1] !== from[1] || down[2] !== 0)
      bad.push(`${kind}: up and down ${from} → ${down}`);
    if (!wide) continue;
    await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), from[0]!);
    await drag(at.x, at.y, -80, 0);
    const along = await where();
    if (along[0] !== from[0] || along[1]! <= from[1]!)
      bad.push(`${kind}: sideways ${from} → ${along}`);
  }
  expect(bad).toEqual([]);
  // the kinds the gallery draws nowhere: tried by nothing here
  expect(unseen).toEqual([]);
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
    await page.goto("/kit?aperto=toast");
    const toast = page.locator(".k-toasts .k-toast");
    await expect(toast).toBeVisible();
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await page.waitForTimeout(400);
    const place = (await toast.boundingBox())!;
    const pieces = page.locator("[data-own-swipe]");
    const n = await pieces.count();
    expect(n).toBeGreaterThan(5);
    const bad: string[] = [];
    for (let i = 0; i < n; i++) {
      // its middle brought to the toast's own place
      await pieces.nth(i).evaluate(
        (e, y) => {
          const r = e.getBoundingClientRect();
          scrollBy({ top: r.y + r.height / 2 - y, behavior: "instant" });
        },
        place.y + place.height / 2,
      );
      await page.waitForTimeout(60);
      bad.push(...(await covered(page)).map((c) => `${c} ${i}`));
    }
    expect(bad).toEqual([]);

    // a slow scroll over the day's bars: each move of the toast is in a frame the page moved in
    await page
      .locator(".k-daytotal")
      .first()
      .evaluate((e) => e.scrollIntoView({ block: "end", behavior: "instant" }));
    await page.waitForTimeout(100);
    const alone = await page.evaluate(async () => {
      const t = document.querySelector(".k-toasts .k-toast")!;
      const frame = () => new Promise((r) => requestAnimationFrame(r));
      const read = () => [scrollY, t.getBoundingClientRect().top] as const;
      let [bad, moved] = [0, 0];
      let was = read();
      for (let i = 0; i < 160; i++) {
        // on for three frames, still for one
        if (i % 4) scrollBy({ top: 8, behavior: "instant" });
        await frame();
        await new Promise((r) => setTimeout(r));
        const now = read();
        if (now[1] !== was[1]) moved++;
        if (now[1] !== was[1] && now[0] === was[0]) bad++;
        was = now;
      }
      return { bad, moved: moved > 0 };
    });
    expect(alone).toEqual({ bad: 0, moved: true });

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
    const context = await browser.newContext({
      ...devices["iPhone 13"],
      viewport: size,
      colorScheme: "dark",
      baseURL: MADE_UP.url,
      storageState: MADE_UP.state,
    });
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date(NOW));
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
    await context.close();
  });
