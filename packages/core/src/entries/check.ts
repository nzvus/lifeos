/**
 * core/entries/check.ts — an entry typed by hand, checked against its kind
 * (concepts §2: the same rules for a built-in and a user's own kind). Pure:
 * the form's strings in, the rows to write or one error code per field out.
 *
 * - Numbers accept a decimal comma ("75,6") and are kept exact (strings).
 * - A number, integer, duration or scale goes to `num`; a choice, text or
 *   time to `text`; a boolean to `bool`. A `ref` needs a catalog picker:
 *   not entered here yet.
 * - Times are minutes of the logical day (`DayMin`); an interval needs its
 *   start, and its end after it. `day` stays the day the person chose.
 */
import type { DayClock, IsoDate } from "../engines/time";
import { instantAt, logicalDay } from "../engines/time";
import type { Field, Kind } from "../kinds";

export type EntryInput = {
  day: IsoDate;
  status: "done" | "planned";
  /** Minute of the logical day; null when untimed. */
  startMin: number | null;
  endMin: number | null;
  /** Field key → the form's raw value ("" = not given). */
  values: Record<string, string>;
  note: string;
  /** Planned for a part of the day: an interval too then has no start, none is made up (PRD-22). */
  forPart?: boolean;
  /** A reminder (PL-44): what it must have is still to be measured, and is asked when it is done. */
  asks?: boolean;
};

type FieldError =
  | "required"
  | "number"
  | "integer"
  | "min"
  | "max"
  | "choice"
  | "too_long"
  | "unsupported";
export type EntryErrors = Partial<
  Record<string, FieldError | "start_required" | "end_before_start">
>;

type EntryValue = {
  field: string;
  num?: string;
  text?: string;
  bool?: boolean;
};
/** A line of a composite entry (a meal's food) with its snapshot per 100 (ADR-0007). */
export type CheckedLine = {
  /** The food; null on a converted line whose food was never known. */
  itemId: string | null;
  productId: string | null;
  /** Its pack, when one was picked (Q-238 (a)); absent on most lines. */
  formatId?: string | null;
  name: string;
  quantity: string;
  unit: string;
  per100: Record<string, string>;
  /** Where its own numbers come from, by field (`line-sources.ts`); absent on most lines. */
  sources?: Record<string, string> | undefined;
};

export type CheckedEntry = {
  kind: string;
  day: IsoDate;
  status: EntryInput["status"];
  startAt: Date | null;
  endAt: Date | null;
  note: string;
  values: EntryValue[];
  /** A composite kind's lines (core/food for a meal); none for the others. */
  lines?: CheckedLine[];
  /** The catalog item it is "of" (a meal's recipe); an edit leaves it when undefined. */
  itemId?: string | null;
  /** Below 1 for an estimate (0.60, as v1's estimated meals); typed entries are 1. */
  confidence?: string;
  /** Written from a blocco as a planned (PL-40): its source is «template». */
  blockId?: string;
};

const TEXT_MAX = 500;
export const NOTE_MAX = 2000;
/** The `num` column keeps 4 decimals: more would be rounded silently. */
const NUMBER = /^-?\d+(\.\d{1,4})?$/;

/** Kinds this generic sheet can enter: no lines, no children, no catalog item to pick. */
export function enterable(kind: Kind): boolean {
  return (
    kind.entry !== "specialised" &&
    !kind.child &&
    kind.composite === undefined &&
    !NEEDS_ITEM.has(kind.key)
  );
}
/** What a place may offer to enter: enterable and not put away (MOD-02, Q-85 (a)). */
export const offered = (kind: Kind): boolean => enterable(kind) && !kind.away;
/** A purchase or a stock count is of a pantry item: entered from Pantry. */
const NEEDS_ITEM = new Set(["purchase", "stock_count"]);

function checkField(
  f: Field,
  raw: string,
): { error: FieldError } | { value: EntryValue } | null {
  const v = raw.trim();
  if (v === "") return f.required ? { error: "required" } : null;
  switch (f.type) {
    case "number":
    case "integer":
    case "duration":
    case "scale": {
      const n = v.replace(",", ".");
      if (!NUMBER.test(n)) return { error: "number" };
      const x = Number(n);
      if ((f.type === "integer" || f.type === "scale") && !Number.isInteger(x))
        return { error: "integer" };
      const min = f.type === "scale" ? 1 : f.min;
      const max = f.type === "scale" ? f.scale : f.max;
      if (min !== undefined && x < min) return { error: "min" };
      if (max !== undefined && x > max) return { error: "max" };
      return { value: { field: f.key, num: n } };
    }
    case "boolean":
      if (v !== "true" && v !== "false") return { error: "choice" };
      return { value: { field: f.key, bool: v === "true" } };
    case "choice":
      if (!f.choices!.includes(v)) return { error: "choice" };
      return { value: { field: f.key, text: v } };
    case "text":
    case "time":
    case "date":
      if (v.length > TEXT_MAX) return { error: "too_long" };
      return { value: { field: f.key, text: v } };
    case "ref":
    case "recurrence": // a blocco's «ogni quanto» (PL-20), never an entry's
      return { error: "unsupported" };
  }
}

export function checkEntry(
  kind: Kind,
  input: EntryInput,
  clock: DayClock,
  /** Now, for MOD-15: a «fatto» on a day to come is planned, with or without a time. */
  now: Date = new Date(),
): { ok: true; entry: CheckedEntry } | { ok: false; errors: EntryErrors } {
  const errors: EntryErrors = {};
  const values: EntryValue[] = [];
  for (const f of kind.fields) {
    const r = checkField(f, input.values[f.key] ?? "");
    if (r === null) continue;
    if ("error" in r) {
      if (!(input.asks && r.error === "required")) errors[f.key] = r.error;
    } else values.push(r.value);
  }
  const interval = kind.shape === "interval";
  if (interval && input.startMin === null && !input.forPart)
    errors["start"] = "start_required";
  if (
    interval &&
    input.startMin !== null &&
    input.endMin !== null &&
    input.endMin <= input.startMin
  )
    errors["end"] = "end_before_start";
  if (input.note.length > NOTE_MAX) errors["note"] = "too_long";
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const at = (m: number | null) => (m === null ? null : instantAt(input.day, m, clock));
  return {
    ok: true,
    entry: {
      kind: kind.key,
      day: input.day,
      // MOD-15, the day's half (the time's is `statusAt` on write): nothing on a day after
      // today has happened yet, even with no time (his «non solo giorno», 15 Nov).
      status:
        input.status === "done" && input.day > logicalDay(now, clock)
          ? "planned"
          : input.status,
      startAt: at(input.startMin),
      endAt: interval ? at(input.endMin) : null,
      note: input.note.trim(),
      values,
    },
  };
}
