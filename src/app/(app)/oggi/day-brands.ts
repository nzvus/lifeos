/**
 * The marche and packs of the cibi on a day's righe (Q-238 (a)): each riga's drop-down, each
 * marca judged as its box in the Elenco — the same judge, per 100 kcal (Q-292 (a), PAT-111).
 * Out of `day-page.tsx` (check.py: ≤ 800 lines). Server only.
 */
import "server-only";
import type { Db } from "@/core/db/db";
import { kept } from "@/core/db/kept";
import { readPacks, type Pack } from "@/core/food/catalog";
import { keptNames } from "@/core/food/remove";
import { weighed as asBought, type FoodChoice } from "@/core/food/choices";
import { lineEstimates } from "@/core/food/kinds";
import {
  applyPreps,
  measuredFor,
  ownOver,
  pickKey,
  picksOf,
  known,
  preparationsFor,
  sourceOf,
  startFromName,
  START_FIELD,
  startOf,
  boughtOf,
  prepsFor,
  touches,
  withOwn,
  type Retained,
  type Prep,
} from "@/core/food/states";
import type { Owner } from "@/core/identity/owner";
import type { IsoDate } from "@/core/engines/time";
import { foodScore } from "@/features/day/score";
import type { Brands } from "@/features/day/EntryRow";
import type { MealRefs } from "./elenco/meal-box";

/** The day's voci: the cibi on their righe. */
type DayLines = readonly {
  lines: readonly {
    itemId: string | null;
    productId?: string | null;
    formatId?: string | null;
  }[];
}[];

export async function readDayBrands(
  db: Db,
  owner: Owner,
  date: IsoDate,
  items: DayLines,
  choices: readonly FoodChoice[],
  j: MealRefs,
): Promise<Record<string, Brands[string]>> {
  // not computed again while nothing it reads was written (DT-63): its inputs are the day,
  // the ids on its righe, his cibi and the judge's refs, and what it reads; no clock
  const lines = items.map((i) => ({
    lines: i.lines.map((l) => ({
      itemId: l.itemId,
      productId: l.productId ?? null,
      formatId: l.formatId ?? null,
    })),
  }));
  return kept(db, owner, "dayBrands", { date, lines, choices, j }, () =>
    dayBrandsOf(db, owner, date, lines, choices, j),
  );
}

async function dayBrandsOf(
  db: Db,
  owner: Owner,
  date: IsoDate,
  items: DayLines,
  choices: readonly FoodChoice[],
  j: MealRefs,
): Promise<Record<string, Brands[string]>> {
  const onDay = new Set(items.flatMap((i) => i.lines.flatMap((l) => l.itemId ?? [])));
  const brandChoices = choices.filter(
    (c) => c.productId && c.foodId && onDay.has(c.foodId),
  );
  const packs =
    brandChoices.length > 0
      ? await readPacks(db, owner, date)
      : new Map<string, Pack[]>();
  const brands: Record<string, { marche: Brand[]; stati?: Preps }> = {};
  // each cibo's stati (change 2026-12-04-stato §3b): one builder, the Elenco's cibo box too;
  // each kept by its cibo and the judge (DT-63, task 5d): a riga's grams moved computes its
  // cibo's alone
  const own = choices.filter((c) => !c.productId && onDay.has(c.key));
  const preps = await Promise.all(
    own.map((c) =>
      kept(db, owner, "ciboStati", { c, j }, async () => foodPreps(c, j), 64),
    ),
  );
  own.forEach((c, i) => {
    if (preps[i]) brands[c.key] = { marche: [], stati: preps[i] };
  });
  for (const c of brandChoices) {
    (brands[c.foodId!] ??= { marche: [] }).marche.push({
      id: c.productId!,
      name: c.brand ?? c.name,
      packs: (packs.get(c.productId!) ?? []).map((k) => ({
        id: k.id,
        name: k.name,
        ...(k.cents ? { cents: k.cents } : {}),
        ...(k.size ? { size: k.size } : {}),
      })),
    });
  }
  // a riga's own marca or confezione he archived or deleted since (MOD-20, Q-463 (M1)): the day
  // keeps its name, on that riga only (`gone`); read only when a riga names one no choice has
  const live = new Set(
    Object.values(brands).flatMap((b) =>
      b.marche.flatMap((m) => [m.id, ...m.packs.map((k) => k.id)]),
    ),
  );
  const named = items.flatMap((i) =>
    i.lines.flatMap((l) => (l.itemId && l.productId ? [l] : [])),
  );
  const missing = named.flatMap((l) =>
    [l.productId!, l.formatId].filter((x): x is string => !!x && !live.has(x)),
  );
  if (missing.length === 0) return brands;
  const names = await keptNames(db, owner, [...new Set(missing)]);
  for (const l of named) {
    const pName = names.get(l.productId!);
    const fName = l.formatId ? names.get(l.formatId) : undefined;
    if (pName === undefined && fName === undefined) continue;
    const b = (brands[l.itemId!] ??= { marche: [] });
    let m = b.marche.find((x) => x.id === l.productId);
    if (!m) {
      if (pName === undefined) continue;
      m = { id: l.productId!, name: pName, packs: [], gone: true };
      b.marche.push(m);
    }
    if (l.formatId && fName !== undefined && !m.packs.some((k) => k.id === l.formatId))
      m.packs = [...m.packs, { id: l.formatId, name: fName, gone: true }];
  }
  return brands;
}

