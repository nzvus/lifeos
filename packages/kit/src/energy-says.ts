/**
 * What the day's energy says when it is tapped (PAT-115; W-284 (5), W-267): the eaten, the spent, the
 * hours and a level through the day, each one call of `valueSaid` with the numbers its drawing has
 * (`energyGeo`, `byNow`), rounded as it writes them. Late, with what only a tap draws. Pure.
 */
import type { DayHoursData, DayLane, WaterLane } from "./DayHours";
import { byNow, valueAt, waterAt } from "./day-hours";
import { energyGeo, type EnergyData } from "./energy";
import { F } from "./format";
import { ten } from "./numbers";
import {
  capital,
  refSaid,
  valueSaid,
  type SignRef,
  type SignSaid,
  type SignValue,
} from "./sign-says";
import { SIGNS } from "./sign-words";

const S = SIGNS.energy;
type Part = SignValue["parts"][number];

/** The day's minute; before every hour on a day to come, after every hour on one that is over. */
const clockOf = (e: EnergyData, now: number | null) =>
  now ?? (e.ahead ? -Infinity : Infinity);

/** A plan by its hour: to come, or gone with nobody marking it. One with no hour waits for the day's end. */
const planState = (m: number | null | undefined, clock: number): "planned" | "late" =>
  (m ?? Infinity) <= clock ? "late" : "planned";

/** What is eaten, planned and planned with its hour gone, in whole kcal that add up to the bar's. */
function eatenSums(e: EnergyData, clock: number) {
  const sum = (of: "done" | "planned" | "late") =>
    e.pasti.reduce(
      (a, p) => a + ((p.planned ? planState(p.m, clock) : "done") === of ? p.kcal : 0),
      0,
    );
  // the running sum is rounded, not each: the parts then add up to the bar's own number (each
  // held under the next: added in another order, a float's last digit may tip a half)
  const all = Math.round(energyGeo(e).logged);
  const gone = Math.min(all, Math.round(sum("done") + sum("late")));
  const done = Math.min(gone, Math.round(sum("done")));
  return { done, late: gone - done, planned: all - gone };
}

const some = (state: Part["state"], v: number): Part[] => (v > 0 ? [{ state, v }] : []);

/** The whole day's use as the spent bar writes it. */
const useOf = (e: EnergyData, name: string): SignRef[] =>
  e.spend ? [{ by: "worked", name, v: ten(e.spend.end), sd: ten(e.spend.sd) }] : [];

/** What the eaten is held against: the use with its gap, the goal's own stretch, the target. */
function againstOf(e: EnergyData): [use: SignRef[], goal: SignRef[]] {
  const use = useOf(e, S.use).map((r) => ({ ...r, gap: energyGeo(e).gap }));
  const goal: SignRef[] = [];
  if (e.spend && e.range)
    goal.push({
      by: "worked",
      name: S.way,
      v: [ten(e.spend.end + e.range[0]), ten(e.spend.end + e.range[1])],
    });
  if (e.target !== null)
    goal.push({
      name: S.target,
      v: Math.round(e.target),
      // the person's own: «scelto da te»; else what it was worked out from, or that it is not known
      ...(e.whose === "own"
        ? { by: "goal" }
        : { by: "worked", from: S.whose[e.whose ?? "unknown"] }),
    });
  return [use, goal];
}

/**
 * The balance: how far from the use, then the signs of its small scale. What is eaten is the bar's to
 * say, under it (rule 03); of a day said roughly the same as the bar's.
 */
export function balanceSaid(e: EnergyData, now: number | null): SignSaid {
  const { gap } = energyGeo(e);
  const [[use], goal] = againstOf(e);
  if (!use || e.said) return eatenSaid(e, now);
  const { late, planned } = eatenSums(e, clockOf(e, now));
  const n = (v: number) => F.n(v, 0);
  const facts = [
    n(Number(use.v)) + " ±" + n(use.sd ?? 0),
    ...goal.map((r) => refSaid(r, n)),
    ...(late + planned > 0 ? [S.counts(n(late + planned))] : []),
  ];
  return {
    title:
      gap === 0 ? S.even : SIGNS.gap(F.num(Math.abs(gap), "kcal"), gap > 0) + " " + S.use,
    text: facts.map((s, i) => (i ? capital(s) : s)).join(". ") + ".",
  };
}

