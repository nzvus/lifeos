/**
 * core/read/request.ts — what a place asks the read door (PAT-114; Q-601 (a), his 19 Dec):
 * MOD-56's own words as one typed request — the types, the fields, the frame, how it is cut,
 * the aggregate, the parts. Parsed as the write door parses a verb's input (PAT-24): a request
 * that does not hold is refused `invalid` and nothing is read.
 */
import * as z from "zod";
import type { IsoDate } from "../engines/time";

/** The whole a measure is read over (MOD-56): days, one day, the ISO week of a day, or a session. */
export type ReadFrame =
  | { from: IsoDate; to: IsoDate }
  | { day: IsoDate }
  | { week: IsoDate }
  /** The span of an activity: the entry with this id and the entries under it. */
  | { session: string };

/** A value per day, ISO week or month, one for the whole frame, or one per thing or per hour. */
export const CUTS = ["day", "week", "month", "frame", "thing", "hour"] as const;

/**
 * What a value is split by, where it adds up (MOD-61; a score criterion's share waits for W-180)
 * — PAT-114's voce · riga · esercizio · pasto, in the code's words (Q-537 (a)): `entry` the voce
 * on the day (a session for its exercises), `meal` the voce that holds the lines, `line` a riga,
 * `exercise` the thing done.
 */
export const PARTS = ["entry", "line", "exercise", "meal"] as const;

/** `share`'s part: the entries of one thing, or of some hours (wrapping past midnight). */
export type SharePart = { item?: string; minutes?: { from: number; to: number } };

/** The E2 engine's aggregates (DT-12, `engines/metrics/metric.ts`): of a field's values… */
const VALUED = ["sum", "mean", "min", "max", "first", "last", "regularity"] as const;
/** …or of the entries themselves, no field read: how many, how spread over the clock. */
const FIELDLESS = ["count", "timeSpread"] as const;
export type ReadAggregate =
  | { type: (typeof VALUED)[number] | (typeof FIELDLESS)[number] }
  | { type: "share"; part: SharePart };

export type ReadRequest = {
  /** The types read together, registry keys (`meal`, or `sleep` and `nap`). */
  types: string[];
  /**
   * A measure each: a number field of the type, a value of its lines' snapshot (× quantity ÷
   * 100 × servings), of its sets (`SET_FIELDS`) or its span (`SPAN_FIELD`, minutes from its
   * start to its end). None for `count` and `timeSpread`.
   */
  fields: string[];
  frame: ReadFrame;
  per: (typeof CUTS)[number];
  aggregate: ReadAggregate;
  /** Only where the measure adds up: a sum by any of them, a count by all but `line`. */
  parts?: (typeof PARTS)[number];
  /** Only the entries whose choice field holds this word: an activity's `category` «study»
   * (slice 6, a goal's measure; DT-12's filters). */
  choice?: { field: string; is: string };
  /** The hour an entry counts in, per hour: its start's, or its end's (a night's wake; slice 6,
   * the hours a thing is usually done, W-133). Its start's when not said. */
  hourBy?: "start" | "end";
};

const day = z.iso.date();
const minute = z.number().int().min(0).max(1439);
const name = (pattern: RegExp) => z.array(z.string().regex(pattern)).max(40);

export const requestSchema: z.ZodType<ReadRequest> = z
  .strictObject({
    types: name(/^[a-z][a-z0-9_]*$/).min(1),
    fields: name(/^[a-z][a-zA-Z0-9]*$/),
    frame: z.union([
      z
        .strictObject({ from: day, to: day })
        .refine((f) => f.from <= f.to, "the frame ends before it starts"),
      z.strictObject({ day }),
      z.strictObject({ week: day }),
      z.strictObject({ session: z.uuid() }),
    ]),
    per: z.enum(CUTS),
    aggregate: z.union([
      z.strictObject({ type: z.enum([...VALUED, ...FIELDLESS]) }),
      z.strictObject({
        type: z.literal("share"),
        part: z.strictObject({
          item: z.uuid().optional(),
          minutes: z.strictObject({ from: minute, to: minute }).optional(),
        }),
      }),
    ]),
    parts: z.enum(PARTS).optional(),
    choice: z
      .strictObject({
        field: z.string().regex(/^[a-z][a-zA-Z0-9]*$/),
        is: z.string().min(1).max(80),
      })
      .optional(),
    hourBy: z.enum(["start", "end"]).optional(),
  })
  .refine(
    (r) => (r.fields.length === 0) === FIELDLESS.includes(r.aggregate.type as never),
    "a field for every aggregate but count and timeSpread, none for those",
  )
  .refine(
    (r) =>
      r.parts === undefined ||
      r.aggregate.type === "sum" ||
      (r.aggregate.type === "count" && r.parts !== "line"),
    "parts only where the measure adds up",
  ) as z.ZodType<ReadRequest>;
