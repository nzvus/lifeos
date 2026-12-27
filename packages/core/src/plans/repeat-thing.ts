/**
 * core/plans/repeat-thing.ts — what an entry is of, and how a thing of the catalog comes back as one
 * (PL-44, PL-40; W-283): a scheda and a percorso walked are the entry's own item; a session of one
 * esercizio with no scheda is of that esercizio, and a run, a session too (TRAIN-37), of the
 * percorso it names (`routeId`). So a repeat holds the thing itself, as a scheda's does, and no
 * entry is stored in a new way. `entry-thing.ts` says the same in SQL. Pure: a screen asks it too.
 */
import type { DayItem } from "../day/timeline";
import { loggedAs } from "../kinds/catalog";
import { kindRegistry } from "../kinds/registry";
import { hasLines, hasParts } from "../kinds/traits";
import type { Block } from "./blocks";
import { comesAlone } from "./repeat-kind";

/** The value of a run that names its percorso (ADR-0060). */
export const RUN_OF = "routeId";

/**
 * How a thing's entry is made: of its lines (a pasto), of the esercizi it holds (a scheda), of itself
 * alone (an esercizio), along it (a percorso).
 */
export type MadeAs = "lines" | "children" | "one" | "along";
/** Those whose entry is not saved as the thing (`savedFrom`): the entry's kind is said here. */
const OWN: Readonly<Record<string, { kind: string; made: MadeAs }>> = {
  exercise: { kind: "session", made: "one" },
  route: { kind: "trip", made: "along" },
};

/** The entry a thing of this catalog makes; null: none. */
export function entryMade(catalog: string): { kind: string; made: MadeAs } | null {
  const saved = loggedAs(catalog);
  return saved ? { kind: saved.kind, made: saved.parts } : (OWN[catalog] ?? null);
}

/** Whether an entry of `kind`, being of this thing, is one that comes back (a run is a session). */
export const comesBackAs = (catalog: string, kind: string) => {
  const its = entryMade(catalog);
  return (
    !!its &&
    its.made !== "lines" &&
    (its.kind === kind || (its.made === "along" && hasParts(kindRegistry().get(kind))))
  );
};

/**
 * Whether the day writes an entry for a blocco of this thing by itself (`write-day.ts`): a percorso
 * only for a repeat (it has its first day); one put in a blocco by hand stays a worked out row.
 */
export const writesItself = (b: Pick<Block, "from">, catalog: string) => {
  const its = entryMade(catalog);
  return !!its && (its.made !== "along" || !!b.from);
};

/** The thing an entry of the day is of; null: none. */
export function thingOf(
  i: Pick<DayItem, "item" | "kind"> & {
    values: DayItem["values"];
    children: readonly Pick<DayItem, "item">[];
  },
): string | null {
  if (i.item || !hasParts(i.kind)) return i.item?.id ?? null;
  const along = i.values[RUN_OF];
  if (typeof along === "string" && along) return along;
  const [one, ...more] = new Set(i.children.flatMap((c) => (c.item ? [c.item.id] : [])));
  return one && !more.length ? one : null;
}

/** Whether «Ripeti» has something to repeat in an entry of the day: `whatOf` (`repeat.ts`). */
export const canRepeat = (i: Parameters<typeof thingOf>[0] & Pick<DayItem, "lines">) =>
  hasLines(i.kind)
    ? i.lines.length > 0
    : comesAlone(i.kind) ||
      ((hasParts(i.kind) || i.kind.key === OWN["route"]!.kind) && !!thingOf(i));

/** A run still planned: ticked done as a walk is, no gym to open; its set is written by the tick. */
export const runToCome = (i: Pick<DayItem, "kind" | "status" | "values">) =>
  hasParts(i.kind) && i.status === "planned" && !!i.values[RUN_OF];
