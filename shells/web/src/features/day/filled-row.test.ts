// A coming day's row that only a repeat fills is taken out as every entry's is: the left swipe,
// Del, «Elimina»; that day alone, by its blocco, with its toast and one «Annulla» (PL-44, W-219).
// A ciclo's turn with no blocco of its own is not. The real day and row, drawn by the kit's small React.
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("../../../../../packages/kit/src/test-react")).react,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
vi.mock("./water-here", () => ({ useWaterHere: () => null }));

import { draw, leave } from "../../../../../packages/kit/src/test-react";
import type { PlannedBlock } from "@lifeos/core/plans";
import { heldHere, KeyToast, PlanBox, SwipeRow } from "@lifeos/kit";
import { repeat as W } from "@/i18n/repeat";
import { blockItems } from "./block-items";
import { useDayToast } from "./day-toast";
import { DayView, type DayActions } from "./DayView";
import { EntryRow, type RowIntent } from "./EntryRow";
import { Timeline } from "./Timeline";

const DAY = "2026-12-29";
vi.stubGlobal("document", { cookie: "", querySelectorAll: () => [] });
vi.stubGlobal("location", { protocol: "http:" });
vi.stubGlobal("sessionStorage", { removeItem: () => {} });
afterEach(() => leave());

const landed = () => new Promise((r) => setTimeout(r, 0));
type El = { type: unknown; props: Record<string, never> };
function all(tree: unknown): El[] {
  if (Array.isArray(tree)) return tree.flatMap(all);
  if (!tree || typeof tree !== "object" || !("props" in tree)) return [];
  const el = tree as El;
  return [el, ...all(el.props["children"])];
}

/** The rows of a day a repeat, a ciclo's turn, a turn's own blocco and a percorso's fill. */
const base = { itemId: null, kind: "meal", minute: 1200, part: null, durationMin: null };
const block = (id: string, over = {}) => ({
  ...{ id, name: "Avena", area: "Cibo", items: [], kind: "meal", defaults: {} },
  ...{ when: { kind: "time", atMin: 1200 }, durationMin: null },
  ...{ recurrence: { type: "daily" }, lines: [], of: null },
  ...over,
});
const step = { cycleId: "c", label: "Push" };
const rows = blockItems({
  day: DAY,
  planned: [
    { ...base, key: "block:b1", block: block("b1"), step: null },
    { ...base, key: "step:c", block: null, step },
    { ...base, key: "block:b2", block: block("b2"), step },
    {
      ...{ ...base, key: "block:b3", block: block("b3", { kind: null }), step: null },
      itemId: "r",
    },
  ] as unknown as PlannedBlock[],
  items: new Map([
    ["r", { name: "Lago", catalog: "route", kind: "activity", live: true }],
  ]),
  ...{ boundaryMin: 240, nowMinute: null, familyOf: () => "food", kindName: (k) => k },
  objectOf: () => null,
});
const [filled, turn] = rows;

it("only a repeat's own row says it comes back", () => {
  expect(rows.map((r) => [r.id, !!r.comesBack])).toEqual([
    ["block:b1", true],
    ["step:c", false],
    ["block:b2", false],
    ["block:b3", false],
  ]);
});

