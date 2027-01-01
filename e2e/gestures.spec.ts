// One language of gestures (W-258; PAT-13, W-251), with a mouse and with the keys, on the `/kit`
// gallery: the trials G21, G23, G24 and G25 of fleet's table, and three faults found against it.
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
  await expect(live.locator(".k-livechip.k-grown").first()).toContainText("Lat pulldown");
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
  // the part it is typed in comes late, on a clock that runs
  await page.clock.resume();
  await expect(field).toHaveCount(1);
});

test("a prep held where there is nothing to change is not put on or off (PAT-13, W-251)", async ({
  page,
}) => {
  const prep = page.locator("#stato .k-statorow").first().locator("button").nth(1);
  await expect(prep).toHaveAttribute("aria-pressed", "true");
  await hold(page, prep);
  await expect(prep).toHaveAttribute("aria-pressed", "true");
  // its tap is still its own: it grows, the next one shuts it and leaves it on (W-273 (3))
  const off = page.locator("#stato .k-grownpart").getByRole("button", { name: "Togli" });
  await prep.click();
  await expect(off).toBeVisible();
  await prep.click();
  await expect(off).toHaveCount(0);
  await expect(prep).toHaveAttribute("aria-pressed", "true");
  // what clears it is inside it
  await prep.click();
  await off.click();
  await expect(prep).toHaveAttribute("aria-pressed", "false");
});

