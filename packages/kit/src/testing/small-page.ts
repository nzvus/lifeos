/**
 * A page for a test that taps: the small React (`test-react.ts`), `window` and `document` on it,
 * the late pieces there, as on a page at rest. The file itself keeps its `vi.mock("react", …)` and
 * the hoisted `small` it fills: vitest lifts them where they are written.
 */
import { afterEach, beforeEach, vi } from "vitest";
import type { El } from "../test-react";

export function onSmallPage(small: { it: typeof import("../test-react") | null }) {
  beforeEach(async () => {
    vi.resetModules();
    await import("react");
    const { page } = small.it!;
    vi.stubGlobal("window", page);
    const more = { querySelector: () => null, documentElement: { style: {} } };
    vi.stubGlobal("document", Object.assign(page, more));
    // what turns at the browser's pace: nothing turns here
    vi.stubGlobal("requestAnimationFrame", () => 0);
    vi.stubGlobal("cancelAnimationFrame", () => {});
    // no stylesheet: what shuts shuts at once (`leaveMs`)
    vi.stubGlobal("getComputedStyle", () => ({ getPropertyValue: () => "" }));
    await (await import("../inside-late")).loadInside();
  });
  afterEach(() => {
    small.it!.leave();
    vi.unstubAllGlobals();
  });
}

/** The sentences that stand on the page. */
export const said = (all: El[]) =>
  all
    .filter((e) => "said" in e.props)
    .map((e) => e.props["said"] as { title: string; text: string })
    .map((x) => (x.title + ": " + x.text).replace(/\u00a0/g, " "));
