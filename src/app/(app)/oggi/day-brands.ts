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
import {
  applyStati,
  pickKey,
  picksOf,
  preparazioniFor,
  startFromName,
  statiFor,
  touches,
  withOwn,
  type Stato,
} from "@/core/food/states";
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
): Promise<Record<string, Brands[string]>> {
  const onDay = new Set(items.flatMap((i) => i.lines.flatMap((l) => l.itemId ?? [])));
  const marche = choices.filter((c) => c.productId && c.foodId && onDay.has(c.foodId));
  const packs =
    marche.length > 0 ? await readPacks(db, owner, date) : new Map<string, Pack[]>();
  const judge = (
    c: FoodChoice,
    per100: Record<string, string>,
    stati: readonly Stato[] = [],
  ) => {
    const est0 = lineEstimates({ itemId: c.foodId, productId: c.productId }, j.estimates);
    const group = c.drawing?.["group"];
    // a stato changes the values the voto reads: the label's and the estimated micros (W-83 (1))
    const est = est0 && stati.length ? applyStati(est0, group, stati, per100) : est0;
    return foodScore(
      asBought({ ...c, per100: applyStati(per100, group, stati) }),
      est,
      j.targets,
      j.micros,
      est?.["group"],
      j.weights,
      j.valueRef,
    );
  };
  const brands: Record<string, { marche: Marca[]; stati?: Stati }> = {};
  // each cibo's stati (change 2026-12-04-stato §3b, round): its start guessed from the name,
  // else «crudo»; the stati its gruppo and start take, each with what it changes
  for (const c of choices) {
    if (c.productId || !onDay.has(c.key)) continue;
    const group = c.drawing?.["group"];
    const named = startFromName(c.name);
    const start = named ?? "crudo";
    // the preparazione (peel, bone: FD-09's share, W-83 (2)) first, then the cotture; each with the
    // voto it leaves (W-83 (1)) — the share alone is judged as today (FD-09 applies it already)
    const prep = preparazioniFor(group, c.edible ? Number(c.edible) : null);
    // its own factors over its gruppo's (Q-331 (a))
    const all = [
      ...prep,
      ...(group ? withOwn(statiFor(group, start), group, c.own) : []),
    ];
    const options = all.map((s) => ({
      key: s.key,
      group: s.group,
      from: s.from,
      ...(s.refuse ? { refuse: s.refuse } : {}),
      touches: touches(s, group!),
      // what the resistant starch moves, per 100 g as bought (his note on Q-330: «anche calorie»)
      ...(s.rsShare?.[group!] !== undefined ? { moves: moves(c.per100, group!, s) } : {}),
      source: s.source,
    }));
    // the voto of every pick the chain allows (stato §22, Q-330's round): a tile shows the voto
    // the cibo has after its tap, the whole pick judged (In frigo after Lessato has one); the
    // share is judged as today (FD-09 applies it already)
    const votoOf: Record<string, number> = {};
    for (const pick of picksOf(all, start)) {
      const v = judge(
        c,
        c.per100,
        pick.filter((s) => s.share === undefined),
      )?.value;
      if (v != null) votoOf[pickKey(pick.map((s) => s.key))] = v;
    }
    const base = options.length > 0 ? judge(c, c.per100) : null;
    if (options.length > 0)
      brands[c.key] = {
        marche: [],
        stati: {
          start,
          guessed: named === null,
          options,
          on: prep.map((s) => s.key),
          votoOf,
          ...(base?.value != null ? { voto: base.value } : {}),
        },
      };
  }
  for (const c of marche) {
    const score = judge(c, c.per100);
    (brands[c.foodId!] ??= { marche: [] }).marche.push({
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

/** The macros a stato moves on 100 g as bought: carbs, fibre, kcal, each its change (Q-330 (a)). */
function moves(per100: Record<string, string>, group: string, s: Stato) {
  const after = applyStati(per100, group, [s]);
  return (["carbs", "fibre", "kcal"] as const).flatMap((f) => {
    const d = Number(after[f]) - Number(per100[f]);
    return Number.isFinite(d) && d !== 0
      ? [{ field: f, by: Math.round(d * 10) / 10 }]
      : [];
  });
}

type Stati = NonNullable<Brands[string]["stati"]>;
type Marca = Brands[string]["marche"][number];
