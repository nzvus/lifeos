/**
 * The marche and packs of the cibi on a day's righe (Q-238 (a)): each riga's drop-down, each
 * marca judged as its box in the Elenco — the same judge, per 100 kcal (Q-292 (a), PAT-111).
 * Out of `day-page.tsx` (check.py: ≤ 800 lines). Server only.
 */
import "server-only";
import type { Db } from "@/core/db/db";
import { readPacks, type Pack } from "@/core/food/catalog";
import { weighed as asBought, type FoodChoice } from "@/core/food/choices";
import { lineEstimates } from "@/core/food/kinds";
import type { Owner } from "@/core/identity/owner";
import type { IsoDate } from "@/core/engines/time";
import { foodScore } from "@/features/day/score";
import type { Brands } from "@/features/day/EntryRow";
import type { MealRefs } from "./elenco/meal-box";

export async function readDayBrands(
  db: Db,
  owner: Owner,
  date: IsoDate,
  /** The day's voci: the cibi on their righe. */
  items: readonly { lines: readonly { itemId: string | null }[] }[],
  choices: readonly FoodChoice[],
  j: MealRefs,
): Promise<Record<string, Brands[string][number][]>> {
  const onDay = new Set(items.flatMap((i) => i.lines.flatMap((l) => l.itemId ?? [])));
  const marche = choices.filter((c) => c.productId && c.foodId && onDay.has(c.foodId));
  const packs =
    marche.length > 0 ? await readPacks(db, owner, date) : new Map<string, Pack[]>();
  const brands: Record<string, Brands[string][number][]> = {};
  for (const c of marche) {
    const est = lineEstimates({ itemId: c.foodId, productId: c.productId }, j.estimates);
    const score = foodScore(
      asBought(c),
      est,
      j.targets,
      j.micros,
      est?.["group"],
      j.weights,
      j.valueRef,
    );
    (brands[c.foodId!] ??= []).push({
      id: c.productId!,
      name: c.brand ?? c.name,
      ...(score ? { score } : {}),
      packs: (packs.get(c.productId!) ?? []).map((k) => ({
        id: k.id,
        name: k.name,
        ...(k.cents ? { cents: k.cents } : {}),
        ...(k.size ? { size: k.size } : {}),
      })),
    });
  }
  return brands;
}