/** «Mangiato»: its parts, against the use, the goal's own stretch and the target. */
export function eatenSaid(e: EnergyData, now: number | null): SignSaid {
  const g = energyGeo(e);
  const { done, planned, late } = eatenSums(e, clockOf(e, now));
  const plans = [...some("late", late), ...some("planned", planned)];
  const parts: Part[] = [
    // nothing eaten is said only where nothing else is
    ...(done > 0 || !plans.length ? [{ state: "done" as const, v: done }] : []),
    ...plans,
  ];
  return valueSaid({
    unit: "kcal",
    done: S.eaten,
    parts,
    total: Math.round(g.logged),
    ...(e.said ? { rough: [e.said.low, e.said.high] as const } : {}),
    against: againstOf(e).flat(),
    going: now !== null,
  });
}

/** «Consumato»: spent by now, a session still to do, the rest expected, and how sure it all is. */
export function spentSaid(e: EnergyData, now: number | null): SignSaid | null {
  const sp = e.spend;
  if (!sp) return null;
  const clock = clockOf(e, now);
  const total = ten(sp.end);
  const session = ten(e.parts.reduce((a, p) => a + (p.planned ? p.kcal : 0), 0));
  const rest = Math.max(0, total - session);
  // by now as the bar's line of now has it; the whole of it on a day over, none of it on one to come
  const done = now === null ? (e.ahead ? 0 : rest) : Math.min(rest, ten(sp.sofar ?? 0));
  return valueSaid({
    unit: "kcal",
    done: S.spent,
    parts: [
      ...some("done", done),
      ...some(planState(null, clock), session),
      ...some("expected", rest - done),
    ],
    total,
    sd: ten(sp.sd),
    going: now !== null,
  });
}

/** The hours: the balance by now, what is still planned, and the use the day is to end with. */
export function hoursSaid(d: DayHoursData, e: EnergyData): SignSaid {
  // with no «now», or hours never said (BD-46), the chart has no balance of its own
  if (d.now === null || e.said) return eatenSaid(e, d.now);
  const at = byNow(d, d.now);
  const { planned, late } = eatenSums(e, d.now);
  return valueSaid({
    unit: "kcal",
    done: S.eaten,
    parts: [{ state: "done", v: Math.round(at.eaten) }],
    then: [...some("late", late), ...some("planned", planned)],
    against: [
      { by: "worked", name: S.useByNow, v: ten(at.spent), gap: at.gap },
      ...useOf(e, S.useAtEnd),
    ],
    going: true,
  });
}

/** A level through the day against the line it should be under (caffeine's): now, or at the day's end. */
export function levelSaid(
  l: NonNullable<DayLane["level"]>,
  d: Pick<DayHoursData, "now" | "to">,
): SignSaid | null {
  if (!l.says) return null;
  const { unit, mark } = l.says;
  return valueSaid({
    unit,
    done: d.now === null ? l.says.end : l.says.now,
    parts: [{ state: "done", v: Math.round(valueAt(l.pts, d.now ?? d.to)) }],
    against: [{ by: "norm", name: mark, v: l.mark }],
  });
}

/** The day's water (W-269 (1)): had by now against what is due by now, then what is planned, by its hour. */
export function waterSaid(
  w: WaterLane,
  d: Pick<DayHoursData, "from" | "now" | "to">,
): SignSaid {
  const W = SIGNS.water;
  const end = waterAt(w, d.to);
  const need = { by: "worked" as const, v: valueAt(w.due, d.to), sd: w.sd };
  if (d.now === null)
    return valueSaid({
      unit: "l",
      done: W.end,
      parts: [{ state: "done", v: end.had }, ...some("late", end.plan)],
      total: end.had + end.plan,
      against: [{ ...need, name: W.need, gap: end.had - need.v }],
    });
  const at = waterAt(w, d.now);
  const due = valueAt(w.due, d.now);
  return valueSaid({
    unit: "l",
    done: W.now,
    parts: [{ state: "done", v: at.had }],
    then: [...some("late", at.plan), ...some("planned", end.plan - at.plan)],
    against: [
      { by: "worked", name: W.needNow, v: due, gap: at.had - due },
      { ...need, name: W.needEnd },
    ],
    going: true,
  });
}
