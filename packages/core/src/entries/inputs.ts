/**
 * core/entries/inputs.ts — what a voce's verbs take (PAT-24, ADR-0070): the checked entry and
 * line of `check.ts` as schemas, so a command sent as JSON (times as text) runs the same.
 */
import * as z from "zod";
import { isoDay } from "../kinds/recurrence";

/** A time in a command: a Date here, its ISO text once sent (ADR-0070). */
export const time = z.coerce.date();

/** `CheckedLine`: a composite's line with its snapshot per 100 (ADR-0007). */
export const checkedLine = z.object({
  /** The food; null on a converted line whose food was never known. */
  itemId: z.string().nullable(),
  productId: z.string().nullable(),
  /** Its pack, when one was picked (Q-238 (a)); absent on most lines. */
  formatId: z.string().nullable().optional(),
  name: z.string(),
  quantity: z.string(),
  unit: z.string(),
  per100: z.record(z.string(), z.string()),
  /** Where its own numbers come from, by field (`line-sources.ts`); absent on most lines. */
  sources: z.record(z.string(), z.string()).optional(),
});
export type Line = z.infer<typeof checkedLine>;

/** `CheckedEntry`, its state as it is written (the time's judgement made before the door). */
export const checkedEntry = z.object({
  kind: z.string(),
  day: isoDay,
  status: z.enum(["planned", "done", "skipped"]),
  startAt: time.nullable(),
  endAt: time.nullable(),
  note: z.string(),
  values: z.array(
    z.object({
      field: z.string(),
      num: z.string().optional(),
      text: z.string().optional(),
      bool: z.boolean().optional(),
    }),
  ),
  lines: z.array(checkedLine).optional(),
  itemId: z.string().nullable().optional(),
  confidence: z.string().optional(),
  blockId: z.string().optional(),
});

/** A person's day clock (`DayClock`). */
export const dayClock = z.object({ timeZone: z.string(), boundaryMin: z.number() });
