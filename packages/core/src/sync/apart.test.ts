/** Which unsent rows hang together (`apart.ts`; Q-683 (a), DT-66). Made-up rows. */
import { describe, expect, it } from "vitest";
import type { Change } from "../verbs/writer";
import { apart, withLater } from "./apart";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
type Row = Record<string, unknown>;
const made = (table: string, ...after: Row[]): Change => ({ table, before: [], after });
const entry = (n: number, more: Row = {}) => ({ id: id(n), kind: "meal", ...more });
const line = (n: number, of: number, more: Row = {}) => ({
  ...{ id: id(n), entryId: id(of), position: 0 },
  ...more,
});
const thing = (n: number, name: string, more: Row = {}) => ({
  ...{ id: id(n), catalog: "food", parentId: null, name, deletedAt: null },
  ...more,
});
/** The ids of each part's rows. */
const parts = (list: Change[]) =>
  apart(list).map((p) =>
    [...new Set(p.flatMap((c) => [...c.before, ...c.after].map((r) => r["id"])))].sort(),
  );

describe("one merge's rows as changes that share nothing", () => {
  it("two pasti of one cibo not written here are two; each keeps its lines", () => {
    const list = [
      made("entries", entry(1, { itemId: id(90) }), entry(2, { itemId: id(90) })),
      made("entry_lines", line(11, 1), line(21, 2), line(12, 1)),
    ];
    expect(parts(list)).toEqual([
      [id(1), id(11), id(12)],
      [id(2), id(21)],
    ]);
  });
  it("a cibo made here stays with the pasto that names it, parents first", () => {
    const list = [
      made("catalog_items", thing(90, "Pane")),
      made("entries", entry(1), entry(2)),
      made("entry_lines", line(11, 1, { itemId: id(90) }), line(21, 2)),
    ];
    expect(parts(list)).toEqual([
      [id(1), id(11), id(90)],
      [id(2), id(21)],
    ]);
    expect(apart(list)[0]!.map((c) => c.table)).toEqual([
      "catalog_items",
      "entries",
      "entry_lines",
    ]);
  });
  it("lines of one pasto that is not written, a name let go and taken, a blocco's day: together", () => {
    expect(parts([made("entry_lines", line(11, 1), line(12, 1))])).toHaveLength(1);
    const bin = thing(90, "Pane", { deletedAt: "2026-12-01" });
    const freed = { table: "catalog_items", before: [thing(90, "Pane")], after: [bin] };
    expect(parts([freed, made("catalog_items", thing(91, "pane"))])).toHaveLength(1);
    const day = { day: "2026-12-22", blockId: id(80) };
    const gone = { table: "entries", before: [entry(1, day)], after: [] };
    expect(parts([gone, made("entries", entry(2, day))])).toHaveLength(1);
  });
  it("every row is in one part, once", () => {
    const list = [
      made("entries", ...[1, 2, 3].map((n) => entry(n))),
      made("entry_lines", line(11, 1), line(31, 3)),
      { table: "entries", before: [entry(4)], after: [] },
    ];
    const rows = (l: Change[]) =>
      l.flatMap((c) => [...c.before, ...c.after].map((r) => String(r["id"]))).sort();
    expect(rows(apart(list).flat())).toEqual(rows(list));
    expect(apart(list)).toHaveLength(4);
  });
});

describe("what cannot be sent without a change left out", () => {
  const change = (n: number, ...rows: Change[]) => ({ changeId: id(1000 + n), rows });
  it("a later one on its row or naming what it made, one after the other; never one before it", () => {
    const pending = [
      change(1, made("entries", entry(1))),
      change(2, made("catalog_items", thing(90, "Pane"))),
      change(3, made("entries", entry(2))),
      change(4, made("entry_lines", line(21, 2, { itemId: id(90) }))),
      change(5, { table: "entry_lines", before: [line(21, 2)], after: [] }),
      change(6, made("entry_lines", line(22, 2))),
    ];
    const off = withLater(pending, new Map([[id(1002), "no"]]));
    expect([...off]).toEqual([
      [id(1002), "no"],
      [id(1004), `after ${id(1002)}`],
      [id(1005), `after ${id(1004)}`],
    ]);
  });
});
