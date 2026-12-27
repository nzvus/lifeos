import { expect, it } from "vitest";
import type { Change } from "../verbs/writer";
import { inOrder, type Net } from "./nets";

type Row = Record<string, unknown>;
const item = (id: string, name: string, more: Row = {}) => ({
  ...{ id, catalog: "recipe", parentId: null, name, deletedAt: null },
  ...more,
});
const entry = (id: string, blockId: string | null) => ({
  id,
  day: "2026-12-22",
  blockId,
});

/** The rows as the database holds them after each row of each change, in the order written. */
function steps(list: Change[], start: Row[]) {
  const held = new Map(start.map((r) => [r["id"], r]));
  const out = [[...held.values()]];
  for (const c of list) {
    const left = new Set(c.after.map((r) => r["id"]));
    for (const r of c.before) if (!left.has(r["id"])) held.delete(r["id"]);
    out.push([...held.values()]);
    for (const r of c.after) {
      held.set(r["id"], r);
      out.push([...held.values()]);
    }
  }
  return out;
}
const twice = (keys: unknown[]) => keys.length !== new Set(keys).size;

it.each<[string, string, Net["was"], Net["left"], Net["left"]]>([
  ["renamed", "catalog_items", item("a", "Pizza"), item("a", "Cena"), item("b", "Pizza")],
  [
    "in the bin",
    "catalog_items",
    item("a", "Pizza"),
    item("a", "Pizza", { deletedAt: new Date(1) }),
    item("b", "Pizza"),
  ],
  ["deleted", "catalog_items", item("a", "Pizza"), null, item("b", "Pizza")],
  ["of another repeat", "entries", entry("a", "x"), entry("a", "y"), entry("b", "x")],
  ["deleted", "entries", entry("a", "x"), null, entry("b", "x")],
])(
  "one %s leaves its place in %s to another, in either order",
  (_, table, was, left, b) => {
    const nets = () => [
      { table, was: null, left: b },
      { table, was, left },
    ];
    for (const list of [inOrder(nets()), inOrder(nets().reverse())]) {
      const all = steps(list, [was!]);
      for (const rows of all)
        expect(
          twice(rows.flatMap((r) => (r["deletedAt"] ? [] : [r["name"] ?? r["blockId"]]))),
        ).toBe(false);
      expect(new Set(all.at(-1))).toEqual(new Set([b, ...(left ? [left] : [])]));
    }
  },
);
