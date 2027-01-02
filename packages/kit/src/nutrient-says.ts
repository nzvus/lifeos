/**
 * What a vitamin's or a mineral's bar and a macro's ring say when they are tapped (PAT-115; W-284
 * (5)): what is in, what is planned, against the need, the limit or the advised range, and the week's
 * mean: `valueSaid` with the numbers they are drawn from, written as they write them. Where no sign
 * is drawn there is nothing to say: null. Late, with what only a tap draws. Pure.
 */
import { F } from "./format";
import type { Ring } from "./macro-rings";
import { LIMIT_WORD } from "./macro-rings";
import { microNum, saltNum, type SkyBar } from "./micro-sky";
import { NAME } from "./nutrient-rows";
import { r2 } from "./numbers";
import { valueSaid, type SignRef, type SignSaid, type SignValue } from "./sign-says";
import { SIGNS } from "./sign-words";

const S = SIGNS.nutrient;

/** A value less its line, both as written; not under a line where the value is only a floor. */
const gapTo = (v: number, line: number, floor: boolean) => {
  const gap = r2(v - line);
  return floor && gap < 0 ? {} : { gap };
};
/** The same against a band: less its nearer end, 0 inside it. */
const gapIn = (v: number, [lo, hi]: readonly [number, number], floor: boolean) =>
  v >= lo && v <= hi ? { gap: 0 } : gapTo(v, v < lo ? lo : hi, floor);

const partsOf = (v: number | null, planned: number): SignValue["parts"] =>
  planned > 0
    ? [...(v ? [{ state: "done" as const, v }] : []), { state: "planned", v: planned }]
    : [{ state: "done", v }];

/** A bar of the micros; `kept`: what its preps keep of it, in %. */
export function microSaid(b: SkyBar, day: boolean, kept?: number): SignSaid | null {
  const { raw } = b;
  // in a food a bar is its share of the need and no more: it has a sign only where one of these is
  if (!day && !b.unknown && !raw.atLeast && raw.planned <= 0 && !kept && !raw.says)
    return null;
  const num = b.key === "salt" ? saltNum : (v: number) => microNum(v, raw.unit);
  const salt = b.key === "salt";
  // as written, so the gap is the one the two numbers on the screen make
  const as = (v: number) => {
    const d = salt ? (v < 1 ? 100 : 10) : v < 10 ? 10 : 1;
    return Math.round(v * d) / d;
  };
  const all = as(raw.v + raw.planned);
  const judged = day && !b.unknown;
  const against: SignRef[] = [
    ...(kept && !b.unknown
      ? [{ by: "worked" as const, name: S.before, v: raw.v / (kept / 100) }]
      : []),
    ...(raw.t
      ? [
          {
            // no amount of alcohol is advised: its line is a limit and no more (FD-65)
            by: b.key === "alcohol" ? ("line" as const) : ("norm" as const),
            name: b.limit ? S.limit : S.need,
            v: raw.t,
            ...(judged && !raw.byMean ? gapTo(all, as(raw.t), raw.atLeast) : {}),
          },
        ]
      : []),
    ...(raw.zone ? [{ by: "norm" as const, v: raw.zone }] : []),
    ...(raw.mean === undefined
      ? []
      : [{ by: "mean" as const, name: S.week(raw.meanDays), v: raw.mean }]),
  ];
  const said = valueSaid({
    unit: raw.unit,
    num,
    done: /^[A-Z]\d*$/.test(b.name) ? S.vitamin(b.name) : b.name,
    parts: partsOf(b.unknown ? null : raw.v, raw.planned),
    total: all,
    against,
    atLeast: raw.atLeast && !b.unknown,
  });
  return raw.says ? { ...said, text: said.text + " " + raw.says } : said;
}

/** A macro's ring; `others`: what the rest of its whole holds, judged with it and not drawn. */
export function ringSaid(r: Ring, others = 0): SignSaid | null {
  const mean = r.limit?.mean;
  if (!r.unknown && !r.atLeast && r.lo === null && r.ahead <= 0 && mean === undefined)
    return null;
  // whole grams, as the ring writes them; the parts add up to its number
  const all = Math.round(r.v);
  const done = Math.min(all, Math.round(r.v - r.ahead));
  const lo = r.lo === null ? null : Math.round(r.lo);
  const hi = r.hi === null ? null : Math.round(r.hi);
  const judged = !r.unknown && others <= 0;
  const band: SignRef[] =
    lo === null
      ? []
      : hi === null
        ? [
            {
              by: "norm",
              name: S.least,
              v: lo,
              ...(judged ? gapTo(all, lo, r.atLeast) : {}),
            },
          ]
        : [
            {
              by: "norm",
              v: [lo, hi],
              ...(judged ? gapIn(all, [lo, hi], r.atLeast) : {}),
            },
          ];
  const said = valueSaid({
    unit: "g",
    done: NAME[r.key],
    parts: partsOf(r.unknown ? null : done, r.unknown ? 0 : all - done),
    total: all,
    against: [
      ...band,
      ...(mean === undefined
        ? []
        : [
            {
              by: "mean" as const,
              name: LIMIT_WORD[r.limit!.key] + ", " + S.week(r.limit!.meanDays),
              v: mean,
            },
          ]),
    ],
    atLeast: r.atLeast && !r.unknown,
  });
  return judged && r.far !== undefined && r.v > r.far
    ? { ...said, text: said.text + " " + S.littleUse(F.num(Math.round(r.far), "g")) }
    : said;
}
