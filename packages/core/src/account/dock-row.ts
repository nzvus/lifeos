/**
 * core/account/dock-row.ts — the dock's rules, pure (PAT-99; his 29 Nov: «il dock va
 * completamente ripensato e deve essere modificabile e personalizzabile»): the dock is what is
 * still worth a tap today — the «assunzioni», the day's steps, the water — each a thing with
 * no fixed place. His list in his order, what he took out, each thing's step; the row the
 * guesses fill; what leaves the row when it is done for the day. `dock.ts` keeps them in his
 * settings.
 */
/** More than this is a list, not a dock. */
export const DOCK_MAX = 8;
/** The «assunzioni» in the row while he pinned fewer: the guesses fill it up to here. */
export const DOCK_ROW = 4;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The two things of the dock that are no «assunzione»: the day's steps, the water. */
export const DOCK_STEPS = "steps";
export const DOCK_WATER = "water";
const NAMED: readonly string[] = [DOCK_STEPS, DOCK_WATER];
const isThing = (x: unknown): x is string =>
  typeof x === "string" && (UUID.test(x) || NAMED.includes(x));

/** Each tap's amount: steps added to the last reading, ml of water. */
export type DockStep = { steps: number; water: 250 | 500 };
/** Q-97 (a): 500 steps a tap until he changes it; the water's smaller glass. */
export const DOCK_STEP: DockStep = { steps: 500, water: 250 };
/** «Qualche centinaio di passi» (his 29 Nov): a step is 100 … 5 000, by hundreds. */
export const STEPS_STEP = { min: 100, max: 5000, by: 100 };

export type Dock = { pins: string[]; off: string[]; step: DockStep };

/** Pure: the dock as his prefs hold it (`readClock`'s row: no read of its own, PRD-31). */
export function dockOf(prefs: unknown): Dock {
  const p = (prefs ?? {}) as Record<string, unknown>;
  return {
    pins: cleanPins(p["dock"]),
    off: cleanPins(p["dockOff"]),
    step: cleanStep(p["dockStep"]),
  };
}

/** Pure: what was stored or sent, as things — once each, at most `DOCK_MAX`. */
export function cleanPins(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter(isThing))].slice(0, DOCK_MAX);
}

/** Pure: the steps as stored or sent; what is not a step falls back to the standard. */
export function cleanStep(raw: unknown): DockStep {
  const r = (typeof raw === "object" && raw !== null ? raw : {}) as Record<
    string,
    unknown
  >;
  const n = Number(r["steps"]);
  const steps =
    Number.isFinite(n) && n >= STEPS_STEP.min && n <= STEPS_STEP.max
      ? Math.round(n / STEPS_STEP.by) * STEPS_STEP.by
      : DOCK_STEP.steps;
  return { steps, water: r["water"] === 500 ? 500 : DOCK_STEP.water };
}

/**
 * Pure: a thing moved one place earlier in his row (the edit's «‹», Q-98 (a)); the first, or a
 * thing that is not in it, leaves the row as it is.
 */
export function dockBack(row: readonly string[], id: string): string[] {
  const i = row.indexOf(id);
  if (i < 1) return [...row];
  return [...row.slice(0, i - 1), row[i]!, row[i - 1]!, ...row.slice(i + 1)];
}

/**
 * Pure: a step one notch down or up (the edit's − and +, Q-98 (a)): the steps by hundreds
 * inside 100 … 5 000, the water between its two glasses. Null at its end: nothing to step to.
 */
export function stepBy(step: DockStep, of: keyof DockStep, dir: -1 | 1): DockStep | null {
  if (of === "water") {
    const water = dir > 0 ? 500 : 250;
    return water === step.water ? null : { ...step, water };
  }
  const steps = step.steps + dir * STEPS_STEP.by;
  return steps < STEPS_STEP.min || steps > STEPS_STEP.max ? null : { ...step, steps };
}

/**
 * Pure: the row. His pins first, in his order, skipping an «assunzione» that is no longer one
 * (archived, deleted); then what he neither pinned nor took out: the guesses until the row
 * holds `DOCK_ROW` «assunzioni», then the steps, then the water — which leads nothing (his 29
 * Nov: «non mi è mai piaciuto il fatto che l'acqua prendesse così tanto spazio e priorità»).
 */
export function dockRow(
  pins: readonly string[],
  guesses: readonly string[],
  known: ReadonlySet<string>,
  off: readonly string[] = [],
): string[] {
  const has = (id: string) => NAMED.includes(id) || known.has(id);
  const mine = pins.filter(has);
  const free = (id: string) => has(id) && !mine.includes(id) && !off.includes(id);
  const intakes = mine.filter((id) => !NAMED.includes(id)).length;
  return [
    ...mine,
    ...guesses.filter(free).slice(0, Math.max(0, DOCK_ROW - intakes)),
    ...NAMED.filter(free),
  ];
}

/**
 * Pure: how many times a day he usually takes each «assunzione» (Q-96 (a); MOD-51's standard:
 * the median of his own days, from 3 up) — over the days he took it, never the days he did not.
 * Under 3 days: once.
 */
export function usualADay(
  days: readonly { itemId: string; n: number }[],
): Map<string, number> {
  const by = new Map<string, number[]>();
  for (const d of days) by.set(d.itemId, [...(by.get(d.itemId) ?? []), d.n]);
  return new Map(
    [...by].map(([id, ns]) => {
      if (ns.length < 3) return [id, 1];
      const s = [...ns].sort((a, b) => a - b);
      const k = s.length >> 1;
      const median = s.length % 2 ? s[k]! : (s[k - 1]! + s[k]!) / 2;
      return [id, Math.max(1, Math.round(median))];
    }),
  );
}

/**
 * Pure: what is still worth a tap (his 29 Nov: «una volta che le prendo andrebbero eliminate dal
 * dock… lo stesso vale per l'acqua… se raggiungo il range, è come una specie di consiglio»). An
 * «assunzione» leaves once taken as many times as he usually takes it in a day; the water once
 * the day's need is drunk (never without a need); the steps stay: a count is never done.
 */
export function dockLeft(
  row: readonly string[],
  day: {
    taken: ReadonlyMap<string, number>;
    usual: ReadonlyMap<string, number>;
    water: { drunk: number; need: number | null } | null;
  },
): string[] {
  return row.filter((id) => {
    if (id === DOCK_STEPS) return true;
    if (id === DOCK_WATER)
      return (
        !!day.water && !(day.water.need !== null && day.water.drunk >= day.water.need)
      );
    return (day.taken.get(id) ?? 0) < (day.usual.get(id) ?? 1);
  });
}
