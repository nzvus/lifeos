/**
 * fill-foods' `units` step (W-38): a food's unit set to how he measures it — the food's unit and
 * the unit of every line and meal saved's line of it; the numbers stay (a total reads
 * quantity × per 100, never the unit word). Only rows not yet in the new unit, so a second run
 * writes nothing.
 */
import { and, eq, ne, sql } from "drizzle-orm";
import type { Db } from "../packages/core/src/db/db";
import { catalogParts, catalogValues, entryLines } from "../packages/core/src/db/schema";
import type { Owner } from "../packages/core/src/identity/owner";
import { ownedBy } from "../packages/core/src/identity/owner";

export type Unit = { cibo: string; unit: "g" | "ml"; why: string };
type Step = { what: string; run: (tx: Db) => Promise<void> };

export async function unitSteps(
  db: Db,
  owner: Owner,
  units: readonly Unit[],
  foods: ReadonlyMap<string, { id: string }>,
  out: { steps: Step[]; kept: string[]; missing: Set<string> },
) {
  const { steps, kept, missing } = out;
  for (const u of units) {
    const c = foods.get(u.cibo.toLowerCase());
    if (!c) {
      missing.add(u.cibo);
      continue;
    }
    const [was] = await db
      .select({ text: catalogValues.text })
      .from(catalogValues)
      .where(
        and(
          ownedBy(catalogValues, owner),
          eq(catalogValues.itemId, c.id),
          eq(catalogValues.field, "unit"),
        ),
      );
    const from = was?.text ?? "g";
    const [n] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(entryLines)
      .where(
        and(
          ownedBy(entryLines, owner),
          eq(entryLines.itemId, c.id),
          ne(entryLines.unit, u.unit),
        ),
      );
    const [m] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(catalogParts)
      .where(
        and(
          ownedBy(catalogParts, owner),
          eq(catalogParts.partItemId, c.id),
          ne(catalogParts.unit, u.unit),
        ),
      );
    if (from === u.unit && !n?.n && !m?.n) {
      kept.push(`${u.cibo}: already in ${u.unit}`);
      continue;
    }
    steps.push({
      what: `UNIT ${u.cibo}: ${from} → ${u.unit}, ${n?.n ?? 0} righe and ${m?.n ?? 0} lines of pasti salvati, numbers kept  [${u.why}]`,
      run: async (tx) => {
        await tx
          .update(catalogValues)
          .set({ text: u.unit })
          .where(
            and(
              ownedBy(catalogValues, owner),
              eq(catalogValues.itemId, c.id),
              eq(catalogValues.field, "unit"),
            ),
          );
        await tx
          .update(entryLines)
          .set({ unit: u.unit })
          .where(
            and(
              ownedBy(entryLines, owner),
              eq(entryLines.itemId, c.id),
              ne(entryLines.unit, u.unit),
            ),
          );
        await tx
          .update(catalogParts)
          .set({ unit: u.unit })
          .where(
            and(
              ownedBy(catalogParts, owner),
              eq(catalogParts.partItemId, c.id),
              ne(catalogParts.unit, u.unit),
            ),
          );
      },
    });
  }
}