/** A cibo judged after some stati: the label's values and its estimated micros (W-83 (1)). */
export function stateJudge(j: MealRefs) {
  return (c: FoodChoice, per100: Record<string, string>, preps: readonly Prep[] = []) => {
    const est0 = lineEstimates({ itemId: c.foodId, productId: c.productId }, j.estimates);
    const group = c.drawing?.["group"];
    // a stato changes the values the voto reads: the label's and the estimated micros (W-83 (1))
    const est = est0 && preps.length ? applyPreps(est0, group, preps, per100) : est0;
    return foodScore(
      asBought({ ...c, per100: applyPreps(per100, group, preps) }),
      est,
      j.targets,
      j.micros,
      est?.["group"],
      j.weights,
      j.valueRef,
    );
  };
}

/**
 * A cibo's stati (change 2026-12-04-stato §3b): its start guessed from the name, else «crudo»;
 * the stati its gruppo and start take, each with what it changes and the voto of every pick —
 * a riga's on the day, the cibo's own box in the Elenco (Q-336 (a)). Null: none apply.
 */
export function foodPreps(c: FoodChoice, j: MealRefs): Preps | null {
  const judge = stateJudge(j);
  const group = c.drawing?.["group"];
  // his own on the cibo (W-141 M2), else its name's, else «crudo»
  const set = c.drawing?.[START_FIELD];
  const named = startFromName(c.name);
  const start = startOf(c.name, set);
  // the preparazione (peel, bone: FD-09's share, W-83 (2)) first, then the cotture; each with the
  // voto it leaves (W-83 (1)) — the share alone is judged as today (FD-09 applies it already)
  const prep = preparationsFor(group, c.edible ? Number(c.edible) : null);
  // its own factors over its gruppo's (Q-331 (a))
  // … and a study's for this very food under them (Q-449 (a)); only his are underlined
  const own = ownOver(measuredFor(c.name, group, start), c.own);
  const every = [...prep, ...(group ? withOwn(prepsFor(group, start), group, own) : [])];
  // only what some pick reaches: no keeping on a cibo no cottura cooks (Q-416 (a), W-141 D2)
  const reached = new Set(
    picksOf(every, start)
      .flat()
      .map((s) => s.key),
  );
  const all = every.filter((s) => reached.has(s.key));
  // no gruppo (a barcode's cibo, W-165): no stato is known for it — the row says what is missing
  if (all.length === 0 && group) return null;
  const options = all.map((s) => ({
    key: s.key,
    group: s.group,
    from: s.from,
    ...(s.refuse ? { refuse: s.refuse } : {}),
    // his own factors marked: the cibo's box underlines them (Q-336 (a))
    touches: touches(s, group!).map((t) =>
      (t.field === "resistant"
        ? c.own?.[s.key]?.rs
        : c.own?.[s.key]?.kept[t.field as Retained]) !== undefined
        ? { ...t, own: true as const }
        : t,
    ),
    // what the resistant starch moves, per 100 g as bought (his note on Q-330: «anche calorie»)
    ...(s.rsShare?.[group!] !== undefined ? { moves: moves(c.per100, group!, s) } : {}),
    source: sourceOf(s, group),
    // no source has a number for its gruppo (Q-416 (a)): it changes nothing
    ...(group && !known(s, group) ? { nodata: true as const } : {}),
    // turned off for this cibo, in the Elenco (W-141 M3)
    ...(c.own?.[s.key]?.off ? { hidden: true as const } : {}),
  }));
  // the voto of every pick the chain allows (stato §22): a tile shows the voto the cibo has after
  // its tap, the whole pick judged; the share is judged as today (FD-09 applies it already)
  const scoreOf: Record<string, number> = {};
  for (const pick of picksOf(all, start)) {
    const v = judge(
      c,
      c.per100,
      pick.filter((s) => s.share === undefined),
    )?.value;
    if (v != null) scoreOf[pickKey(pick.map((s) => s.key))] = v;
  }
  // the cibo's own box reads each stato alone (a lens, Q-336 (a)): its voto too, also where the
  // chain needs a cottura first (In frigo on raw Patate: the label as if cooked, §27) — one look
  // for every tile (W-94)
  for (const s of all) {
    const k = pickKey([s.key]);
    if (scoreOf[k] !== undefined || s.share !== undefined) continue;
    const v = judge(c, c.per100, [s])?.value;
    if (v != null) scoreOf[k] = v;
  }
  const base = judge(c, c.per100);
  return {
    start,
    bought: boughtOf(c.name, set),
    guessed: named === null && !set,
    ...(group ? {} : { noGroup: true as const }),
    options,
    on: prep.map((s) => s.key),
    scoreOf: scoreOf,
    ...(base?.value != null ? { voto: base.value } : {}),
  };
}

/** The macros a stato moves on 100 g as bought: carbs, fibre, kcal, each its change (Q-330 (a)). */
function moves(per100: Record<string, string>, group: string, s: Prep) {
  const after = applyPreps(per100, group, [s]);
  return (["carbs", "fibre", "kcal"] as const).flatMap((f) => {
    const d = Number(after[f]) - Number(per100[f]);
    return Number.isFinite(d) && d !== 0
      ? [{ field: f, by: Math.round(d * 10) / 10 }]
      : [];
  });
}

type Preps = NonNullable<Brands[string]["stati"]>;
type Brand = Brands[string]["marche"][number];
