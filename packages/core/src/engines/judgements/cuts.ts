/**
 * E7 — a criterion cut by its parts (MOD-61, W-180; the study of 22 Dec, its slice 4): the numbers
 * of the voto's bar, no look. `score()` gives each criterion what it gave and what it lost, in
 * points of 100; a criterion whose model declares a cut (`PartDef.cuts`) gives them by part too:
 *   mean   the criterion is the mean of its parts' grades: a part's stretch is its count of
 *          grades over all, and it gives and loses its own points
 *   share  one grade from a total: a part gives its share of the total; what is lost is the
 *          criterion's own (the last step — a band, a cap, a ramp — belongs to no part)
 *   none   drawn whole: a minimum, a product, steps, a ratio, another voto, one number alone
 * Exact numbers here, unrounded (DT-10); `writtenScore` rounds them so that they still add up.
 * The amounts come from the rows the caller has read (PAT-114): nothing is read here.
 */

/** What a criterion can be cut by. */
export type CutBy =
  "line" | "nutrient" | "meal" | "exercise" | "entry" | "drink" | "day" | "answer";
export type CutKind = "mean" | "share";

/** A criterion's parts as its scorer read them. */
export type Cut =
  | {
      by: CutBy;
      kind: "mean";
      /** Each part's grades, 0–1 (an esercizio has one a pausa); a part with none is left out. */
      parts: readonly { key: string; grades: readonly number[] }[];
    }
  | {
      by: CutBy;
      kind: "share";
      /** Each part's share of the total, adding up to 1 (`sharesOf`); none when the total is 0. */
      parts: readonly { key: string; share: number }[];
    };

/** A part's piece of its criterion, in points of 100. */
export type Piece = {
  key: string;
  /** Its share of the criterion's stretch (mean) or of its total (share), 0–1. */
  share: number;
  given: number;
  /** What it lost; absent for a share: the loss is the criterion's own. */
  lost?: number;
};

/** Amounts as shares of their total; none when the total is nothing. */
export const sharesOf = (xs: readonly number[]): number[] => {
  const t = xs.reduce((a, b) => a + b, 0);
  return t > 0 ? xs.map((x) => x / t) : [];
};

/** A share cut from amounts; no parts when they add up to nothing. */
export const shareCut = (
  by: CutBy,
  parts: readonly { key: string; amount: number }[],
): Cut => ({
  by,
  kind: "share",
  parts: sharesOf(parts.map((p) => p.amount)).map((share, i) => ({
    key: parts[i]!.key,
    share,
  })),
});

/** The grade of a mean cut: the mean of all its parts' grades; null with none. */
export const gradeOf = (cut: Cut & { kind: "mean" }): number | null => {
  const xs = cut.parts.flatMap((p) => p.grades);
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
};

/** The pieces of a criterion of `weight` (0–1) graded `grade`; a cut that is not its grade's is an error. */
export function piecesOf(cut: Cut, weight: number, grade: number): Piece[] {
  if (cut.parts.length === 0) return [];
  if (cut.kind === "share") {
    const sum = cut.parts.reduce((a, p) => a + p.share, 0);
    if (Math.abs(sum - 1) > 1e-9) throw new RangeError(`shares add up to ${sum}, not 1`);
    return cut.parts.map((p) => ({
      key: p.key,
      share: p.share,
      given: weight * grade * p.share * 100,
    }));
  }
  const mean = gradeOf(cut);
  if (mean === null) return [];
  if (Math.abs(mean - grade) > 1e-9)
    throw new RangeError(`the parts' mean is ${mean}, the criterion ${grade}`);
  const n = cut.parts.reduce((a, p) => a + p.grades.length, 0);
  return cut.parts
    .filter((p) => p.grades.length > 0)
    .map((p) => {
      const share = p.grades.length / n;
      const given = (weight * 100 * p.grades.reduce((a, b) => a + b, 0)) / n;
      return { key: p.key, share, given, lost: weight * 100 * share - given };
    });
}

/**
 * Whole numbers that add up to `total` (within one of the sum): each is its own rounded down, and
 * the points left go to the largest remainders. A zero stays zero; none is off by a point or more.
 */
export function roundedTo(xs: readonly number[], total: number): number[] {
  // a float's dust is not a remainder
  const clean = xs.map((x) => Math.round(x * 1e9) / 1e9);
  const out = clean.map(Math.floor);
  const left = total - out.reduce((a, b) => a + b, 0);
  const order = clean
    .map((x, i) => ({ i, rest: x - Math.floor(x) }))
    .sort((a, b) => b.rest - a.rest || a.i - b.i);
  for (const { i } of order.slice(0, Math.max(0, left))) out[i]! += 1;
  return out;
}

export type WrittenScore = {
  value: number;
  parts: {
    key: string;
    /** Points of 100: given + lost. */
    weight: number;
    given: number;
    lost: number;
    pieces?: { key: string; given: number; lost?: number }[];
  }[];
};

/**
 * A score's numbers as they are written, whole points: the given add up to the voto, the lost to
 * 100 less it, each criterion's pieces to the criterion. Null when there is no voto.
 */
export function writtenScore(s: {
  value: number | null;
  parts: readonly { key: string; given: number; lost: number; pieces?: Piece[] }[];
}): WrittenScore | null {
  if (s.value === null) return null;
  const given = roundedTo(
    s.parts.map((p) => p.given),
    s.value,
  );
  const lost = roundedTo(
    s.parts.map((p) => p.lost),
    100 - s.value,
  );
  return {
    value: s.value,
    parts: s.parts.map((p, i) => {
      const g = given[i]!;
      const l = lost[i]!;
      if (!p.pieces) return { key: p.key, weight: g + l, given: g, lost: l };
      const gs = roundedTo(
        p.pieces.map((x) => x.given),
        g,
      );
      const ls = p.pieces.every((x) => x.lost !== undefined)
        ? roundedTo(
            p.pieces.map((x) => x.lost!),
            l,
          )
        : null;
      return {
        key: p.key,
        weight: g + l,
        given: g,
        lost: l,
        pieces: p.pieces.map((x, j) => ({
          key: x.key,
          given: gs[j]!,
          ...(ls ? { lost: ls[j]! } : {}),
        })),
      };
    }),
  };
}
