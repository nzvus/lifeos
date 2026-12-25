/**
 * core/band/said.ts — what the band said of a day or a night beside its numbers (W-233, W-256),
 * kept as one text value of its row (`SEAL`): so a day of steps is one entry with its 24 hours,
 * a night one entry with its minutes, and no fact needs a table or a value of its own. It holds
 *   print  of all the band said, `whole`: whether it can still say more (`plan.ts`)
 *   steps  `from` the day's start, `to` the instant the band knows up to, the steps of each hour
 *          from `from` on (null: no minute of that hour reached the file), and the steps `lost`
 *   sleep  its minutes awake, deep, light, REM
 *   vitals `to`
 * A row is the band's when it holds this value: the readers ask for it alone, so a row the band
 * never wrote costs them an empty «{}» (or a null) and no more. Pure, Node-free: read on the
 * phone too.
 */
import * as z from "zod";

/** The value that holds it (declared `internal` in the registry, on no sheet and no box). */
export const SEAL = "bandRead";
/** `entries.source` of a row a device wrote. */
export const DEVICE = "device";
/**
 * MOD-12: a value counted by a device is measured, like a weigh-in (1): the same count read off
 * the wrist and typed is already 1 (BD-40), and under 1 the app would call it an estimate.
 */
export const DEVICE_CONFIDENCE = "1";

export const NIGHT_MINUTES = ["awakeMin", "deepMin", "lightMin", "remMin"] as const;
export type NightMinutes = {
  [K in (typeof NIGHT_MINUTES)[number]]?: number | undefined;
};

/** Seconds of the clock (UTC). */
const instant = z.number().int().nonnegative();
const count = z.number().int().nonnegative();
const minutes = z.number().int().min(0).max(1440).optional();

/** A day's steps by the hour. */
export const hoursSchema = z.strictObject({
  from: instant,
  to: instant,
  hours: z.array(count.nullable()).max(25),
  /** Steps the band counted and the file has no minute of, and where they may have been. */
  lost: z.strictObject({ steps: count, from: instant, to: instant }).optional(),
});
export type Hours = z.infer<typeof hoursSchema>;
export const nightSchema = z.strictObject({
  minutes: z.strictObject({
    awakeMin: minutes,
    deepMin: minutes,
    lightMin: minutes,
    remMin: minutes,
  }),
});
export const vitalsSchema = z.strictObject({ to: instant });
export type More = Hours | z.infer<typeof nightSchema> | z.infer<typeof vitalsSchema>;

/**
 * `by`: which band said it, as a print: of two bands, each row is its own band's. `joined`: when
 * the plan binned this piece of a night (ms), so its bin is told from the user's (`binnedByPlan`).
 */
const sealed = {
  print: z.string(),
  whole: z.boolean(),
  by: z.string().optional(),
  joined: z.number().optional(),
};
const text = z.union([
  hoursSchema.extend(sealed),
  nightSchema.extend(sealed),
  vitalsSchema.extend(sealed),
]);
export type Said = z.infer<typeof text>;

/** The value's text, read; null when there is none or it is not one. */
export function saidIn(value: unknown): Said | null {
  if (typeof value !== "string") return null;
  try {
    const r = text.safeParse(JSON.parse(value));
    return r.success ? r.data : null;
  } catch {
    return null;
  }
}
/** The value of a piece the plan bins at `at`: what the band said, and that instant. */
export const sealJoined = (value: string, at: Date): string =>
  JSON.stringify({ ...saidIn(value), joined: at.getTime() });
/** Whether the bin a row is in is the plan's: taken out and binned by the user, it is theirs. */
export const binnedByPlan = (value: unknown, deletedAt: Date | null): boolean =>
  deletedAt !== null && saidIn(value)?.joined === deletedAt.getTime();
export const hoursIn = (value: unknown): Hours | null => {
  const s = saidIn(value);
  return s && "hours" in s ? s : null;
};
/** The night's minutes as the band gave them; {} when the row is not the band's. */
export const nightIn = (value: unknown): NightMinutes => {
  const s = saidIn(value);
  return s && "minutes" in s ? s.minutes : {};
};
/** Up to when the band knows the day of this row (its steps, its vitals); null: it does not say. */
export const knownTo = (value: unknown): Date | null => {
  const s = saidIn(value);
  return s && "to" in s ? new Date(s.to * 1000) : null;
};