test("the tap that sets a cooking moves nothing, the next one opens its words (PAT-13, Q-659)", async ({
  page,
}) => {
  const row = page.locator("#stato .k-statorow").first();
  const below = page.locator("#stato .k-box").first();
  const words = page.locator("#stato").getByText("Al forno: cosa fa.");
  const top = async () => (await below.boundingBox())!.y;
  const cooking = row.getByRole("button", { name: "Al forno" });
  await cooking.scrollIntoViewIfNeeded();
  const at = await top();
  await cooking.click();
  await expect(cooking).toHaveAttribute("aria-pressed", "true");
  // it takes its name, and what is below stays where it was
  await expect(cooking.getByText("Al forno")).toBeVisible();
  await expect(words).toHaveCount(0);
  expect(await top()).toBe(at);
  await cooking.click();
  await expect(words).toBeVisible();
  expect(await top()).toBeGreaterThan(at);
  // its words open, another one's take their place: what is below stays again
  const open = await top();
  await row.getByRole("button", { name: "Scaldato" }).click();
  await expect(words).toHaveCount(0);
  await expect(page.locator("#stato").getByText("Scaldato: cosa fa.")).toBeVisible();
  expect(await top()).toBe(open);
  await row.getByRole("button", { name: "Scaldato" }).click();
  await expect(page.locator("#stato").getByText("Scaldato: cosa fa.")).toHaveCount(0);
  await expect(row.getByRole("button", { name: "Scaldato" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("while a value is typed no line beside it rolls (PAT-13 «nothing moves», W-251)", async ({
  page,
}) => {
  const line = page.locator("[data-roll]").first();
  // only the start: past 5 s on a slow runner (1 Jan, twice)
  await expect(line).toBeAttached({ timeout: 20_000 });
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

test("a pack or a brand grows into one line, by a tap or a hold: one at a time (PAT-13, W-273)", async ({
  page,
}) => {
  const rows = page.locator("#confezioni .k-kinrows");
  const [brands, packs] = [rows.nth(0), rows.nth(1)];
  const part = (row: Locator) => row.locator(".k-grownpart");
  const pack = (n: string) => packs.locator(".k-variant", { hasText: n });
  await pack("800 g").scrollIntoViewIfNeeded();
  const at = async () => (await pack("1.250 g").boundingBox())!.x;
  const was = await at();
  await pack("800 g").click();
  await expect(part(packs)).toContainText("1,36 €");
  // what is beside it stays where it was
  expect(await at()).toBe(was);
  await hold(page, pack("1.250 g"));
  await expect(part(packs)).toHaveCount(1);
  await expect(part(packs)).toContainText("— €");
  await expect(pack("1.250 g")).toHaveAttribute("aria-pressed", "true");
  // held, a brand's name is typed, in the part and never over the tile
  await hold(page, brands.locator(".k-variant", { hasText: "Lidl" }));
  await expect(part(packs)).toHaveCount(0);
  await expect(part(brands).locator("input.k-misin:focus")).toHaveValue("Lidl");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(part(brands)).toHaveCount(0);
});

test("how a food is bought: two quick taps are both kept (PAT-113, W-273)", async ({
  page,
}) => {
  await page.locator("#stato .k-box").nth(1).locator(".k-stato").first().click();
  const keys = page.locator('#stato [aria-label="Come lo compri"] button');
  await expect(keys).toHaveCount(3);
  await keys.nth(0).click();
  await keys.nth(2).click();
  for (const i of [0, 1, 2])
    await expect(keys.nth(i)).toHaveAttribute("aria-pressed", "true");
  // shut, its name goes: it took the room of the row's last tile, that no finger could reach
  const row = page.locator("#stato .k-box").nth(1).locator(".k-statorow");
  await row.locator(".k-stato").first().click();
  await expect(keys).toHaveCount(0);
  await expect(row.locator(".k-stato.open")).toHaveCount(0);
});

test("F2 changes what has the focus, and is the field's own once typing (W-258, G24)", async ({
  page,
}) => {
  const name = page.locator("#confezioni .k-variant.k-hold").first();
  await name.focus();
  await page.keyboard.press("F2");
  const field = page.locator("#confezioni input.k-misin:focus");
  await expect(field).toHaveCount(1);
  await field.fill("Barilla");
  await page.keyboard.press("F2");
  await expect(field).toHaveValue("Barilla");
  await page.keyboard.press("Escape");
  await expect(page.locator("#confezioni input.k-misin:focus")).toHaveCount(0);
});

test("Del takes a line off, Ctrl+Z puts it back, its toast gone or not (W-258, G25)", async ({
  page,
}) => {
  const table = page.locator("#ingredienti");
  const oats = table.getByRole("button", { name: "Quanto Fiocchi d'avena" });
  await oats.focus();
  await page.keyboard.press("Delete");
  await expect(oats).toHaveCount(0);
  await page.keyboard.press("Control+z");
  await expect(oats).toHaveCount(1);
  await expect(page.locator(".k-toast", { hasText: "Tolto" })).toHaveCount(0);
  // once only: nothing left to undo
  await page.keyboard.press("Control+z");
  await expect(oats).toHaveCount(1);
  // two lines, and the toast's five seconds passed: the newest first
  await oats.focus();
  await page.keyboard.press("Delete");
  const held = table.getByRole("button", { name: "Quanto Gelato proteico" });
  await held.focus();
  await page.keyboard.press("Delete");
  await expect(held).toHaveCount(0);
  await page.waitForTimeout(5600);
  await page.keyboard.press("Control+z");
  await expect(held).toHaveCount(1);
  await expect(oats).toHaveCount(0);
  await page.keyboard.press("Control+z");
  await expect(oats).toHaveCount(1);
});

test("in a field Del and Ctrl+Z are the field's (W-258)", async ({ page }) => {
  const oats = page
    .locator("#ingredienti")
    .getByRole("button", { name: "Quanto Fiocchi d'avena" });
  await oats.focus();
  await page.keyboard.press("Delete");
  await expect(oats).toHaveCount(0);
  const held = page
    .locator("#ingredienti")
    .getByRole("button", { name: "Quanto Gelato proteico" });
  await held.focus();
  await page.keyboard.press("F2");
  await page.keyboard.press("Home");
  await page.keyboard.press("Delete");
  await page.keyboard.press("Control+z");
  await expect(page.locator("#ingredienti input.k-misin:focus")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(oats).toHaveCount(0);
  await expect(held).toHaveCount(1);
});

test("Alt ↑ ↓ moves the line that has the focus, and the focus goes with it (W-258, G23)", async ({
  page,
}) => {
  const list = page.locator("#compositore-ordine");
  // its three lines; what can be added follows them
  const order = async () => (await list.locator(".k-title").allInnerTexts()).slice(0, 3);
  await list.getByRole("button", { name: "Togli Squat" }).focus();
  await page.keyboard.press("Alt+ArrowDown");
  await expect.poll(order).toEqual(["Panca piana", "Rematore con bilanciere", "Squat"]);
  await page.keyboard.press("Alt+ArrowUp");
  await page.keyboard.press("Alt+ArrowUp");
  await expect.poll(order).toEqual(["Squat", "Panca piana", "Rematore con bilanciere"]);
  // on the first there is no «Su», and nothing happens
  await page.keyboard.press("Alt+ArrowUp");
  await expect.poll(order).toEqual(["Squat", "Panca piana", "Rematore con bilanciere"]);
  await page.keyboard.press("Delete");
  await expect(list.getByRole("button", { name: "Togli Squat" })).toHaveCount(0);
});
