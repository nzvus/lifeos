// The days of one thing (W-219, PAT-13) under a real finger, on the `/kit` gallery: what a test
// without a page cannot see — where the row stands, what a scroll does, one ground, nothing cut.
import { expect, test, type Locator, type Page } from "@playwright/test";

test.use({ reducedMotion: "reduce" });
test.beforeEach(async ({ page }) => {
  await page.goto("/kit");
  // alive once its script has slid it to today
  const row = page.locator('[data-state="days-often"] .k-timerow');
  await expect.poll(() => row.evaluate((r) => r.scrollLeft)).toBeGreaterThan(100);
});

const state = (page: Page, key: string) => page.locator(`[data-state="days-${key}"]`);
const middle = async (piece: Locator) => {
  await piece.scrollIntoViewIfNeeded();
  const r = (await piece.boundingBox())!;
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
};
/** A finger down on a piece, moved by `dx` in small steps, up after `ms`. */
async function finger(page: Page, piece: Locator, { dx = 0, ms = 60 } = {}) {
  const at = await middle(piece);
  const cdp = await page.context().newCDPSession(page);
  const send = (type: string, x?: number) =>
    cdp.send("Input.dispatchTouchEvent", {
      type: type as "touchStart",
      touchPoints: x === undefined ? [] : [{ x, y: at.y }],
    });
  await send("touchStart", at.x);
  for (let i = 1; dx && i <= 8; i++) await send("touchMove", at.x + (dx * i) / 8);
  await page.waitForTimeout(ms);
  await send("touchEnd");
  await page.waitForTimeout(80);
}
const ground = (box: Locator) => box.locator(".k-timeground");

test("it opens on today, clear of the screen's edge, and no day is cut in its tile", async ({
  page,
}) => {
  const seen = await state(page, "often").evaluate((box) => {
    const row = box.querySelector(".k-timerow")!;
    const r = row.getBoundingClientRect();
    const now = row.querySelector(".today")!.getBoundingClientRect();
    return {
      left: r.left,
      today: now.left >= r.left && now.right <= r.right,
      size: [now.width, now.height],
    };
  });
  expect(seen).toEqual({ left: expect.any(Number), today: true, size: [42, 46] });
  expect(seen.left).toBeGreaterThanOrEqual(22);
  const cut = await page.locator("#giorni").evaluate((s) =>
    [
      ...s.querySelectorAll(
        ".k-timeday:not(.opened), .k-month .c, .k-monthtile, .k-months > *, .k-timeground",
      ),
    ]
      // a month's tile keeps its finger's room over and under it: its width alone
      .filter(
        (e) =>
          e.scrollWidth > e.clientWidth ||
          (!e.closest(".k-months") && e.scrollHeight > e.clientHeight),
      )
      .map((e) => e.getAttribute("aria-label")),
  );
  expect(cut).toEqual([]);
});

test("«+N» at the start brings days and moves nothing in view", async ({ page }) => {
  const box = state(page, "often");
  const row = box.locator(".k-timerow");
  await row.evaluate((r) => (r.scrollLeft = 0));
  const first = box.locator('[data-day="2026-11-18"]');
  const was = (await first.boundingBox())!.x;
  await finger(page, box.locator(".k-listnext").first());
  await expect(box.locator('[data-day="2026-10-19"]')).toHaveCount(1);
  expect((await first.boundingBox())!.x).toBeCloseTo(was, 0);
  await expect(ground(box)).toHaveCount(0);
});

test("a tap and a slow tap open the day once, on one ground with its cell; a slide opens none", async ({
  page,
}) => {
  const box = state(page, "often");
  const row = box.locator(".k-timerow");
  const today = box.locator(".today");
  const at = () => row.evaluate((r) => r.scrollLeft);
  const before = await at();
  await finger(page, today, { dx: 90 });
  await expect(ground(box)).toHaveCount(0);
  expect(await at()).toBeLessThan(before - 40);
  for (const ms of [60, 520, 900]) {
    await finger(page, today, { ms });
    await expect(ground(box), `held ${ms} ms`).toHaveCount(1);
    const [cell, part] = [await today.boundingBox(), await ground(box).boundingBox()];
    // its ground runs down the 8 px to its part (`::after`)
    expect(cell!.y + cell!.height + 8).toBeCloseTo(part!.y, 0);
    const colour = (e: Element) => getComputedStyle(e).backgroundColor;
    expect(await today.evaluate(colour)).toBe(await ground(box).evaluate(colour));
    // a tap outside leaves it; its own cell shuts it
    await finger(page, page.locator("#giorni > h2"));
    await expect(ground(box)).toHaveCount(1);
    await finger(page, today, { ms });
    await expect(ground(box)).toHaveCount(0);
  }
});

