// A number typed or stepped is kept however its tile is left (PAT-13: «leaving or Enter saves»):
// the audit of 24 Dec, faults door-1, undo-6 and devices-10, on the made-up account. Each trial
// reads the number back from the server and puts the first one back.
import { devices, expect, test as base, type Page } from "@playwright/test";
import { idOf, MADE_UP, NOW, TODAY } from "./places";

const test = base.extend<{ mine: Page }>({
  mine: async ({ browser }, use, info) => {
    const context = await browser.newContext({
      ...devices["iPhone 13"],
      viewport: info.project.use.viewport!,
      colorScheme: "dark",
      baseURL: MADE_UP.url,
      storageState: MADE_UP.state,
    });
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date(NOW));
    await use(page);
    await context.close();
  },
});
/** A day nothing else measures. */
const DAY = "/oggi/2026-12-09";

const open = async (page: Page, to: string) => {
  await page.goto(to);
  await page.waitForLoadState("networkidle");
};
/** The action the page sends next, answered. */
const saved = (page: Page) =>
  page.waitForResponse((r) => r.request().method() === "POST" && r.ok());

/** What each trial leaves its tile with; the reload leaves the page itself. */
const LEAVE: Record<string, (page: Page) => Promise<unknown>> = {
  "a click outside": (page) => page.mouse.click(4, 300),
  "a touch outside": (page) => page.touchscreen.tap(4, 300),
  "a finger that lands to scroll": async (page) => {
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", y?: number) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: y === undefined ? [] : [{ x: 4, y }],
      });
    await touch("touchStart", 400);
    for (let y = 380; y >= 280; y -= 20) await touch("touchMove", y);
    await touch("touchEnd");
  },
  "a reload": (page) => page.reload(),
};

test.describe("a meal's portions typed (door-1)", () => {
  // the dinner: the day's evening is open as the page comes
  const head = (page: Page) =>
    page.getByRole("button", { name: /^Riso, pollo.*aprire$/ });
  const shut = (page: Page, n: string) =>
    page.getByRole("button", { name: "Porzioni " + n, exact: true });
  const type = async (page: Page, from: string, to: string) => {
    if (!(await shut(page, from).count())) await head(page).click();
    await shut(page, from).tap();
    const field = page.getByRole("textbox", { name: "Porzioni" });
    await field.tap();
    await field.fill(to);
    return field;
  };
  for (const [how, leave] of Object.entries(LEAVE))
    test("kept after " + how, async ({ mine: page }) => {
      await open(page, DAY);
      await type(page, "1", "1,5");
      const sent: string[] = [];
      page.on("request", (r) => r.headers()["next-action"] && sent.push(r.url()));
      await leave(page);
      // read back from the server, not from the screen that typed it
      await expect
        .poll(async () => {
          await open(page, DAY);
          await head(page).click();
          return shut(page, "1,5").count();
        })
        .toBe(1);
      expect(sent, "saved once").toHaveLength(1);
      const back = saved(page);
      await (await type(page, "1,5", "1")).press("Enter");
      await back;
    });
});

test.describe("a drink's ml (undo-6)", () => {
  const DRINK = "Acqua delle 09:30";
  const tile = (page: Page, ml: number) =>
    page.getByRole("button", { name: `${DRINK} ${ml} ml` });
  /** The water's box, in the afternoon (its last drink's time); its head opens and shuts it. */
  const head = (page: Page) => page.getByRole("button", { name: /^Acqua .*Tocca per/ });
  const show = async (page: Page) => {
    if (!(await head(page).count()))
      await page.locator("button.k-part.toggle", { hasText: "Pomeriggio" }).click();
    await head(page).click();
  };
  const step = async (page: Page, from: number, end: "Più" | "Meno") => {
    if (!(await tile(page, from).count())) await show(page);
    await tile(page, from).tap();
    await page
      .getByRole("button", { name: end + " acqua delle 09:30", exact: true })
      .tap();
  };

  for (const [how, leave] of Object.entries({
    "its box shut at once": (page: Page) => head(page).click(),
    "a reload at once": (page: Page) => page.reload(),
  }))
    test("a tap of + kept after " + how, async ({ mine: page }) => {
      await open(page, DAY);
      await step(page, 500, "Più");
      await leave(page);
      await expect
        .poll(async () => {
          await open(page, DAY);
          await show(page);
          return tile(page, 550).count();
        })
        .toBe(1);
      const back = saved(page);
      await step(page, 550, "Meno");
      await back;
    });

  test("a save that fails puts the old ml back and says so", async ({ mine: page }) => {
    await open(page, DAY);
    await page.route("**/*", (r) =>
      r.request().method() === "POST" ? r.abort() : r.fallback(),
    );
    await step(page, 500, "Più");
    await expect(
      page.getByText("Nessuna risposta: non so se è salvato. Riprova."),
    ).toBeVisible();
    await expect(page.getByRole("textbox", { name: DRINK })).toHaveValue("500");
  });
});

test("a cycle line's new time kept when the page is left at once (devices-10)", async ({
  mine: page,
}) => {
  const line = `/oggi/ciclo/${idOf("cycleSettimana di palestra")}?giorno=${TODAY}&riga=step&ora=17:20`;
  const time = page.locator(".k-timebtn");
  const show = async () => {
    await open(page, line);
    await page
      .getByRole("region", { name: "Questa volta" })
      .locator("button.k-head")
      .click();
    await page.getByRole("button", { name: /^Ora/ }).first().click();
  };
  await show();
  await expect(time).toHaveText("17:20");
  await time.click();
  await page.locator(".k-clock-end").last().press("Enter");
  await page.locator(".k-clock-save").click();
  await page.reload();
  await expect
    .poll(async () => {
      await show();
      return time.innerText();
    })
    .toBe("17:35");
  const back = saved(page);
  await page
    .getByRole("button", { name: "↺" })
    .or(page.locator(".k-btn.link", { hasText: "↺" }))
    .first()
    .click();
  await back;
});