describe("the row", () => {
  const open = (r: (typeof rows)[number]) => {
    const said: RowIntent[] = [];
    const props = { entry: r, status: "planned" as const, proposed: true };
    const see = () =>
      all(draw(() => EntryRow({ ...props, onIntent: (i) => void said.push(i) })));
    const swipe = () => see().find((e) => e.type === SwipeRow)!.props as never as Swipe;
    const drag = (dx: number) => {
      const at = (clientX: number) => ({
        ...{ clientX, clientY: 0, pointerId: 1 },
        currentTarget: { offsetWidth: 300, setPointerCapture: () => {} },
      });
      swipe().finger.down(at(200));
      swipe().finger.move(at(200 + dx / 2));
      swipe().finger.move(at(200 + dx));
      const by = swipe().by;
      swipe().finger.up(at(200 + dx));
      return by;
    };
    const keys = () => {
      const box = see().find((e) => e.type === PlanBox)!.props as never as {
        actions: { key: string; onClick: () => void }[];
      };
      return box.actions;
    };
    return { said, swipe, drag, keys };
  };
  type Finger = (e: unknown) => void;
  type Swipe = {
    by: number;
    onRemove?: () => void;
    finger: { down: Finger; move: Finger; up: Finger };
  };

  it("slid left past a third, Del, «Elimina»: taken out; less, it goes back", () => {
    const r = open(filled!);
    expect(r.drag(-60)).toBe(-60);
    expect(r.said).toEqual([]);
    expect(r.drag(-150)).toBe(-150);
    r.swipe().onRemove!();
    // no «Ripeti», no «Nell'Elenco»: the one key
    expect(r.keys().map((k) => k.key)).toEqual(["delete"]);
    r.keys()[0]!.onClick();
    expect(r.said).toEqual(["remove", "remove", "remove"]);
  });

  it("a ciclo's turn: it does not move to the left, and has no key", () => {
    const r = open(turn!);
    expect(r.drag(-150)).toBe(0);
    expect(r.said).toEqual([]);
    expect(r.swipe().onRemove).toBeUndefined();
    expect(r.keys()).toEqual([]);
  });
});

describe("the day", () => {
  const day = (actions: Partial<DayActions>) => {
    const props = {
      ...{ rows: heldHere([]), untimed: heldHere([]), now: null, actions },
      fromPlan: rows,
      clock: {
        ...{ date: DAY, gone: false, boundaryMin: 240, roles: [] },
        roleBounds: { lunchFrom: 690, dinnerFrom: 1110 },
      },
    } as unknown as Parameters<typeof DayView>[0];
    const see = () => {
      const els = all(draw(() => [useDayToast(DAY), DayView(props)]));
      const line = els.find((e) => e.type === Timeline)!.props as never as {
        rows: { id: string }[];
        row: (r: unknown, mode: string, onRail: () => void) => El;
      };
      const toast = els.find((e) => e.type === KeyToast)?.props as never as
        { text: string; keys: { label: string; onPress: () => void }[] } | undefined;
      return {
        ids: line.rows.map((r) => r.id),
        remove: () => {
          const el = line.row(line.rows[0], "compact", () => {});
          (el.props as never as { onIntent: (i: RowIntent) => void }).onIntent("remove");
        },
        toast,
      };
    };
    see();
    return see;
  };
  const ids = rows.map((r) => r.id);

  it("goes at once, by its blocco and day; the toast says this day; «Annulla» brings it back", async () => {
    const skipRepeat = vi.fn(async (..._: unknown[]) => ({ undo: "t" }));
    const revert = vi.fn(async () => true);
    const see = day({ skipRepeat, revert });
    expect(see().ids).toEqual(ids);
    see().remove();
    expect(see().ids).toEqual(ids.slice(1));
    await landed();
    const asked = { id: expect.any(String), lost: [] };
    expect(skipRepeat.mock.calls).toEqual([["b1", DAY, asked]]);
    expect(see().toast!.text).toBe(W.skipped("Avena"));
    expect(see().toast!.keys.map((k) => k.label)).toEqual(["Annulla"]);
    see().toast!.keys[0]!.onPress();
    await landed();
    expect(revert.mock.calls).toEqual([["t"]]);
    expect(see().ids).toEqual(ids);
  });

  it("no answer: the row is back; taken out again, it is the same command", async () => {
    const skipRepeat = vi
      .fn(async (..._: unknown[]) => ({ undo: "t" }))
      .mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const see = day({ skipRepeat });
    see().remove();
    await landed();
    expect([see().ids, see().toast!.text]).toEqual([ids, W.unanswered]);
    see().remove();
    await landed();
    const [first, second] = skipRepeat.mock.calls;
    expect(second).toEqual(first);
    expect(see().ids).toEqual(ids.slice(1));
  });

  it("refused: the row is back", async () => {
    const see = day({ skipRepeat: async () => null });
    see().remove();
    await landed();
    expect(see().ids).toEqual(ids);
  });
});