test("the month's tile stands beside the days, says theirs, and the row comes back where it was", async ({
  page,
}) => {
  const box = state(page, "often");
  const row = box.locator(".k-timerow");
  const tile = box.locator(".k-monthtile");
  await expect(tile).toHaveText("dic");
  const stands = await box.evaluate((b) => {
    const [t, r] = [".k-monthtile", ".k-timerow"].map((s) =>
      b.querySelector(s)!.getBoundingClientRect(),
    );
    return {
      size: [t!.width, t!.height],
      level: t!.y - r!.y,
      before: t!.right <= r!.left,
    };
  });
  expect(stands).toEqual({ size: [44, 46], level: 0, before: true });
  // across two months: the month is the first whole day's, the 1st says its own
  await row.evaluate((r) => {
    const first = r.querySelector<HTMLElement>('[data-day$="-12-01"]')!;
    r.scrollLeft = first.offsetLeft - 100;
  });
  await expect(tile).toHaveText("nov");
  await expect(box.locator('[data-day$="-12-01"] small')).toHaveText("dic");
  const was = await row.evaluate((r) => r.scrollLeft);
  await tile.focus();
  await page.keyboard.press("Enter");
  const on = box.locator(".k-months > .on");
  await expect(on).toHaveText("novembre");
  await expect(on).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(tile).toBeFocused();
  expect(await row.evaluate((r) => r.scrollLeft)).toBeCloseTo(was, 0);
});

test("a tap on a month goes there, the lit one in the line's middle; a swipe on them too", async ({
  page,
}) => {
  const box = state(page, "often");
  const months = box.locator(".k-months");
  const on = months.locator(".on");
  const off = () =>
    on.evaluate((e) => {
      const [x, l] = [e, e.parentElement!].map((n) => n.getBoundingClientRect());
      return Math.abs(x!.left + x!.width / 2 - l!.left - l!.width / 2);
    });
  // the tap shuts what stands open above and draws its own key away: the box stays (W-273 (9))
  const top = () => box.evaluate((b) => b.getBoundingClientRect().top);
  const tile = box.locator(".k-monthtile");
  await tile.scrollIntoViewIfNeeded();
  const stood = await top();
  await finger(page, tile);
  await expect(months).toBeVisible();
  await page.waitForTimeout(400);
  expect(Math.abs((await top()) - stood)).toBeLessThan(6);
  await finger(page, months.getByText("feb"));
  await expect(on).toHaveText("febbraio 2027");
  expect(await off()).toBeLessThan(12);
  await finger(page, months.getByText("dic"));
  await expect(on).toHaveText("dicembre");
  if (await months.evaluate((l) => l.scrollWidth <= l.clientWidth)) {
    await finger(page, on, { dx: 90 });
    await expect(on).toHaveText("novembre");
    // the browser gives no click to a tap so close to a slide begun there
    await page.waitForTimeout(500);
  }
  await finger(page, on);
  await expect(box.locator(".k-timerow")).toBeVisible();
});

test("the day stays open across the title and the months; Esc shuts it, then the month", async ({
  page,
}) => {
  const box = state(page, "often");
  const stood = await middle(box.locator(".today"));
  await finger(page, box.locator(".today"));
  // the tap shuts what stands open above: the day touched stays where it was (W-273 (9))
  const stands = (await box.locator(".today").boundingBox())!;
  expect(Math.abs(stands.y + stands.height / 2 - stood.y)).toBeLessThan(2);
  await finger(page, box.locator(".k-monthtile"));
  await expect(box.locator(".k-month")).toBeVisible();
  await expect(ground(box)).toHaveCount(1);
  await finger(page, box.locator(".today"), { dx: -110 });
  await expect(box.locator(".k-months > .on")).toHaveText("gennaio 2027");
  await expect(box.locator(".k-months").getByText("16 dic")).toHaveCount(1);
  await expect(ground(box)).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(ground(box)).toHaveCount(0);
  await expect(box.locator(".k-month")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(box.locator(".k-timerow")).toBeVisible();
});

test("the arrows go from day to day, past the month's end too", async ({ page }) => {
  const box = state(page, "month");
  await box.locator(".today").focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowRight");
  await expect(box.locator('[data-day="2026-12-31"]')).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(box.locator('[data-day="2027-01-01"]')).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(ground(box)).toHaveCount(1);
});
