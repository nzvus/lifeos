// The app's moves against a page load, in a browser (DT-62, change 2026-12-13-send-changed 6d).
import { expect, test, type Page } from "@playwright/test";

/** A plain tap on a link of the page, wherever it stands: the layout's own handler takes it. */
const move = async (page: Page, href: string) => {
  await page.evaluate((to) => {
    const a = document.createElement("a");
    a.href = to;
    document.querySelector(".k-shell")!.append(a);
    a.click();
    a.remove();
  }, href);
  await page.waitForURL("**" + href);
};
const HOW = "/oggi/andamento/come-valutiamo";

test("a move to a criterion lands on it and rings it, as its address does (DT-62)", async ({
  page,
}) => {
  await page.goto("/oggi");
  await page.waitForLoadState("networkidle");
  await move(page, HOW + "?modello=food#c-variety");
  const it = page.locator("#c-variety");
  await expect(it).toBeInViewport();
  await expect(it).toHaveCSS("box-shadow", /2px/);
});

test("a page with no held list, reloaded, then Oggi by a move: drawn (DT-62)", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/oggi");
  await expect.poll(() => page.evaluate(() => document.cookie)).toMatch(/held=\w/);
  await move(page, HOW);
  await expect(page.locator(".k-crit").first()).toBeVisible();
  await page.reload();
  await page.waitForLoadState("networkidle");
  expect(await page.evaluate(() => document.cookie)).not.toMatch(/held=\w/);
  await move(page, "/oggi");
  await expect(page.locator("main.k-page")).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(errors).toEqual([]);
});

/** The page itself: while it streams in, the one that says «Carico la pagina» is there with it. */
const drawn = (page: Page) => page.locator("main.k-page:not([aria-busy])");

// Every page that reads held lists; the gym's needs a sessione, which this account has not.
for (const to of ["/oggi", "/cibo/elenco", "/corpo/elenco"])
  test(
    "a held list lost while the cookie names it: loaded once, drawn whole: " + to,
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(to);
      await page.waitForLoadState("networkidle");
      const cookie = () => page.evaluate(() => document.cookie);
      await expect.poll(cookie).toMatch(/held=\w/);
      const held = (await cookie()).match(/held=[\w.]+/)![0];
      // what is on screen, its clock aside
      const text = async () => (await drawn(page).innerText()).replace(/\d+:\d+/g, "#");
      const whole = await text();
      // a page load that brings no list: this page's memory is empty, the cookie says it is not
      await page.goto(HOW);
      await page.waitForLoadState("networkidle");
      await page.evaluate((c) => (document.cookie = c + "; path=/; SameSite=Lax"), held);
      let loads = 0;
      page.on("request", (r) => {
        if (r.isNavigationRequest() && r.frame() === page.mainFrame()) loads += 1;
      });
      await move(page, to);
      await expect.poll(() => loads).toBe(1);
      await page.waitForLoadState("networkidle");
      await expect(drawn(page)).toHaveText(/\S/);
      // while it streams in it is there and hidden: its words then have no lines
      await expect(drawn(page)).toBeVisible();
      expect(await text()).toBe(whole);
      expect(errors).toEqual([]);
      expect(loads).toBe(1);
    },
  );

test("a finger moved sideways on a day is the day beside it, never the browser's «back» (PAT-54)", async ({
  page,
}) => {
  // a page seen before: what Chrome's own swipe to the right would go back to
  await page.goto("/profilo");
  await page.goto("/oggi/2026-12-15");
  await page.waitForLoadState("networkidle");
  const finger = await page.context().newCDPSession(page);
  const swipe = async (from: number, to: number) => {
    // a height where no piece keeps the finger for itself (`PageSwipe`)
    const y = await page.evaluate((x) => {
      const own = ".k-swipe, .k-iswipe, .k-week, .k-month, .k-band, input, textarea";
      for (let at = 60; at < innerHeight - 90; at += 12) {
        const it = document.elementFromPoint(x, at);
        if (!it?.closest("main") || it.closest(own)) continue;
        // nor in the few px between the day's title and the week, where a finger takes the week
        if ([-12, 12].some((by) => document.elementFromPoint(x, at + by)?.closest(own)))
          continue;
        let free = true;
        for (let e: Element | null = it; e && e !== document.body; e = e.parentElement)
          if (
            /auto|scroll/.test(getComputedStyle(e).overflowX) &&
            e.scrollWidth > e.clientWidth + 1
          )
            free = false;
        if (free) return at;
      }
      throw new Error("no free place for the finger");
    }, from);
    const send = (type: "touchStart" | "touchMove" | "touchEnd", x?: number) =>
      finger.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: x === undefined ? [] : [{ x, y }],
      });
    await send("touchStart", from);
    for (let i = 1; i <= 12; i++) await send("touchMove", from + ((to - from) * i) / 12);
    await send("touchEnd");
  };
  await swipe(60, 290);
  await page.waitForURL("**/oggi/2026-12-14");
  // the day itself: a finger on the grey page that loads loses its piece when the day comes
  await expect(page.getByRole("button", { name: /^Lunedì 14/ })).toBeVisible();
  await expect(page.locator(".k-skel")).toHaveCount(0);
  await swipe(260, 30);
  await page.waitForURL("**/oggi/2026-12-15");
});
