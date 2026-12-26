/**
 * The Box's plan (Deliver ③; PAT-30, VIS-40, `round-1.md` D1): what one card of a thing shows at
 * each level, for every entry, object and the goal, read from `docs/spec/orca/attributes.md`
 * (its Level column) and kept equal to it by `box.test.ts`. Level 0 is the closed head (after the
 * icon and the name, which every Box has), level 1 the Box open in place, level 2 its page. Each
 * slot names the instrument that draws it (MOD-58, VIS-102). Pure; the values come from the place
 * that holds the data, the drawing from the kit.
 *
 * A type with no rows in the table (no data of his yet, PRD-02) has an empty plan: icon and name
 * closed, its fields as rows when open (PAT-30, PAT-13); an entry still has what every entry has.
 */
import { INSTRUMENT_OF, type Instrument } from "./readings";
import { kindRegistry, type Question } from "../../kinds";
import type { Level } from "./view";

type BoxSlot = {
  /** Its row in `orca/attributes.md`. */
  att: string;
  /** The code's name for it: the field's key, or the computed value's. */
  key: string;
  level: Level;
  question: Question;
  /** Set only when many members turn the question's instrument into cells (VIS-102). */
  cells?: true;
  /** The registry field it is, `type.field`; none when computed. */
  field?: string;
  /** Every field the row names, when it names several (ATT-28: three conditions). */
  fields?: string[];
};

/** The key the goal's plan goes by: it has no registry type (OBJ-58, a reference). */
export const GOAL = "goal";
/** The key of what every entry has (OBJ-79, his «yc» 27 Nov): the shared Box head's plan. */
export const ENTRY = "voce";

type Row = [
  att: string,
  key: string,
  level: Level,
  question: Question,
  extra?: "cells" | string,
];
const s = (rows: Row[]): BoxSlot[] =>
  rows.map(([att, key, level, question, extra]) => ({
    att,
    key,
    level,
    question,
    ...(extra === "cells" ? { cells: true as const } : extra ? named(extra) : {}),
  }));
/** A row's Field cell: one field, or several with `, ` (the first is its key's). */
const named = (cell: string) => {
  const fields = cell.split(", ");
  return fields.length > 1 ? { field: fields[0]!, fields } : { field: cell };
};

