/**
 * One collection (MOD-66, PAT-42): before any list moves onto the kit's engine, it orders his
 * things exactly as the two it replaces — the Library's `listRows` (every key, both ways) and the
 * add's `rankNow` («Adesso», preferiti first). Random lists, a fixed seed; nothing typed (the
 * matcher changes on purpose, PAT-41, Q-287 (a)).
 */
import { describe, expect, it } from "vitest";
import { collect, type CollectionRow } from "@lifeos/kit";
import { SORT_KEYS } from "@lifeos/core/kinds/catalog";
import { daysOf, rankNow, type Thing } from "@lifeos/core/things/things";
import { listRows, sortValue, type SortRow } from "./library";

let seed = 7;
const rnd = (n: number) => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed % n;
};
const NAMES = [
  "Avena",
  "Broccoli",
  "Caffè",
  "Mela",
  "Porridge",
  "Riso",
  "Tonno",
  "Uova",
  "Yogurt",
];

const libRow = (i: number): SortRow & { id: string } => ({
  id: String(i),
  name: NAMES[i % NAMES.length]! + (i >= NAMES.length ? " " + i : ""),
  uses: rnd(4) * 5,
  values: rnd(3) === 0 ? {} : { kcal: rnd(5) * 50, protein: rnd(4) * 5, fibre: rnd(3) },
  ...(rnd(2) ? { score: { value: rnd(4) * 20, parts: [], missing: [] } } : {}),
});

describe("the engine orders as the Elenco did (PAT-42, MOD-66)", () => {
  const rows = Array.from({ length: 40 }, (_, i) => libRow(i));
  for (const key of SORT_KEYS)
    for (const way of ["down", "up"] as const)
      it(`${key} ${way}`, () => {
        const mine: (CollectionRow & { id: string })[] = rows.map((r) => ({
          id: r.id,
          name: r.name,
          uses: r.uses,
          values: { [key]: sortValue(r, key) },
        }));
        expect(collect(mine, { sort: key, way }).map((r) => r.id)).toEqual(
          listRows(rows, "", key, way).map((r) => r.id),
        );
      });
});

describe("the engine's «Adesso» is the add's (MOD-51, MOD-67)", () => {
  it("random things, minutes and pins", () => {
    for (let round = 0; round < 20; round++) {
      const things: Thing[] = Array.from({ length: 25 }, (_, i) => ({
        key: "item:" + i,
        type: "food",
        id: String(i),
        name: NAMES[i % NAMES.length]! + " " + i,
        uses: Array.from({ length: rnd(6) }, () => ({
          day: `2026-11-${String(1 + rnd(28)).padStart(2, "0")}`,
          minute: rnd(1440),
        })),
      }));
      const minute = rnd(1440);
      const pins = [things[rnd(25)]!.key, things[rnd(25)]!.key].filter(
        (k, i, a) => a.indexOf(k) === i,
      );
      const rows: CollectionRow[] = things.map((t) => {
        const d = daysOf(t, minute);
        const fav = pins.indexOf(t.key);
        return {
          id: t.key,
          name: t.name,
          near: d.near,
          days: d.all,
          ...(fav >= 0 ? { fav } : {}),
        };
      });
      expect(collect(rows, { sort: "adesso" }).map((r) => r.id)).toEqual(
        rankNow(things, minute, pins).map((t) => t.key),
      );
    }
  });
});
