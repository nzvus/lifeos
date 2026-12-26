// The dock's step (PAT-99) is saved however the edit is left (PAT-13): its taps wait for a pause,
// and a reload before it lost them. The real dock, drawn by the kit's small React.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DockEdit } from "@lifeos/kit";

vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("../../../../../packages/kit/src/test-react")).react,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
vi.mock("./water-here", () => ({ useWaterHere: () => null }));

import {
  draw,
  find,
  leave,
  page,
  WAYS_OUT,
} from "../../../../../packages/kit/src/test-react";
import { DayDock } from "./DayDock";

const dock = { pins: ["steps"], off: [], step: { steps: 500, water: 250 as const } };
let saved: number[];
const edit = () =>
  find(
    draw(() =>
      DayDock({
        day: "2026-12-09",
        row: ["steps"],
        whole: ["steps"],
        all: [],
        dock,
        steps: 1000,
        water: false,
        actions: {
          logIntake: async () => null,
          logSteps: async () => null,
          addWater: async () => null,
          revert: async () => true,
          save: async (d) => {
            saved.push(d.step.steps);
            return d;
          },
        },
      }),
    ),
    (p) => !!p["edit"],
  )["edit"] as DockEdit;

describe("the dock's step", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("window", page);
    vi.stubGlobal("document", page);
    // Node 22 (CI) has none
    vi.stubGlobal("sessionStorage", { getItem: () => null, removeItem: () => {} });
    saved = [];
    edit().onToggle();
  });
  afterEach(() => {
    leave();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
  const more = () => edit().steps[0]!.more!.onClick();

  it.each(Object.entries(WAYS_OUT))(
    "two taps, one save at once after %s",
    (_way, out) => {
      more();
      more();
      expect(saved).toEqual([]);
      out();
      expect(saved).toEqual([700]);
      leave();
      vi.runAllTimers();
      expect(saved).toEqual([700]);
    },
  );

  it("two taps, one save after a pause (a tap outside, a scroll) or by the edit's own key", () => {
    more();
    more();
    vi.runAllTimers();
    expect(saved).toEqual([700]);
    more();
    edit().onToggle();
    expect(saved).toEqual([700, 800]);
  });

  it("typed, it is saved at once: a reload that takes it from its field cuts no save", () => {
    edit().steps[0]!.typed!.onSet(940);
    expect(saved).toEqual([900]);
  });
});
