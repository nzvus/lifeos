/**
 * The day's entries as Today's rows (V-01): each one's face, its score, its grown tiles and its
 * details — moved out of `day-page.tsx` as a function of data alone (DT-63, change
 * 2026-12-13-send-changed task 5e), so the page keeps them by their inputs: nothing written
 * in the minute, none is computed again. Every row reads the whole day (its portion, its
 * moment, the night), so a write to the day computes them all, as before.
 */
import { F } from "@lifeos/kit";
import type { WeightBook } from "@lifeos/core/account/weights";
import type { DayItem, FoodTargets, readMicroTargets } from "@lifeos/core/day";
import type { IsoDate } from "@lifeos/core/engines/time";
import { plateOf } from "@lifeos/core/food/dish-weight";
import type { KeepsLonger } from "@lifeos/core/food/keeps-longer";
import { momentOf } from "@lifeos/core/food/moment";
import { mealPortion } from "@lifeos/core/food/portion-day";
import type { readUsualShares } from "@lifeos/core/food/portion-read";
import { common } from "@/i18n/common";
import { keepsLongerSaid } from "@/i18n/judgements";
import { isStepsKind } from "@lifeos/core/energy/read";
import { hasParts } from "@lifeos/core/kinds/traits";
import { runToCome } from "@lifeos/core/plans/repeat-thing";
import { withWhy } from "./elenco/meal-box";
import { burnText, type rowBurns, type tuneOf } from "@/features/day/burn";
import {
  intakeDose,
  withCompounds,
  type CompoundContext,
} from "@/features/day/compounds";
import { entryAdvised, type dayAnchors } from "@/features/day/advised";
import { details, hasDetails } from "@/features/day/details";
import { weightOn } from "@/features/day/day-score";
import { fromTag } from "@/features/day/from-tag";
import { mealL0 } from "@/features/day/nutrients";
import { isRunning, present, servingsOf } from "@/features/day/present";
import { dayReadings, withStep } from "@/features/day/readings";
import {
  lineScores,
  mealScore,
  mealUnscored,
  nightWordsOf,
  sleepGrown,
  sleepScore,
  weighGrown,
  weighScore,
  type ScoreContext,
} from "@/features/day/score";
import { repeatRow } from "@/features/day/repeat-row";
import { sessionGrown, type Grown } from "@/features/day/session-grown";
import type { readSessionViews } from "@/features/training/session-score";
import { entryFace } from "@/features/day/entry-face";
import { rowValue } from "@/features/day/entry-grown";
import { deviceTiles, openedOf } from "@/features/day/band-row";
import { entryGrownOf, type EntryGrownData } from "@/features/day/entry-grown-read";
import type { DayPlan } from "@lifeos/core/plans";

/** A meal's score on its box, when it has one (exactOptionalPropertyTypes: no `score: undefined`). */
const mealWhy = <S extends { parts: { key?: string; why?: string }[] }>(
  s: S | null | undefined,
) => (s ? withWhy(s) : undefined);
const withScore = <T>(s: T | undefined) => (s === undefined ? {} : { score: s });

/** What the rows read: the day and what the page read for it, data only (no function). */
type RowsIn = {
  date: IsoDate;
  items: readonly DayItem[];
  series: readonly { day: IsoDate; kg: number }[];
  targets: FoodTargets | null;
  usual: Awaited<ReturnType<typeof readUsualShares>>;
  nowMinute: number | null;
  kinds: ReadonlyMap<string, Record<string, string>>;
  micros: Awaited<ReturnType<typeof readMicroTargets>>;
  /** The person's line of low risk for alcohol, g a day (FD-65). */
  alcoholLine: number;
  sctx: ScoreContext;
  /** The compounds' context with its zone. */
  ctx: CompoundContext;
  burns: ReturnType<typeof rowBurns> | null;
  tune: ReturnType<typeof tuneOf>;
  cycles: DayPlan["cycles"] | undefined;
  sessionViews: Awaited<ReturnType<typeof readSessionViews>>;
  grown: EntryGrownData;
  weights: WeightBook | undefined;
  valueRef: number | undefined;
  /** Its pasti that keep longer than his own like them, by id, each with why (W-268). */
  longer: Readonly<Record<string, KeepsLonger>>;
  /** The day's anchors for «the advised» hours (wake, tonight's bed, its sessions). */
  anchors: ReturnType<typeof dayAnchors>;
};

