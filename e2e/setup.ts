// Once per run (PAT-94): the photos' account on the fresh e2e database, signed in, its
// session saved for every test (`storageState`); and the made-up account's (`made-up.ts`).
import { chromium, type FullConfig } from "@playwright/test";
import { MADE_UP } from "./places";

export const STATE = "test-results/.auth.json";
const EMAIL = "kit-shots@example.invalid";
const PASSWORD = "kit-shots-password-123";

export default async function setup(config: FullConfig) {
  const { baseURL, channel } = config.projects[0]!.use;
  const browser = await chromium.launch(channel ? { channel } : {});
  const enter = async (
    at: string,
    door: string,
    who: string,
    word: string,
    to: string,
  ) => {
    const context = await browser.newContext({ baseURL: at });
    const page = await context.newPage();
    await page.goto(door);
    await page.fill("input[type=email]", who);
    await page.fill("input[type=password]", word);
    await page.click("button[type=submit]");
    await page.waitForURL((u) => u.pathname.startsWith("/oggi"), { timeout: 60_000 });
    await context.storageState({ path: to });
    await context.close();
  };
  const door = process.env.E2E_REUSE ? "/sign-in" : "/sign-up";
  await enter(baseURL!, door, EMAIL, PASSWORD, STATE);
  await enter(MADE_UP.url, "/sign-in", MADE_UP.email, MADE_UP.password, MADE_UP.state);
  await browser.close();
}
