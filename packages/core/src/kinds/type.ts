/**
 * core/kinds/type.ts — the registry's one shape (MOD-01; the path's step 3, task 1). Every type of
 * thing is a `Type`; its `form` says which of four it is:
 * - `entry`: logged in time (a meal, a weighing), and `part`: an entry only inside a parent (a
 *   session's exercise) — the keys of a `Kind` (`kind.ts`), its hue as `hue`, its entry mode as
 *   `capture`;
 * - `object`: a thing he reuses (a food, a routine) — the keys of a `CatalogType`
 *   (`catalog-type.ts`);
 * - `signal`: a level over time, typed, measured or derived from entries (VIS-64).
 * The declarations are `entry-types.ts`, `object-types.ts` and `signal-types.ts`, gathered in
 * `types.ts`; `Kind`, `CatalogType` and `Signal` are views read from them until their callers move.
 */
import * as z from "zod";
import { catalogObject } from "./catalog-type";
import { CLASSES, FAMILIES, kindObject } from "./kind";

const entryType = kindObject.omit({ family: true, entry: true, child: true }).extend({
  form: z.enum(["entry", "part"]),
  hue: z.enum(FAMILIES),
  capture: kindObject.shape.entry,
});

const objectType = catalogObject.extend({ form: z.literal("object") });

const signalType = z.object({
  form: z.literal("signal"),
  key: kindObject.shape.key,
  /** His word for it. */
  name: z.string().min(1),
  class: z.enum(CLASSES).nullable(),
  /** Derived from entries (with their keys), typed by him, or read from outside. */
  source: z.union([
    z.object({ derived: z.array(z.string()).readonly() }),
    z.literal("typed"),
    z.literal("read"),
  ]),
  /**
   * Named subsets of its entries, read by an engine that wants one of them (MOD-65: kcal
   * mangiate's `meals` are its meals without the intake).
   */
  parts: z.record(z.string(), z.array(z.string()).readonly()).optional(),
  /** A state of one stretch of the day: its span starts at or after this minute (the night: 18:00). */
  from: z.number().int().min(0).max(1439).optional(),
});

export const typeSchema = z.discriminatedUnion("form", [
  entryType,
  objectType,
  signalType,
]);

export type TypeInput = z.input<typeof typeSchema>;
export type Type = z.output<typeof typeSchema>;
export type EntryTypeInput = z.input<typeof entryType>;
export type EntryType = z.output<typeof entryType>;
export type ObjectTypeInput = z.input<typeof objectType>;
export type ObjectType = z.output<typeof objectType>;
export type SignalType = z.output<typeof signalType>;
