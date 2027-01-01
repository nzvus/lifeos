// A tap that saves and whose answer never comes, or is a no, says so (the audit of 24 Dec, «a failed
// save says nothing»; its twins of 26 Dec): «Registra» on a saved meal, a ciclo's step skipped.
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { draw, leave } from "../../../../../packages/kit/src/test-react";
import { WORDS } from "../../../../../packages/kit/src/words";
import { DayPlanBar } from "@/features/day/DayPlanBar";
import { sayOf } from "@/features/day/day-toast";
import { repeat } from "@/i18n/repeat";
import { DayDrawn } from "./oggi/day-drawn";
import { LogRecipe } from "./[area]/[type]/[id]/log-recipe";

const seen = vi.hoisted(
  () =>
    ({ work: [] }) as {
      work: Promise<unknown>[];
      log?: (...a: unknown[]) => Promise<unknown>;
    },
);
vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("../../../../../packages/kit/src/test-react")).react,
  useTransition: () => [
    false,
    (f: () => unknown) => void seen.work.push(Promise.resolve(f())),
  ],
}));
vi.mock("./[area]/[type]/[id]/recipe-actions", () => ({
  logRecipeNow: (...a: unknown[]) => seen.log!(...a),
}));

const lost = () => Promise.reject(new TypeError("Failed to fetch"));
beforeEach(() => {
  leave();
  seen.work = [];
});

/** The day's own pieces, drawn with the page; any other stays a node. */
const DRAWN = ["PendingEntries", "DayView", "DayDock"];
/** The screen drawn, its hooks from the first; every node of it. */
function nodes(screen: () => ReactNode) {
  const all: { props: Record<string, unknown> }[] = [];
  const texts: unknown[] = [];
  const walk = (x: unknown): void => {
    if (Array.isArray(x)) return x.forEach(walk);
    if (!x || typeof x !== "object" || !("props" in x)) return void texts.push(x);
    const el = x as (typeof all)[number];
    all.push(el);
    texts.push(el.props["text"]);
    const { type } = el as unknown as { type: (p: object) => unknown };
    if (DRAWN.includes(type?.name)) return walk(type(el.props));
    walk(el.props["children"]);
  };
  draw(() => walk(screen()));
  return { all, says: (w: string) => texts.includes(w) };
}
/** The first key tapped, its save waited for. */
async function tap(screen: () => ReactNode, prop: string) {
  const key = nodes(screen).all.find((n) => n.props[prop])!;
  (key.props[prop] as () => void)();
  await Promise.all(seen.work.splice(0));
}

describe("a tap that saves, with no answer", () => {
  const log = () => LogRecipe({ id: "m", label: "Registra" });
  const skip = (save: () => Promise<void>) => () =>
    DayPlanBar({
      steps: [{ cycleId: "c", label: "Spinta", skipped: false }],
      skip: save,
    });

  it("«Registra»: said, and tapped again it is the same meal, stored once", async () => {
    const asked = vi.fn(lost);
    seen.log = asked;
    await tap(log, "onClick");
    expect(nodes(log).says(WORDS.form.unanswered)).toBe(true);
    await tap(log, "onClick");
    const ids = (asked.mock.calls as unknown[][]).map((c) => c[1]);
    expect(ids[0]).toEqual(expect.any(String));
    expect(ids[1]).toBe(ids[0]);
  });

  it("«Registra» refused: said", async () => {
    seen.log = async () => false;
    await tap(log, "onClick");
    expect(nodes(log).says(WORDS.form.failed)).toBe(true);
  });

  it("a step skipped: said; done after, no longer", async () => {
    await tap(skip(lost), "onPress");
    expect(nodes(skip(lost)).says(repeat.unanswered)).toBe(true);
    await tap(
      skip(async () => {}),
      "onPress",
    );
    expect(nodes(skip(lost)).says(repeat.unanswered)).toBe(false);
  });
});

describe("a day turned while its toast shows (W-280 (3))", () => {
  const held = { ids: [], items: [] };
  /** A day gone of an area, with nothing in it: no list, no dock (`day-load.ts`). */
  const empty = (area: "mente" | "soldi") => () =>
    DayDrawn({
      d: {
        ...{ date: "2026-12-22", today: "2026-12-24", area, nowMinute: null },
        ...{ rows: [], untimed: [], planned: [], routines: [], steps: [] },
        ...{ energy: null, water: null, nutrients: null, dock: null, adds: {} },
      } as unknown as Parameters<typeof DayDrawn>[0]["d"],
      lists: { things: held, words: held, votes: held, voti: held } as never,
      actions: {} as never,
      acts: { add: {}, skipStep: async () => {} } as never,
      weather: null,
      arrived: null,
      band: null,
    });
  for (const area of ["mente", "soldi"] as const)
    it(`an empty past day of ${area} says it, once`, () => {
      const day = empty(area);
      nodes(day);
      sayOf("2026-12-23")({ text: "«Umore» eliminato", undo: () => true });
      const toasts = nodes(day).all.filter((n) => n.props["stamp"]);
      expect(toasts.map((n) => n.props["text"])).toEqual(["mer 23 · «Umore» eliminato"]);
      expect((toasts[0]!.props["keys"] as object[]).length).toBe(1);
    });
});
