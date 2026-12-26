// W-261, PAT-71: nothing on Oggi changes height when Barlow arrives: its stand-in (tokens.css) is as
// wide and as high. On the made-up account, the fonts held back, then let in. Up to 2 px pass: a time
// written upwards is as high as its words are wide (1,8 px, and nothing under it moves).
import { devices, expect, test } from "@playwright/test";
import { MADE_UP, NOW } from "./places";

test("no box of Oggi changes height when the font arrives", async ({ browser }, info) => {
  const context = await browser.newContext({
    ...devices["iPhone 13"],
    viewport: info.project.use.viewport!,
    colorScheme: "dark",
    reducedMotion: "reduce",
    baseURL: MADE_UP.url,
    storageState: MADE_UP.state,
  });
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date(NOW));
  let letIn = () => {};
  const held = new Promise<void>((go) => (letIn = go));
  await page.route(/\.woff2/, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/oggi", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1500); // the scripts have run, the drawings have come in
  const boxes = () =>
    page.$$eval("main, main *", (all) =>
      all.flatMap((el) =>
        el instanceof HTMLElement
          ? [{ box: `${el.tagName}.${el.className}`, high: el.offsetHeight }]
          : [],
      ),
    );
  expect(await page.evaluate(() => document.fonts.check('16px "Barlow"'))).toBe(false);
  const before = await boxes();
  letIn();
  await page.waitForFunction(() => document.fonts.check('16px "Barlow"'));
  await page.evaluate(() => document.fonts.ready.then(() => {}));
  await page.waitForTimeout(300);
  const after = await boxes();
  expect(after.length).toBe(before.length);
  expect(
    after.flatMap(({ box, high }, i) =>
      Math.abs(high - before[i]!.high) > 2 ? [`${box} ${before[i]!.high} > ${high}`] : [],
    ),
  ).toEqual([]);
  await context.close();
});
