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
  eatenWith,
  hasLineStati,
  keepingKeys,
  keepingNext,
  keepingOn,
  lineStati,
  pickKey,
  picksOf,
  preparazioniFor,
  startFromName,
  statiFor,
  touches,
  withOwn,
  STATO_PREFIX,
  type KeepRiga,
  type Retained,
  type Stato,
} from "@/core/food/states";
import type { DayItem } from "@/core/day/timeline";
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
  const judge = stateJudge(j);
  const brands: Record<
    string,
    { marche: Marca[]; stati?: Stati; score?: NonNullable<Brands[string]["score"]> }
  > = {};
  // each cibo's stati (change 2026-12-04-stato §3b): one builder, the Elenco's cibo box too
  for (const c of choices) {
    if (c.productId || !onDay.has(c.key)) continue;
    const stati = ciboStati(c, j);
    // its own voto, for the «Nessuna marca» tile of its righe (W-146: every choice its voto)
    const own = judge(c, c.per100);
    if (stati || own)
      brands[c.key] = {
        marche: [],
        ...(stati ? { stati } : {}),
        ...(own ? { score: own } : {}),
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

/** A cibo judged after some stati: the label's values and its estimated micros (W-83 (1)). */
export function stateJudge(j: MealRefs) {
  return (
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
}

/**
 * A cibo's stati (change 2026-12-04-stato §3b): its start guessed from the name, else «crudo»;
 * the stati its gruppo and start take, each with what it changes and the voto of every pick —
 * a riga's on the day, the cibo's own box in the Elenco (Q-336 (a)). Null: none apply.
 */
export function ciboStati(c: FoodChoice, j: MealRefs): Stati | null {
  const judge = stateJudge(j);
  const group = c.drawing?.["group"];
  const named = startFromName(c.name);
  const start = named ?? "crudo";
  // the preparazione (peel, bone: FD-09's share, W-83 (2)) first, then the cotture; each with the
  // voto it leaves (W-83 (1)) — the share alone is judged as today (FD-09 applies it already)
  const prep = preparazioniFor(group, c.edible ? Number(c.edible) : null);
  // its own factors over its gruppo's (Q-331 (a))
  const all = [...prep, ...(group ? withOwn(statiFor(group, start), group, c.own) : [])];
  if (all.length === 0) return null;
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
    source: s.source,
  }));
  // the voto of every pick the chain allows (stato §22): a tile shows the voto the cibo has after
  // its tap, the whole pick judged; the share is judged as today (FD-09 applies it already)
  const votoOf: Record<string, number> = {};
  for (const pick of picksOf(all, start)) {
    const v = judge(
      c,
      c.per100,
      pick.filter((s) => s.share === undefined),
    )?.value;
    if (v != null) votoOf[pickKey(pick.map((s) => s.key))] = v;
  }
  // the cibo's own box reads each stato alone (a lens, Q-336 (a)): its voto too, also where the
  // chain needs a cottura first (In frigo on raw Patate: the label as if cooked, §27) — one look
  // for every tile (W-94)
  for (const s of all) {
    const k = pickKey([s.key]);
    if (votoOf[k] !== undefined || s.share !== undefined) continue;
    const v = judge(c, c.per100, [s])?.value;
    if (v != null) votoOf[k] = v;
  }
  const base = judge(c, c.per100);
  return {
    start,
    guessed: named === null,
    options,
    on: prep.map((s) => s.key),
    votoOf,
    ...(base?.value != null ? { voto: base.value } : {}),
  };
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

/**
 * A pasto's voto after a tap on each of its keeping stati (stato §29, his 4 Dec «uniformali»: its
 * tiles carry a voto as a riga's do): each riga the tap reaches (`keepingNext`) is read again as
 * eaten after its new pick — its snapshot scaled by what the pick changes on its cibo, its stati
 * said — and the pasto is judged by `score`. Undefined: no keeping stato on it.
 */
export function keepingVoti(
  i: DayItem,
  choices: readonly FoodChoice[],
  score: (i: DayItem) => number | undefined,
): Record<string, number> | undefined {
  const of = (key: string) => choices.find((x) => x.key === key);
  const rows = i.lines.flatMap((l) => {
    const c = l.itemId
      ? of(l.productId ? l.itemId + ":" + l.productId : l.itemId)
      : undefined;
    const cibo = c?.foodId ? of(c.foodId) : undefined;
    if (!c || !cibo) return [];
    const group = c.drawing?.["group"] ?? cibo.drawing?.["group"];
    const start = startFromName(cibo.name) ?? "crudo";
    const edible = c.edible ?? null;
    const prep = preparazioniFor(group, edible ? Number(edible) : null);
    const options = [
      ...prep,
      ...(group ? withOwn(statiFor(group, start), group, cibo.own) : []),
    ];
    const on = hasLineStati(l.values) ? lineStati(l.values) : prep.map((s) => s.key);
    const info = { group, edible, start, own: cibo.own };
    return [{ l, c, info, riga: { options, start, on } satisfies KeepRiga }];
  });
  const keys = keepingKeys(rows.map((r) => r.riga));
  if (keys.length === 0) return undefined;
  const out: Record<string, number> = {};
  for (const k of keys) {
    // on: the pasto as it is, as a riga's tile on shows its pick (stato §22)
    if (
      keepingOn(
        rows.map((r) => r.riga),
        k.key,
      )
    ) {
      const v = score(i);
      if (v !== undefined) out[k.key] = v;
      continue;
    }
    const next = keepingNext(
      rows.map((r) => r.riga),
      k.key,
    );
    const moved = new Map(
      rows.flatMap((r, n) => {
        const pick = next[n];
        if (!pick) return [];
        const was = eatenWith(r.c.per100, r.info, r.riga.on);
        const now = eatenWith(r.c.per100, r.info, pick);
        return was && now ? [[r.l.id, rescaled(r.l.values, was, now)] as const] : [];
      }),
    );
    const v = score({
      ...i,
      lines: i.lines.map((l) =>
        moved.has(l.id) ? { ...l, values: moved.get(l.id)! } : l,
      ),
    });
    if (v !== undefined) out[k.key] = v;
  }
  return out;
}

/** A riga's snapshot after a new pick: each number scaled by what the pick changes, its stati said. */
function rescaled(
  values: Readonly<Record<string, string>>,
  was: Readonly<Record<string, string>>,
  now: Readonly<Record<string, string>>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [f, v] of Object.entries(values)) {
    if (f.startsWith(STATO_PREFIX)) continue;
    const a = Number(was[f]);
    const b = Number(now[f]);
    out[f] =
      Number.isFinite(a) && Number.isFinite(b) && a !== 0
        ? String((Number(v) * b) / a)
        : v;
  }
  for (const [f, v] of Object.entries(now)) if (f.startsWith(STATO_PREFIX)) out[f] = v;
  return out;
}

/** A pasto's row field (`keepVoti`) when it has keeping stati; none for anything else. */
export function keepVotiOf(
  i: DayItem | null | false,
  choices: readonly FoodChoice[],
  score: (i: DayItem) => { value?: number | null } | undefined,
): { keepVoti?: Record<string, number> } {
  const v = i ? keepingVoti(i, choices, (x) => score(x)?.value ?? undefined) : undefined;
  return v ? { keepVoti: v } : {};
}