export function dayRows(p: RowsIn, pick: readonly DayItem[]) {
  const {
    date,
    items,
    series,
    targets,
    usual,
    nowMinute,
    kinds,
    micros,
    sctx,
    ctx,
    burns,
    tune,
    sessionViews,
    weights,
    valueRef,
    longer,
  } = p;
  const { stepOf, last: lastReading } = dayReadings(items);
  // An entry with no builder of its own grows its level-0 number by its ORCA row (PAT-108).
  const rowGrownOf = entryGrownOf(p.grown);
  const row = (i: DayItem) => {
    // its ranges in its day and their score (FD-55): the chevrons and «porzione» read the same
    const kg = weightOn(series, date);
    const mp = mealPortion(i, items, targets, kg, usual, nowMinute);
    // an estimate is the meal's box from its first tap: what is not known is asked for where it
    // will stand, never drawn as 0 or judged (FOOD-41; recipe-rough, S2)
    const l0 = mealL0(i, targets, kinds, kg, micros, mp, p.alcoholLine);
    // Its foods with amounts, kcal and cost: a meal shows them behind its «Cibi» door.
    const made = stepOf.get(i.id);
    // a reading's step from the one before, a tile in its box (ATT-160)
    const step = {
      key: "step",
      label: common.slots.step!,
      value: "+" + F.num(made ?? 0, ""),
    };
    const d = withStep(details(i), made === undefined ? null : step);
    const shown = {
      ...withCompounds(present(i), i, ctx),
      // A night in pieces: its box speaks for the whole night.
      ...(nightWordsOf(i, items, sctx) ?? {}),
    };
    // the day's steps burn once, on the reading the day's count is read from (BD-40)
    const steps = i.id === lastReading ? "steps" : "";
    const burn = burnText(burns?.get(isStepsKind(i.kind.key) ? steps : i.id), tune);
    const from = fromTag(i, p.cycles, date);
    // An intake's dose (§273) or a weigh-in (§277) is its instrument: its words live in it,
    // not as pills or meta; only a planned's ritmo tag stays.
    const own: Grown | null =
      intakeDose(i, ctx) ??
      weighGrown(i, sctx) ??
      sleepGrown(i, items, sctx) ??
      sessionGrown(
        i,
        sessionViews.get(i.id)?.cube,
        sessionViews.get(i.id)?.trend,
        sessionViews.get(i.id)?.minutes,
      );
    // a builder of its own says its burn in its panel; a row-grown entry in its row's (ATT-98)
    const dose: Grown | null = own ?? rowGrownOf(i, burn);
    const meal = mealWhy(
      mealScore(
        i,
        targets,
        kinds,
        micros,
        mp?.score,
        weights,
        valueRef,
        momentOf(i, items),
      ),
    );
    const keeps = longer[i.id];
    // the band's hours or phases, for the open row (BD-40, BD-44)
    const band = openedOf(i, items, sctx);
    const plate = plateOf(i);
    const unscored = meal
      ? undefined
      : mealUnscored(i, targets, kinds, micros, mp?.score, weights, valueRef);
    return {
      // no sentence, no pill: every fact a tile or in its panel (PAT-108, `voceFace`)
      ...entryFace(shown, { own: l0 !== null, dose, head: rowValue(i) }),
      ...withScore(
        // the criteria carry «Come valutiamo»'s words, as in the Library (his §251; PAT-105)
        (meal && keeps ? { ...meal, says: keepsLongerSaid(keeps) } : meal) ??
          weighScore(i, items, sctx) ??
          sleepScore(i, items, sctx) ??
          sessionViews.get(i.id)?.score ??
          undefined,
      ),
      ...(unscored ? { unscored } : {}),
      l0,
      // each ingredient row its food's small score (Q-184 (a), VIS-43)
      ...(l0
        ? { lineScores: lineScores(i, kinds, targets, micros, weights, valueRef) }
        : {}),
      details: hasDetails(d) ? d : null,
      servings: servingsOf(i),
      ...(plate ? { plate } : {}),
      grown: dose?.at ?? null,
      cube: dose?.cube ?? null,
      // a session done, in corso or of the day's routine: the gym's own pieces, its set
      // changed where they show (W-129 (23), (24): one look in every state)
      ...(sessionViews.get(i.id)
        ? {
            serie: sessionViews.get(i.id)!.serie,
            pauses: sessionViews.get(i.id)!.pauses,
          }
        : {}),
      trend: dose?.trend ?? null,
      grownFacts: [...(dose?.facts ?? []), ...deviceTiles(i)],
      ...(band ? { band } : {}),
      id: i.id,
      status: i.status,
      running: isRunning(i),
      // where a planned comes from: the first tile of its action row (PAT-97, Q-180)
      origin: from,
      ...repeatRow(i),
      type: i.kind.key,
      session: hasParts(i.kind) && !runToCome(i),
      advised: entryAdvised(i, p.anchors, kinds, ctx.timeZone ?? "Europe/Rome"),
    };
  };
  return pick.map(row);
}
