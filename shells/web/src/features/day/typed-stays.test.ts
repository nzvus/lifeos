// A value typed in a box of the day while the day is drawn again (PAT-13, W-279): an entry that
// came above it, from another device or by an hour just changed, never takes its field off; a day
// that ends meanwhile saves it. The real day and timeline and the kit's real field, in an entry that
// is only that, drawn by the kit's small React.
import { createElement } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const save = vi.hoisted(() => vi.fn());
const typing = vi.hoisted(
  () => new Map<string, (e: { currentTarget: { value: string } }) => void>(),
);
vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("../../../../../packages/kit/src/test-react")).react,
}));
// what the add last opened (`PendingEntries`)
const pending = vi.hoisted(() => ({ list: [], opened: null as string | null }));
vi.mock("@/features/add/pending", async (orig) => ({
  ...(await orig<object>()),
  usePending: () => pending,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
vi.mock("./water-here", () => ({ useWaterHere: () => null }));
vi.mock("./EntryRow", async () => {
  const { useFieldSave } = await import("../../../../../packages/kit/src/field-save");
  return {
    EntryRow: ({ entry }: { entry: { id: string } }) => {
      const field = useFieldSave<string>({
        value: "80",
        parse: (raw) => ({ ok: raw }),
        save: (text) => save(entry.id, text),
        refuse: () => {},
        close: () => {},
      });
      typing.set(entry.id, field.onInput as never);
      return null;
    },
  };
});

import { heldHere } from "@lifeos/kit";
import { onPage, page } from "../../../../../packages/kit/src/test-react";
import { DayView } from "./DayView";

beforeEach(() => {
  save.mockClear();
  pending.opened = null;
  Object.assign(page, { activeElement: null });
  vi.stubGlobal("window", page);
  vi.stubGlobal("document", page);
  vi.stubGlobal("sessionStorage", { removeItem: () => {} }); // CI's node has none
});
afterEach(() => void vi.unstubAllGlobals());

const row = (id: string, minute: number) => ({
  ...{ id, minute, title: id, type: "meal", fam: "food", status: "done", time: "13:00" },
});
/** A day on screen, whose rows and date change as an answer brings them. */
function day(more = {}) {
  const now = {
    ...{ rows: [row("lunch", 780)], date: "2026-12-16" },
    untimed: [] as object[],
  };
  const on = onPage(() =>
    createElement(DayView, {
      ...{
        rows: heldHere(now.rows),
        untimed: heldHere(now.untimed),
        now: null,
        actions: {},
      },
      ...more,
      clock: {
        ...{ date: now.date, gone: true, boundaryMin: 240, roles: [] },
        roleBounds: { lunchFrom: 690, dinnerFrom: 1110 },
      },
    } as never),
  );
  on.draw();
  typing.get("lunch")!({ currentTarget: { value: "120" } });
  return { now, on };
}

// the timeline with the day's parts, and with none
it.each([
  ["in its part", { add: { things: heldHere([]) } }],
  ["in the plain list", {}],
])("another entry lands above it %s: what is typed is still there", (_, more) => {
  const { now, on } = day(more);
  now.rows = [row("coffee", 760), ...now.rows];
  on.draw();
  expect(save).not.toHaveBeenCalled();
  // the page put in the background: what is still being typed is saved (`waits`)
  page.dispatchEvent(new Event("pagehide"));
  expect(save.mock.calls).toEqual([["lunch", "120"]]);
  on.leave();
});

it("the day ends, and the next is drawn in its place: saved, once", () => {
  const { now, on } = day();
  Object.assign(now, { rows: [row("breakfast", 480)], date: "2026-12-17" });
  on.draw();
  expect(save.mock.calls).toEqual([["lunch", "120"]]);
  on.leave();
  expect(save).toHaveBeenCalledTimes(1);
});

it("the day's page taken off for the next one's: saved, once", () => {
  day().on.leave();
  expect(save.mock.calls).toEqual([["lunch", "120"]]);
});

it("only the entry goes, by its bin: not saved", () => {
  const { now, on } = day();
  now.rows = [row("coffee", 760)];
  on.draw();
  page.dispatchEvent(new Event("pagehide"));
  expect(save).not.toHaveBeenCalled();
  on.leave();
});

// the add's answer comes while he types in the box an add opened before it (W-279 (8))
it("another entry's box opens, this one shuts: saved, once", () => {
  pending.opened = "lunch";
  const { now, on } = day();
  now.rows = [...now.rows, row("coffee", 800)];
  pending.opened = "coffee";
  on.draw();
  expect(save.mock.calls).toEqual([["lunch", "120"]]);
  on.leave();
  expect(save).toHaveBeenCalledTimes(1);
});

it("its hour is taken off, it is drawn among the untimed: saved, once", () => {
  const { now, on } = day();
  const { time: _, ...lunch } = row("lunch", 780);
  Object.assign(now, { rows: [], untimed: [lunch] });
  on.draw();
  expect(save.mock.calls).toEqual([["lunch", "120"]]);
  on.leave();
});

it("another entry's box opens, the field stays on the page: still being typed", () => {
  const { now, on } = day();
  Object.assign(page, { activeElement: { matches: () => true } });
  now.rows = [...now.rows, row("coffee", 800)];
  pending.opened = "coffee";
  on.draw();
  expect(save).not.toHaveBeenCalled();
  on.leave();
});
