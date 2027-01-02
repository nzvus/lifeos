/**
 * One collection (MOD-66, PAT-42): before any list moves onto the kit's engine, it orders his
 * things exactly as the add's `rankNow` («Adesso», preferiti first). Random lists, a fixed seed;
 * nothing typed (the matcher changes on purpose, PAT-41, Q-287 (a)).
 */
import { describe, expect, it } from "vitest";
import { collect, type CollectionRow } from "@lifeos/kit";
import { daysOf, rankNow, type Thing } from "@lifeos/core/things/things";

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
