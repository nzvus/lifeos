/**
 * core/catalog/test-past.ts — for the tests of the past days (`past-kept`, `past-said`): foods and pasti
 * put in the tables by hand, every number the days show, and a change that must leave them as they were.
 */
import { expect } from "vitest";
import { composeDay } from "../day";
import { readDaysAnd } from "../day/read";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { readFoodChoices, readFoodEstimates, readFoodWater } from "../food/catalog";
import { mealCompounds } from "../food/compounds";
import { readCreatineDoses } from "../food/creatine-read";
import { dayFood, foodOf } from "../food/day";
import { dayMicros } from "../food/micros";
import { foodParts } from "../food/score";
import { foodWater } from "../food/water";
import type { Owner } from "../identity/owner";
import { EATEN_KINDS, kindRegistry } from "../kinds";
import { ownerTables } from "../verbs/property";
import type { run } from "../verbs/door";
import { revert } from "../verbs/writer";

export const TODAY = "2026-12-20";
export const DAYS = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"];

export type Says = Record<string, number | string>;
type Line = {
  /** None: a rough pasto's one line, its numbers its own. */
  food: string | null;
  brand?: string | undefined;
  pack?: string;
  grams?: number;
  values?: Record<string, number>;
};
const REFS = {
  ...{ kcal: 2200, protein: 120, fibre: 30, valueRef: 3 },
  micros: { vitC: 80, ca: 950, fe: 11, k: 3500, mg: 350, vitA: 750, folate: 330 },
};
/** The hands and eyes of a test on one person's days. */
export function past(db: Db, o: Owner) {
  const item = async (
    catalog: string,
    name: string,
    says: Says = {},
    parentId: string | null = null,
  ) => {
    const [r] = await db
      .insert(s.catalogItems)
      .values({ userId: o.id, catalog, name, parentId })
      .returning({ id: s.catalogItems.id });
    const values = Object.entries(says).map(([field, v]) => ({
      ...{ userId: o.id, itemId: r!.id, field, source: "label", confidence: "0.9" },
      ...(typeof v === "number" ? { num: String(v) } : { text: v }),
    }));
    if (values.length) await db.insert(s.catalogValues).values(values);
    return r!.id;
  };
  /** One pasto eaten on `day`, of the saved one `of`: its lines, each with its label's snapshot. */
  const eaten = async (day: string, lines: Line[], of: string | null = null) => {
    const [e] = await db
      .insert(s.entries)
      .values({ userId: o.id, kind: "meal", day, status: "done", itemId: of })
      .returning({ id: s.entries.id });
    for (const [position, l] of lines.entries()) {
      const [row] = await db
        .insert(s.entryLines)
        .values({
          ...{ userId: o.id, entryId: e!.id, position, unit: "g", name: "Riga" },
          ...{ itemId: l.food, productId: l.brand ?? null, formatId: l.pack ?? null },
          quantity: String(l.grams ?? 100),
        })
        .returning({ id: s.entryLines.id });
      const snapshot = l.values ?? { kcal: 100, protein: 5, carbs: 12, fat: 3, fibre: 2 };
      await db.insert(s.entryLineValues).values(
        Object.entries(snapshot).map(([field, n]) => ({
          ...{ userId: o.id, lineId: row!.id, field, num: String(n) },
        })),
      );
    }
    return e!.id;
  };

  /** Every number his past days show: the sums, the kinds, the micros, the compounds, the water, the voto. */
  async function shown(today = TODAY) {
    const choices = await readFoodChoices(db, o, today);
    const { days } = await readDaysAnd(
      db,
      o,
      DAYS[0]!,
      DAYS.at(-1)!,
      undefined,
      undefined,
      () => EATEN_KINDS,
    );
    const registry = kindRegistry(days[0]?.userKinds ?? []);
    const all = days
      .map((x) => composeDay(x, registry))
      .flatMap((d) => [...d.timed, ...d.untimed].map((i) => ({ day: d.day, i })));
    const ids = [
      ...new Set(
        all.flatMap(({ i }) =>
          i.lines.flatMap((l) => [l.itemId, l.productId].flatMap((x) => x ?? [])),
        ),
      ),
    ];
    const estimates = await readFoodEstimates(db, o, ids, choices);
    const waters = await readFoodWater(db, o, ids);
    const out = all.map(({ day, i }) => {
      const f = foodOf(i, estimates);
      return {
        day,
        food: dayFood([f]),
        micros: dayMicros([f]),
        compounds: mealCompounds(i.lines, null, estimates),
        water: foodWater([i], estimates),
        waterAlone: foodWater([i], waters),
        voto: foodParts(f.lines, null, REFS),
      };
    });
    return { days: out, creatine: [...(await readCreatineDoses(db, o, "2026-12-05"))] };
  }
  /** `join`, its past days the same after it, and every row as it was after «Annulla». */
  async function joinKeeps(join: () => ReturnType<typeof run<unknown, unknown>>) {
    const [before, rows] = [await shown(), await ownerTables(db, o)];
    const r = await join();
    if (!r.ok) throw new Error(r.detail);
    expect(await shown()).toEqual(before);
    expect(await revert(db, o, r.changes)).toEqual({ ok: true });
    expect(await ownerTables(db, o)).toEqual(rows);
    expect(await shown()).toEqual(before);
    return r;
  }

  return { item, eaten, shown, joinKeeps };
}
