/**
 * core/entries/way.ts — a voce on another ricetta of its dish (MOD-21, W-286 (3), Q-695 (a)): the
 * lines are that ricetta's, as it is logged now; the day, hour, state, porzioni and note are not
 * touched, so a voce done stays done whatever its hour (`updateEntry` would judge it again). A verb
 * through the door (PAT-24): its «Annulla» puts back the foods as they were, changed by hand or not.
 */
import { and, eq, inArray, isNull, or, sql } from "drizzle-orm";
import * as z from "zod";
import type { Db } from "../db/db";
import { catalogItems, entries, entryValues } from "../db/schema";
import { driftAsked } from "../catalog/keep-past";
import { DISH_WEIGHT_FIELDS, weightRows } from "../food/dish-weight";
import { ownedBy, type Owner } from "../identity/owner";
import { isEaten } from "../kinds";
import { levelOf, madeOf } from "../kinds/traits";
import { keepRepeat, repeatAsked } from "../plans/stands-for";
import { call, defineVerb } from "../verbs/door";
import type { Writer } from "../verbs/writer";
import { checkedLine } from "./inputs";
import { sourcesAsked, withSources } from "./line-sources";
import { dropLines, linesLater, ownLines } from "./lines";
import { entryAsked } from "./values";

/** What the voce is of now, and the ricetta `wayId`. */
function dishAsked(w: Writer, id: string, wayId: string) {
  const its = w.db
    .select({ id: entries.itemId })
    .from(entries)
    .where(and(ownedBy(entries, w.owner), eq(entries.id, id)));
  return w.db
    .select({
      id: catalogItems.id,
      catalog: catalogItems.catalog,
      parentId: catalogItems.parentId,
      deletedAt: catalogItems.deletedAt,
      is: sql<boolean>`${catalogItems.id} in ${its}`,
    })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, w.owner),
        inArray(catalogItems.catalog, madeOf("food")),
        or(eq(catalogItems.id, wayId), inArray(catalogItems.id, its)),
      ),
    );
}

/** What the voce is of now, when `wayId` is a ricetta of the same dish, not deleted; else null. Pure. */
function ofSameDish(both: Awaited<ReturnType<typeof dishAsked>>, wayId: string) {
  const to = both.find((i) => i.id === wayId);
  const was = both.find((i) => i.is);
  const dish = (i: (typeof both)[number]) =>
    levelOf(i.catalog) === 1 ? i.parentId : i.id;
  return to && was && !to.deletedAt && dish(to) === dish(was) ? was.id : null;
}

export const setEntryWayVerb = defineVerb({
  name: "setEntryWay",
  input: z.object({
    id: z.string(),
    wayId: z.string(),
    /** The ricetta's lines as it is logged now, each on its usual pack (ADR-0007). */
    lines: z.array(checkedLine).min(1),
    /** Its numbers are typed by eye, all or some (MOD-12). */
    estimated: z.boolean(),
    confidence: z.string(),
    /** What the whole of it weighs cooked, once weighed (W-159). */
    weight: z.object({ grams: z.number(), from: z.number() }).optional(),
  }),
  write: async (
    w,
    { id, wayId, lines, estimated, confidence, weight },
  ): Promise<boolean> => {
    const on = { entry: id };
    const read = await w.underLock({
      entry: entryAsked(w.db, w.owner, id),
      both: dishAsked(w, id, wayId),
      repeat: repeatAsked(w, id),
      ...sourcesAsked(w, lines, { saved: wayId }),
      ...driftAsked(w, lines, on),
    });
    const [row] = read.entry;
    if (!row || !isEaten(row.kind)) return false;
    const was = ofSameDish(read.both, wayId);
    if (!was) return false;
    // asked again after its answer was lost: it is there, nothing more to write
    if (was === wayId) return true;
    await keepRepeat(w, id, undefined, read.repeat);
    const own = await ownLines(
      w,
      withSources(lines, read),
      row.status === "done",
      on,
      read,
    );
    await w.changeLater(entries, and(eq(entries.id, id), isNull(entries.deletedAt))!, {
      itemId: wayId,
      confidence,
    });
    // a stima's own name was the other ricetta's, and so the cooked weight
    await w.dropLater(
      entryValues,
      and(
        eq(entryValues.entryId, id),
        inArray(entryValues.field, ["estimated", "label", ...DISH_WEIGHT_FIELDS]),
      )!,
    );
    if (estimated)
      await w.addLater(entryValues, [{ entryId: id, field: "estimated", bool: true }]);
    if (weight)
      await w.addLater(
        entryValues,
        weightRows(weight).map((v) => ({ entryId: id, ...v })),
      );
    await dropLines(w, id);
    await linesLater(w, id, own);
    return true;
  },
});

export const setEntryWay = (
  db: Db,
  owner: Owner,
  to: z.infer<typeof setEntryWayVerb.input>,
): Promise<boolean> => call(db, owner, setEntryWayVerb, to);
