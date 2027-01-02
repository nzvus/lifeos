/** A phone for a test: the made-up account's page on it, and the browser's own finger. */
import {
  devices,
  type Browser,
  type BrowserContextOptions,
  type CDPSession,
  type ViewportSize,
} from "@playwright/test";
import { MADE_UP, NOW } from "./places";

/** The made-up account's own page; `page.context()` is its own too, to close. */
export async function mine(
  browser: Browser,
  viewport: ViewportSize,
  more: BrowserContextOptions = {},
) {
  const context = await browser.newContext({
    ...devices["iPhone 13"],
    viewport,
    colorScheme: "dark",
    baseURL: MADE_UP.url,
    storageState: MADE_UP.state,
    ...more,
  });
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date(NOW));
  return page;
}

/** Sends one touch of the browser's own, at a point; none as the finger leaves. */
export const touch =
  (cdp: CDPSession) =>
  (
    type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel",
    at?: [number, number],
  ) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: at ? [{ x: at[0], y: at[1] }] : [],
    });
