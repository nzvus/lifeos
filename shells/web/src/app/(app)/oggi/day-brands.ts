/**
 * The brands and packs of the foods on a day's lines (Q-238 (a)): each line's drop-down, each
 * brand judged as its box in the Library — the same judge, per 100 kcal (Q-292 (a), PAT-111).
 * Out of `day-page.tsx` (check.py: ≤ 800 lines). Read by the server's page and the device.
 */
import type { Db } from "@lifeos/core/db/db";
import { kept } from "@lifeos/core/db/kept";
import { readPacks, type Pack } from "@lifeos/core/food/catalog";
import { keptNames } from "@lifeos/core/food/remove";
import {
  isOffered,
  weighed as asBought,
  type FoodChoice,
} from "@lifeos/core/food/choices";
import { lineEstimates } from "@lifeos/core/food/kinds";
import {
  applyPreps,
  measuredFor,
  ownOver,
  pickKey,
  picksOf,
  known,
  linePreps,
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
} from "@lifeos/core/food/states";
import type { Owner } from "@lifeos/core/identity/owner";
import type { IsoDate } from "@lifeos/core/engines/time";
import { foodScore } from "@/features/day/score";
import { brandScores, picksByFood } from "./brand-scores";
import type { Brands } from "@/features/day/EntryRow";
import type { MealRefs } from "./elenco/meal-box";

