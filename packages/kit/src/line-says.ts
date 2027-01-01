/**
 * What the lines of a voto and of a macro's kind say when they are tapped (PAT-115; W-154, VIS-113):
 * where a criterion stands against the lines at 40 and 70, what the other voto has there, where a
 * kind stands against its floor, its limit or its good stretch. `valueSaid` with the numbers they are
 * drawn from, as they are written. Late, with what only a tap draws. Pure.
 */
import { F, MET, PART } from "./format";
import { r2 } from "./numbers";
import { valueSaid, type SignRef, type SignSaid } from "./sign-says";
import { SIGNS } from "./sign-words";

const S = SIGNS.line;

/** As written, so a gap is the one the two numbers on the screen make. */
const shownOf = (score: number) => {
  const whole = Math.round(score * 100);
  // just under a line, and drawn so, a round number would stand on it
  const on = [PART, MET].some((l) => score < l / 100 && whole >= l);
  return on ? Math.floor(score * 1000) / 10 : whole;
};

/** A criterion (`k`: its key): its own voto, never its points; the lines its drawing has; the other voto, where it is drawn. */
export function scoreSaid(
  q: { score: number; k?: string },
  {
    name = S.score,
    lines = [PART, MET],
    other,
  }: {
    name?: string;
    lines?: readonly number[];
    other?:
      | { label: string; value: number; scores: Readonly<Record<string, number>> }
      | undefined;
  } = {},
): SignSaid {
  const v = shownOf(q.score);
  const there = q.k === undefined ? undefined : other?.scores[q.k];
  const against: SignRef[] = lines.map((l) => ({
    by: "line",
    name: S.name(F.judge(l).label),
    v: l,
    gap: r2(v - l),
  }));
  // as the drawing: a paler stretch or an edge only where the two differ
  if (other && there !== undefined && Math.abs(there - q.score) > 0.005)
    against.push({
      by: "other",
      name: S.other(other.label, F.n(other.value, 0)),
      v: shownOf(there),
      gap: r2(v - shownOf(there)),
    });
  return valueSaid({
    unit: "",
    done: name,
    parts: [{ state: "done", v }],
    against,
  });
}

/** A macro's kind against the edges of its good stretch, each one a tick on its bar; none, null. */
export function kindSaid(k: {
  name: string;
  /** Its grams. */
  raw: number;
  /** Where its good stretch starts and ends, each null where it has no edge. */
  good?: readonly [number | null, number | null] | null;
  /** Some of the macro is of a kind not known: this is a floor. */
  atLeast?: boolean;
}): SignSaid | null {
  const [lo, hi] = k.good ?? [null, null];
  if (lo === null && hi === null) return null;
  const as = (x: number) => Math.round(x * (x < 100 ? 10 : 1)) / (x < 100 ? 10 : 1);
  const v = as(k.raw);
  const less = (line: number) => r2(v - as(line));
  // of a floor only what more would not change is said: past a limit, past a minimum
  const sure = !k.atLeast || (hi === null ? v >= as(lo!) : v > as(hi));
  const inside = lo !== null && hi !== null && v >= as(lo) && v <= as(hi);
  const gap = inside ? 0 : less(hi === null || (lo !== null && v < as(lo)) ? lo! : hi);
  return valueSaid({
    unit: "g",
    done: k.name,
    parts: [{ state: "done", v }],
    against: [
      {
        by: "norm",
        ...(lo === null
          ? { name: SIGNS.nutrient.limit }
          : hi === null
            ? { name: SIGNS.nutrient.need }
            : {}),
        v: lo !== null && hi !== null ? [lo, hi] : (lo ?? hi),
        ...(sure ? { gap } : {}),
      },
    ],
    ...(k.atLeast ? { atLeast: true } : {}),
  });
}
