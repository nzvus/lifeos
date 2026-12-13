/**
 * One side at a time (TR-13, Q-350 (a)): a serie is stored as two rows, sx then dx, at
 * consecutive positions, each with its own clock; every read of what he did folds the pair back
 * into one serie, so volume, voto, records and the cube count it once. Pure.
 */

/** What a stored row needs to be paired; the numbers are read only when the row has them. */
export type SideRow = {
  position: number;
  side?: "left" | "right" | null | undefined;
  warmup: boolean;
};

/** A serie as read: a pair carries its two rows as stored, sx first. */
export type RepSet<T> = T & { sides?: readonly [T, T] };

const lower = (a: unknown, b: unknown): unknown =>
  typeof a === "number" && typeof b === "number" ? Math.min(a, b) : (a ?? b);

/** Is `b` the dx row of the serie `a` begins? Sx then dx, the next position, the same kind. */
export const isPair = (a: SideRow, b: SideRow | undefined): boolean =>
  !!b &&
  a.side === "left" &&
  b.side === "right" &&
  b.position === a.position + 1 &&
  a.warmup === b.warmup;

/**
 * Rows of one esercizio → its serie in order. A pair reads as one serie at sx's position: the
 * reps (or seconds) both sides reached — the lower of the two —, sx's load, the RIR said after
 * the pair, from sx's start to dx's end, no side. A row with no twin (a serie of both sides
 * together, an imported side on its own) stays as it is.
 */
export function pairSides<T extends SideRow>(rows: readonly T[]): RepSet<T>[] {
  const sorted = [...rows].sort((a, b) => a.position - b.position);
  const out: RepSet<T>[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const a = sorted[i]!;
    const b = sorted[i + 1];
    if (!b || !isPair(a, b)) {
      out.push(a);
      continue;
    }
    const one: Record<string, unknown> = { ...a, side: null, sides: [a, b] };
    const [ra, rb] = [a, b] as unknown as Record<string, unknown>[];
    for (const k of ["reps", "durationS"]) if (k in a) one[k] = lower(ra![k], rb![k]);
    if ("rir" in a) one.rir = rb!.rir ?? ra!.rir;
    if ("endedAt" in a) one.endedAt = rb!.endedAt ?? ra!.endedAt;
    out.push(one as RepSet<T>);
    i++;
  }
  return out;
}

/** The position a new serie takes after these: past a pair's dx row too. */
export const nextPosition = (
  series: readonly { position: number; sides?: unknown }[],
): number => series.reduce((m, s) => Math.max(m, s.position + (s.sides ? 2 : 1)), 0);
