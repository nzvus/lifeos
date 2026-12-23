/**
 * The day's steps as readings (BD-40, OBJ-09): each reading with an hour is a box on the rail
 * (ATT-159) and says its step from the reading before (ATT-160; his W-20: «mostrarli come
 * incrementi»); the day's burn is said once, on the reading the day's count is read from.
 * The steps come from the signals' engine (MOD-65 `increments`). Pure.
 */
import { bandOf } from "@lifeos/core/band/items";
import type { DayItem } from "@lifeos/core/day";
import { increments } from "@lifeos/core/engines/signals";

type Reading = { id: string; minute: number | null; steps: number | null };
type Entry = {
  id: string;
  minute: number | null;
  status: string;
  kind: { fields: readonly { key: string; running?: boolean | undefined }[] };
  values: DayItem["values"];
};

/** The day's done entries of a running total (the registry's `running` field, MOD-02): its readings. */
export const readingsOf = (items: readonly Entry[]): Reading[] =>
  items.flatMap((i) => {
    const f = i.kind.fields.find((x) => x.running);
    if (!f || i.status !== "done") return [];
    const v = i.values[f.key];
    return [{ id: i.id, minute: i.minute, steps: v == null ? null : Number(v) }];
  });

export function dayReadings(items: readonly Entry[]): {
  /** A placed reading's step from the one before; the day's first has none (it is its count). */
  stepOf: Map<string, number>;
  /** The reading that speaks for the day: the last placed, else the first with no hour, a typed
   * one before a device's (BD-40). */
  last: string | null;
} {
  const readings = readingsOf(items);
  const placed = readings
    .filter((r): r is Reading & { minute: number; steps: number } => {
      return r.minute !== null && r.steps !== null;
    })
    .sort((a, b) => a.minute - b.minute);
  const band = new Set(items.flatMap((i) => (bandOf(i) ? [i.id] : [])));
  const closing = band.size
    ? (readings.find((r) => !band.has(r.id) && r.steps !== null) ??
      readings.find((r) => band.has(r.id)))
    : readings[0];
  // a reading replaced by the next (Q-186) says no step of its own
  const inc = increments(
    placed.map((r) => ({ id: r.id, at: r.minute, amount: r.steps })),
  );
  return {
    stepOf: new Map(inc.slice(1).map((r) => [r.id, r.step])),
    last: placed.at(-1)?.id ?? closing?.id ?? null,
  };
}

/** A reading's step from the one before as one more tile of its box (ATT-160); none: as it was. */
export const withStep = <S, D extends { stats: readonly S[] }>(
  d: D,
  step: S | null,
): D => (step === null ? d : { ...d, stats: [...d.stats, step] });
