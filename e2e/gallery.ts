import type { Page } from "@playwright/test";

/**
 * The gallery whole: its samples drawn open, marked by React's effects or grown when their part has
 * come late. The network is quiet before the last of them comes (31 Dec: half a second, three on a
 * slow computer), and till then all that is under them moves. Once, at the load: any tap outside
 * shuts them.
 */
export const galleryWhole = (page: Page) =>
  page.waitForFunction(
    () =>
      document.querySelector("[data-press=open]") &&
      document.querySelector("#scelta .k-grownpart") &&
      // the one that opens last: what a choice explains, 188 px in the middle of the page
      document.querySelector("#scelta .k-opens"),
  );
