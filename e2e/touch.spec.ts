// A finger on the `/kit` gallery, with the browser's own touch: what it scrolls (W-280, §241 (b)),
// and what a toast must not cover (W-266).
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

/** The browser's own finger, from a point, by `dx`, `dy`, lifted at rest. */
async function finger(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type: string, at?: [number, number]) =>
    cdp.send("Input.dispatchTouchEvent", {
      type: type as "touchStart",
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
  await page.goto("/kit");
  await page.waitForLoadState("networkidle");
  const drag = await finger(page);
  const [bad, seen]: [string[], string[]] = [[], []];
  for (const kind of kinds()) {
    const found = await page.evaluate((kind) => {
      document.querySelector("[data-row]")?.removeAttribute("data-row");
      const row = [...document.querySelectorAll(kind)].find(
        (e) =>
          e.scrollWidth > e.clientWidth + 8 && getComputedStyle(e).overflowX === "auto",
      );
      row?.setAttribute("data-row", "");
      return !!row;
    }, kind);
    if (!found) continue;
    seen.push(kind);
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
    await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), from[0]!);
    await drag(at.x, at.y, -80, 0);
    const along = await where();
    if (along[0] !== from[0] || along[1]! <= from[1]!)
      bad.push(`${kind}: sideways ${from} → ${along}`);
  }
  expect(bad).toEqual([]);
  expect(seen.length, seen.join(" · ")).toBeGreaterThan(5);
});

test("a toast covers no bar to pull, wherever the page stands (W-266, PAT-74)", async ({
  page,
}) => {
  await page.goto("/kit?aperto=toast");
  const toast = page.locator(".k-toasts .k-toast");
  await expect(toast).toBeVisible();
  const pieces = page.locator("[data-own-swipe]");
  const n = await pieces.count();
  expect(n).toBeGreaterThan(5);
  const place = (await toast.boundingBox())!;
  const covered: string[] = [];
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
    const [t, p] = [(await toast.boundingBox())!, (await pieces.nth(i).boundingBox())!];
    if (t.y < p.y + p.height && t.y + t.height > p.y)
      covered.push(`${await pieces.nth(i).getAttribute("class")} ${i}`);
  }
  expect(covered).toEqual([]);
  // no bar there: its own place again
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await expect.poll(async () => (await toast.boundingBox())!.y).toBe(place.y);
});

test("no number of the day's scale touches another, up to 20.000 and over (W-266, BD-46)", async ({
  page,
}) => {
  await page.goto("/kit");
  await page.evaluate(() => document.fonts.ready);
  const near = await page.evaluate(() =>
    [...document.querySelectorAll(".k-daytotal-bar")].flatMap((bar) => {
      const at = [...bar.querySelectorAll(":scope > small")]
        .map((s) => s.getBoundingClientRect())
        .filter((r) => r.width > 0);
      return at.slice(1).flatMap((r, i) => (r.left - at[i]!.right < 4 ? [r.left] : []));
    }),
  );
  expect(near).toEqual([]);
});
