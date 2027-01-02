/**
 * Oggi opened again on the device (W-237, ADR-0070): drawn from the rows kept beside its store
 * (`answers.ts`) before the database is open, never without what was written, a tap made before
 * then done after. A file of its own: each glass drunk here would be one less in the dock for
 * `offline.spec.ts`. Made-up data (`made-up.ts`); run by `playwright.offline.config.ts`.
 */
import { expect, test, type Page } from "@playwright/test";
import {
  begin,
  context,
  finish,
  open,
  says,
  serverDown,
  signIn,
  turnOn,
  URL0,
} from "./offline";

const TODAY = "/oggi";
let page: Page;

test.beforeAll(async () => {
  page = await begin();
});
test.afterAll(finish);

/**
 * Before the page's own scripts: the worker's words in their order (`__said`), and a tap on the
 * dock's glass as soon as it is there, when asked (`__tapped`: how many words had come).
 */
const listening = (at: Page, tap: boolean) =>
  at.addInitScript((tap) => {
    const own = window as unknown as { __said: string[]; __tapped?: string[] };
    const said = (own.__said = [] as string[]);
    const Real = window.Worker;
    window.Worker = class extends Real {
      constructor(url: string | URL, o?: WorkerOptions) {
        super(url, o);
        // «begun»: only that its script runs
        this.addEventListener("message", (e) => {
          const word = Object.keys(e.data)[0]!;
          if (word !== "begun") said.push(word);
        });
      }
    };
    if (!tap) return;
    const look = () => {
      const glass = document.querySelector<HTMLElement>(
        '[aria-label="Aggiungi 250 ml di acqua"]',
      );
      if (!glass) return void requestAnimationFrame(look);
      own.__tapped = [...said];
      glass.click();
    };
    requestAnimationFrame(look);
  }, tap);
const saidOn = (at: Page) =>
  at.evaluate(() => {
    const own = window as unknown as { __said: string[]; __tapped?: string[] };
    return { said: own.__said, tapped: own.__tapped };
  });
/** What the water's box says was drunk, of how much; nothing while its part of the day is shut. */
const drunk = (at: Page) =>
  at
    .locator('main [role=img][aria-label^="acqua "]')
    .evaluateAll((all) => all.map((e) => e.getAttribute("aria-label")));

test("opened again: drawn before its database is open, with what was written; a tap then is done", async () => {
  await signIn(page);
  await turnOn(page);
  await page.goto(URL0 + TODAY);
  await expect(page.locator(".k-week")).toBeVisible();
  // its rows kept (`answers.ts`), and the server gone
  await page.waitForTimeout(3000);
  const was = await says(page);
  await context.close();
  await serverDown();
  page = await open(true);
  await listening(page, false);
  await page.goto(URL0 + TODAY);
  await expect(page.locator(".k-week")).toBeVisible();
  expect(await says(page)).toEqual(was);
  await expect.poll(async () => (await saidOn(page)).said).toContain("opened");
  expect((await saidOn(page)).said[0]).toBe("dayAnswer");

  // a tap before the database is open, and the browser closed as soon as it is written
  const before = await drunk(page);
  await context.close();
  page = await open(true);
  await listening(page, true);
  await page.goto(URL0 + TODAY);
  await expect.poll(() => drunk(page)).not.toEqual(before);
  const after = await drunk(page);
  // on the day drawn ahead (`offline-early.spec.ts`), or on the live one: the database shut
  const { tapped } = await saidOn(page);
  expect([[], ["dayAnswer"]]).toContainEqual(tapped);
  await context.close();
  page = await open(true);
  await page.goto(URL0 + TODAY);
  await expect(page.locator(".k-week")).toBeVisible();
  expect(await drunk(page)).toEqual(after);
});