/** By registry key (`eslint/type-keys.json`), in the table's order. */
export const BOX_PLAN: Record<string, BoxSlot[]> = {
  meal: s([
    ["ATT-01", "role", 0, "name", "meal.role"],
    ["ATT-02", "time", 0, "rhythm"],
    ["ATT-03", "kcal", 0, "reach"],
    ["ATT-04", "macros", 0, "reach"],
    ["ATT-05", "score", 0, "verdict"],
    ["ATT-06", "lines", 1, "composition"],
    ["ATT-07", "limits", 1, "reach"],
    ["ATT-08", "servings", 1, "name", "meal.servings"],
    ["ATT-11", "cost", 2, "source"],
    ["ATT-12", "sources", 2, "source"],
    ["ATT-96", "compound", 1, "reach"],
    ["ATT-145", "micros", 1, "reach", "cells"],
  ]),
  intake: s([
    ["ATT-13", "dose", 0, "reach"],
    ["ATT-14", "taken", 0, "yes/no"],
    ["ATT-63", "doseName", 0, "name"],
    ["ATT-64", "compound", 1, "reach"],
    ["ATT-66", "servings", 1, "name", "intake.servings"],
    ["ATT-155", "cost", 1, "name"],
  ]),
  batch: s([
    ["ATT-69", "portions", 0, "name", "batch.portions"],
    ["ATT-70", "lines", 1, "composition"],
    ["ATT-158", "cost", 1, "name"],
  ]),
  water: s([
    ["ATT-15", "ml", 0, "reach", "water.ml"],
    ["ATT-16", "time", 0, "rhythm"],
    ["ATT-105", "score", 0, "verdict"],
    ["ATT-108", "week", 1, "reach", "cells"],
    ["ATT-148", "drinks", 1, "composition"],
  ]),
  session: s([
    ["ATT-17", "durationMin", 0, "rhythm", "session.durationMin"],
    ["ATT-18", "score", 0, "verdict"],
    ["ATT-19", "exercises", 1, "composition"],
    ["ATT-20", "readiness", 1, "name"],
    ["ATT-97", "burn", 0, "reach"],
    ["ATT-99", "sets", 0, "reach"],
    ["ATT-100", "tonnage", 1, "reach"],
    ["ATT-101", "done", 0, "yes/no"],
  ]),
  trip: s([
    ["ATT-78", "mode", 0, "name", "trip.mode"],
    ["ATT-79", "distanceKm", 0, "reach", "trip.distanceKm"],
    ["ATT-80", "walkingM", 1, "name", "trip.walkingM"],
    ["ATT-102", "duration", 0, "rhythm"],
  ]),
  steps: s([
    ["ATT-25", "steps", 0, "reach", "steps.steps"],
    ["ATT-26", "onFeetH", 1, "name", "steps.onFeetH"],
    ["ATT-81", "walkingMin", 1, "name", "steps.walkingMin"],
    ["ATT-82", "level", 1, "name", "steps.level"],
    ["ATT-98", "burn", 0, "reach"],
    ["ATT-159", "time", 0, "rhythm"],
    ["ATT-160", "step", 1, "name"],
  ]),
  weigh_in: s([
    ["ATT-27", "weightKg", 0, "trend", "weigh_in.weightKg"],
    [
      "ATT-28",
      "conditions",
      1,
      "name",
      "weigh_in.fasted, weigh_in.afterToilet, weigh_in.afterTraining",
    ],
    ["ATT-29", "waistCm", 1, "trend", "weigh_in.waistCm"],
    ["ATT-103", "toGoal", 0, "reach"],
    ["ATT-106", "score", 0, "verdict"],
  ]),
  sleep: s([
    ["ATT-30", "night", 0, "rhythm"],
    ["ATT-31", "hours", 0, "reach"],
    ["ATT-32", "regularity", 1, "spread"],
    ["ATT-33", "quality", 1, "name", "sleep.quality"],
    ["ATT-104", "awake", 1, "reach"],
    ["ATT-107", "score", 0, "verdict"],
  ]),
  checkin: s([
    ["ATT-34", "mood", 0, "trend", "checkin.mood"],
    ["ATT-83", "moment", 1, "name", "checkin.moment"],
  ]),
  food: s([
    ["ATT-61", "kcal100", 0, "reach"],
    ["ATT-35", "nutrients", 1, "composition"],
    ["ATT-36", "score", 0, "verdict"],
    ["ATT-37", "group", 0, "name", "food.group"],
    ["ATT-176", "origin", 1, "name", "food.origin"],
    ["ATT-38", "nova", 1, "name", "food.nova"],
    ["ATT-39", "usedIn", 2, "source"],
    ["ATT-109", "uses", 1, "rhythm", "cells"],
    ["ATT-117", "usual", 1, "name"],
    ["ATT-118", "price", 1, "name"],
    ["ATT-119", "doubts", 1, "name"],
    ["ATT-149", "packs", 1, "composition"],
    ["ATT-156", "limits", 1, "reach"],
    ["ATT-161", "edible", 1, "name", "food.edible"],
    ["ATT-171", "doseName", 1, "name", "food.doseName"],
    ["ATT-172", "caffeine", 1, "name"],
    ["ATT-173", "creatine", 1, "name"],
    ["ATT-175", "turn", 1, "name"],
  ]),
  product: s([
    ["ATT-84", "kcal100", 0, "reach"],
    ["ATT-85", "nutrients", 1, "composition"],
    ["ATT-86", "nova", 1, "name", "product.nova"],
    ["ATT-120", "price", 1, "name"],
    ["ATT-121", "score", 0, "verdict"],
    ["ATT-150", "packs", 1, "composition"],
    ["ATT-151", "group", 0, "name"],
    ["ATT-177", "origin", 1, "name"],
    ["ATT-152", "usual", 1, "name"],
    ["ATT-157", "limits", 1, "reach"],
    ["ATT-162", "edible", 1, "name", "product.edible"],
  ]),
  format: s([
    ["ATT-40", "pricePerKg", 1, "trend"],
    ["ATT-122", "price", 1, "reach"],
    ["ATT-123", "value", 1, "verdict"],
  ]),
  recipe: s([
    ["ATT-62", "kcal", 0, "reach"],
    ["ATT-41", "lines", 1, "composition"],
    ["ATT-42", "score", 0, "verdict"],
    ["ATT-110", "uses", 1, "rhythm", "cells"],
    ["ATT-169", "ways", 1, "composition"],
    ["ATT-153", "servings", 1, "name"],
    ["ATT-154", "context", 1, "name"],
  ]),
  exercise: s([
    ["ATT-43", "e1rm", 1, "trend"],
    ["ATT-44", "facts", 1, "name", "exercise.pattern"],
    ["ATT-87", "guide", 2, "name", "exercise.guide"],
    ["ATT-111", "uses", 1, "rhythm", "cells"],
    ["ATT-114", "record", 1, "name"],
    ["ATT-115", "usual", 1, "name"],
    ["ATT-116", "score", 0, "verdict"],
    ["ATT-146", "cube", 1, "composition"],
  ]),
  routine: s([
    ["ATT-45", "exercises", 1, "composition"],
    ["ATT-112", "uses", 1, "rhythm", "cells"],
  ]),
  route: s([
    ["ATT-88", "mode", 0, "name", "route.mode"],
    ["ATT-89", "distanceKm", 0, "name", "route.distanceKm"],
    ["ATT-90", "durationMin", 0, "name", "route.durationMin"],
    ["ATT-91", "walkingM", 1, "name", "route.walkingM"],
    ["ATT-174", "mapsUrl", 1, "name", "route.mapsUrl"],
    ["ATT-113", "uses", 0, "rhythm", "cells"],
  ]),
  block: s([
    ["ATT-46", "every", 0, "rhythm", "cells"],
    ["ATT-92", "area", 0, "name", "block.area"],
  ]),
  cycle: s([
    ["ATT-47", "today", 0, "rhythm", "cells"],
    ["ATT-93", "advance", 1, "name", "cycle.advance"],
    ["ATT-94", "onSkip", 1, "name", "cycle.onSkip"],
    ["ATT-124", "steps", 1, "composition"],
  ]),
  [ENTRY]: s([
    ["ATT-140", "status", 0, "yes/no"],
    ["ATT-141", "note", 1, "name"],
    ["ATT-142", "estimate", 0, "name"],
    ["ATT-143", "origin", 0, "name"],
    ["ATT-144", "context", 1, "name"],
  ]),
  [GOAL]: s([
    ["ATT-51", "pace", 0, "reach"],
    ["ATT-52", "reachedOn", 1, "prediction"],
    ["ATT-95", "target", 0, "reach"],
  ]),
};

const ENTRIES = new Set(kindRegistry().all.map((k) => k.key));

/**
 * The plan of a type, split by level; an unknown type gets the empty plan. An entry's plan ends
 * with what every entry has (OBJ-79: prep, note, estimate, origine, context; his pick of 27 Nov,
 * proposal §359), so no type repeats them.
 */
export function boxPlan(key: string): {
  head: BoxSlot[];
  open: BoxSlot[];
  page: BoxSlot[];
} {
  const all = [...(BOX_PLAN[key] ?? []), ...(ENTRIES.has(key) ? BOX_PLAN[ENTRY]! : [])];
  return {
    head: all.filter((x) => x.level === 0),
    open: all.filter((x) => x.level === 1),
    page: all.filter((x) => x.level === 2),
  };
}

/** The instrument that draws a slot (VIS-102): its question's, or cells for many members. */
export function instrumentOf(x: BoxSlot): Instrument {
  return x.cells ? "cells" : INSTRUMENT_OF[x.question];
}
