// One language of gestures (W-258; PAT-13, W-251), with a mouse, on the `/kit` gallery: the trial
// G21 of fleet's table, and what was found against it.
import { expect, test, type Locator, type Page } from "@playwright/test";

// a mouse and its keys: the phone's emulation sends a finger's events
test.use({ isMobile: false, hasTouch: false });
test.beforeEach(async ({ page }) => {
  await page.goto("/kit");
  await page.waitForLoadState("networkidle");
});

/** The mouse pressed on the piece's middle for longer than the 400 ms, then let go. */
async function hold(page: Page, piece: Locator) {
  await piece.scrollIntoViewIfNeeded();
  const r = (await piece.boundingBox())!;
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(550);
  await page.mouse.up();
}

test("a right click is the hold, on a chip and a set of the gym too (PAT-13, W-251, G21)", async ({
  page,
}) => {
  const live = page.locator("#dal-vivo");
  const bars = live.locator(".k-liveserie").first().locator("button.bar");
  await expect(bars.nth(2)).toHaveAttribute("aria-pressed", "true");
  await bars.nth(0).click({ button: "right" });
  await expect(bars.nth(0)).toHaveAttribute("aria-pressed", "true");
  // held, the one that is on stays on: a hold changes, it never puts away
  await hold(page, bars.nth(0));
  await expect(bars.nth(0)).toHaveAttribute("aria-pressed", "true");
  await live
    .getByRole("button", { name: "Lat pulldown" })
    .first()
    .click({ button: "right" });
  await expect(live.locator(".k-livechips.held").first()).toContainText("Lat pulldown");
});

test("a mouse that leaves a small piece by a few px still holds it (PAT-13, W-251)", async ({
  page,
}) => {
  const name = page.locator("#confezioni .k-variant.k-hold").first();
  const field = page.locator("#confezioni input.k-misin:focus");
  await name.scrollIntoViewIfNeeded();
  const r = (await name.boundingBox())!;
  // the page's clock is the test's, so a slow machine's move never comes after the hold
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 60_000);
  const drift = async (x: number) => {
    await page.mouse.move(r.x + 2, r.y + r.height / 2);
    await page.mouse.down();
    await page.mouse.move(r.x + 2 + x, r.y + r.height / 2);
    await page.clock.runFor(600);
    await page.mouse.up();
  };
  // pressed 2 px inside its edge: 12 px away it is a drag, 5 px out of it still a hold (8 px)
  await drift(-12);
  await expect(field).toHaveCount(0);
  await drift(-5);
  await expect(field).toHaveCount(1);
});

test("a prep held where there is nothing to change is not put on or off (PAT-13, W-251)", async ({
  page,
}) => {
  const prep = page.locator("#stato .k-statorow").first().locator("button").nth(1);
  await expect(prep).toHaveAttribute("aria-pressed", "true");
  await hold(page, prep);
  await expect(prep).toHaveAttribute("aria-pressed", "true");
  // its tap is still its own; the first one opens its words, the second clears it
  await prep.click();
  await prep.click();
  await expect(prep).toHaveAttribute("aria-pressed", "false");
});

test("while a value is typed no line beside it rolls (PAT-13 «nothing moves», W-251)", async ({
  page,
}) => {
  const line = page.locator("[data-roll]").first();
  await expect(line).toBeAttached();
  await hold(page, page.locator("#ingredienti button.k-iamount").first());
  await expect(page.locator("input.k-misin:focus")).toHaveCount(1);
  // every line of the page, looked at for longer than its rest and its slide
  const places = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("[data-roll]")].map((e) => e.scrollLeft).join(),
    );
  await page.waitForTimeout(600);
  const at = await places();
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(500);
    expect(await places()).toBe(at);
  }
  await page.keyboard.press("Escape");
  await expect.poll(places, { timeout: 8000 }).not.toBe(at);
});