/** The day's entries: the foods on their lines. */
type DayLines = readonly {
  lines: readonly {
    itemId: string | null;
    productId?: string | null;
    formatId?: string | null;
    /** Its preps (`linePreps`): the brands' scores are said after them. */
    stati?: readonly string[];
    values?: Readonly<Record<string, string>>;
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
  // the ids on its lines, his foods and the judge's refs, and what it reads; no clock
  const lines = items.map((i) => ({
    lines: i.lines.map((l) => ({
      itemId: l.itemId,
      productId: l.productId ?? null,
      formatId: l.formatId ?? null,
      stati: linePreps(l.values ?? {}),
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
    (c) => c.productId && c.foodId && onDay.has(c.foodId) && isOffered(c),
  );
  const packs =
    brandChoices.length > 0
      ? await readPacks(db, owner, date)
      : new Map<string, Pack[]>();
  const brands: Record<string, { marche: Brand[]; stati?: Preps }> = {};
  // each food's preps (change 2026-12-04-stato §3b): one builder, the Library's food box too;
  // each kept by its food and the judge (DT-63, task 5d): a line's grams moved computes its
  // food's alone
  const own = choices.filter((c) => !c.productId && onDay.has(c.key) && isOffered(c));
  const preps = await Promise.all(
    own.map((c) =>
      kept(db, owner, "ciboStati", { c, j }, async () => foodPreps(c, j), 64),
    ),
  );
  own.forEach((c, i) => {
    if (preps[i]) brands[c.key] = { marche: [], stati: preps[i] };
  });
  // each brand's chip under a line: its kcal and macros, the score the line would have (W-214)
  const by = new Map(choices.map((c) => [c.key, c]));
  const picks = picksByFood(
    items.flatMap((i) =>
      i.lines.flatMap((l) => (l.itemId ? [{ food: l.itemId, stati: l.stati }] : [])),
    ),
  );
  for (const c of brandChoices) {
    (brands[c.foodId!] ??= { marche: [] }).marche.push({
      id: c.productId!,
      name: c.brand ?? c.name,
      values: Object.fromEntries(
        CHIP_VALUES.flatMap((k) =>
          c.per100[k] === undefined ? [] : [[k, Number(c.per100[k])]],
        ),
      ),
      scores: brandScores(c.key, by, j, picks.get(c.foodId!) ?? []),
      packs: (packs.get(c.productId!) ?? []).map((k) => ({
        id: k.id,
        name: k.name,
        ...(k.cents ? { cents: k.cents } : {}),
        ...(k.size ? { size: k.size } : {}),
      })),
    });
  }
  // a line's own brand or confezione he archived or deleted since (MOD-20, Q-463 (M1)): the day
  // keeps its name, on that line only (`gone`); read only when a line names one no choice has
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

/** The label values a brand's chip draws (`brandFace`). */
const CHIP_VALUES = ["kcal", "protein", "carbs", "fat", "fibre"] as const;

type Texts = Record<string, string>;
const ownEstimates = (c: FoodChoice, j: MealRefs) =>
  lineEstimates({ itemId: c.foodId, productId: c.productId }, j.estimates);

/** What the score reads of a food after some preps: the label's values and the estimated micros. */
function prepped(
  c: FoodChoice,
  est0: Texts | undefined,
  per100: Texts,
  preps: readonly Prep[] = [],
) {
  const group = c.drawing?.["group"];
  return {
    // a prep changes the values the score reads: the label's and the estimated micros (W-83 (1))
    est: est0 && preps.length ? applyPreps(est0, group, preps, per100) : est0,
    per100: asBought({ ...c, per100: applyPreps(per100, group, preps) }),
  };
}
const judged = ({ est, per100 }: ReturnType<typeof prepped>, j: MealRefs) =>
  foodScore(per100, est, j.targets, j.micros, est?.["group"], j.weights, j.valueRef);

/** A food judged after some preps: the label's values and its estimated micros (W-83 (1)). */
function stateJudge(j: MealRefs) {
  return (c: FoodChoice, per100: Texts, preps: readonly Prep[] = []) =>
    judged(prepped(c, ownEstimates(c, j), per100, preps), j);
}

/** What a food's name and group say it can go through, nothing judged. */
function prepsBy(c: FoodChoice) {
  const group = c.drawing?.["group"];
  // his own on the food (W-141 M2), else its name's, else «crudo»
  const set = c.drawing?.[START_FIELD];
  const start = startOf(c.name, set);
  // the preparazione (peel, bone: FD-09's share, W-83 (2)) first, then the cookings; each with the
  // score it leaves (W-83 (1)) — the share alone is judged as today (FD-09 applies it already)
  const prep = preparationsFor(group, c.edible ? Number(c.edible) : null);
  // its own factors over its group's (Q-331 (a))
  // … and a study's for this very food under them (Q-449 (a)); only his are underlined
  const own = ownOver(measuredFor(c.name, group, start), c.own);
  const every = [...prep, ...(group ? withOwn(prepsFor(group, start), group, own) : [])];
  // only what some pick reaches: no keeping on a food no cottura cooks (Q-416 (a), W-141 D2)
  const reached = new Set(
    picksOf(every, start)
      .flat()
      .map((s) => s.key),
  );
  return { group, set, start, prep, all: every.filter((s) => reached.has(s.key)) };
}

/** Its box has a row of preps: said by the list, so the box keeps its place while it reads. */
export function hasPreps(c: FoodChoice): boolean {
  const { group, all } = prepsBy(c);
  return all.length > 0 || !group;
}

/**
 * A food's preps (change 2026-12-04-stato §3b): its start guessed from the name, else «crudo»;
 * the preps its group and start take, each with what it changes and the score of every pick —
 * a line's on the day, the food's own box in the Library (Q-336 (a)). Null: none apply.
 */
export function foodPreps(c: FoodChoice, j: MealRefs): Preps | null {
  const est0 = ownEstimates(c, j);
  let had = prepsMade.get(c);
  if (had?.est0 !== est0 || !had)
    prepsMade.set(c, (had = { est0, of: prepsOf(c, est0) }));
  if (had.of === null) return null;
  const { said, picks, alone, base } = had.of;
  // the score of every pick the chain allows (stato §22): a tile shows the score the food has after
  // its tap, the whole pick judged; the share is judged as today (FD-09 applies it already)
  const scoreOf: Record<string, number> = {};
  for (const [k, after] of picks) {
    const v = judged(after, j)?.value;
    if (v != null) scoreOf[k] = v;
  }
  // the food's own box reads each prep alone (a lens, Q-336 (a)): its score too, also where the
  // chain needs a cottura first (In fridge on raw Potatoes: the label as if cooked, §27) — one look
  // for every tile (W-94)
  for (const [k, after] of alone) {
    if (scoreOf[k] !== undefined) continue;
    const v = judged(after, j)?.value;
    if (v != null) scoreOf[k] = v;
  }
  const own = judged(base, j)?.value;
  return { ...said, scoreOf, ...(own != null ? { voto: own } : {}) };
}

/**
 * A food's preps less their scores, by the food and its estimates: they are the same whatever the
 * day's targets, so another day only judges them (W-237 A1). Held on `kept`'s own ground (P3): a
 * choice is an input of the pieces it is in, not changed after one took it.
 */
const prepsMade = new WeakMap<
  FoodChoice,
  { est0: Texts | undefined; of: ReturnType<typeof prepsOf> }
>();

function prepsOf(c: FoodChoice, est0: Texts | undefined) {
  const after = (preps: readonly Prep[]) => {
    const a = prepped(c, est0, c.per100, preps);
    // made here: its text is then made once too (`frozen-text.ts`)
    if (a.est && a.est !== est0) Object.freeze(a.est);
    return a;
  };
  const { group, set, start, prep, all } = prepsBy(c);
  const named = startFromName(c.name);
  // no group (a barcode's food, W-165): no prep is known for it — the row says what is missing
  if (all.length === 0 && group) return null;
  const options = all.map((s) => ({
    key: s.key,
    group: s.group,
    from: s.from,
    ...(s.refuse ? { refuse: s.refuse } : {}),
    // his own factors marked: the food's box underlines them (Q-336 (a))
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
    // no source has a number for its group (Q-416 (a)): it changes nothing
    ...(group && !known(s, group) ? { nodata: true as const } : {}),
    // turned off for this food, in the Library (W-141 M3)
    ...(c.own?.[s.key]?.off ? { hidden: true as const } : {}),
  }));
  return {
    said: {
      start,
      bought: boughtOf(c.name, set),
      guessed: named === null && !set,
      ...(group ? {} : { noGroup: true as const }),
      options,
      on: prep.map((s) => s.key),
    },
    picks: picksOf(all, start).map(
      (pick) =>
        [
          pickKey(pick.map((s) => s.key)),
          after(pick.filter((s) => s.share === undefined)),
        ] as const,
    ),
    alone: all
      .filter((s) => s.share === undefined)
      .map((s) => [pickKey([s.key]), after([s])] as const),
    base: after([]),
  };
}

/** The macros a prep moves on 100 g as bought: carbs, fibre, kcal, each its change (Q-330 (a)). */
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
