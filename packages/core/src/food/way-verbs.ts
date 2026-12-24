/**
 * core/food/way-verbs.ts — a new ricetta of a dish (MOD-21, OBJ-88, Q-565 (b)), as «+» on a food's
 * brands makes one (`createProductFrom`): its name, and whole lines copied from the ricetta he starts
 * from. Through the verbs' door (PAT-24), so «Annulla» takes it back.
 */
import { and, eq, inArray } from "drizzle-orm";
import * as z from "zod";
import { liveItem, liveTwin } from "../catalog/live";
import type { Db } from "../db/db";
import { catalogItems, catalogParts, catalogValues } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import { WAY_FIELD } from "../kinds/object-types";
import { call, defineVerb } from "../verbs/door";
import { ESTIMATE_FIELDS } from "./meal";
import { ESTIMATE_MARK } from "./recipes";

export const createWayVerb = defineVerb({
  name: "createWay",
  input: z.object({ dishId: z.string(), name: z.string(), fromId: z.string() }),
  write: async (w, { dishId, name, fromId }, given) => {
    const dish = await liveItem(w.db, w.owner, dishId, "recipe");
    const from =
      fromId === dishId ? dish : await liveItem(w.db, w.owner, fromId, "recipe_way");
    if (!dish || !from || (fromId !== dishId && from.parentId !== dishId))
      return "gone" as const;
    const copied = [ESTIMATE_MARK, ...ESTIMATE_FIELDS];
    const values = await w.db
      .select()
      .from(catalogValues)
      .where(
        and(
          ownedBy(catalogValues, w.owner),
          inArray(catalogValues.itemId, [dishId, fromId]),
          inArray(catalogValues.field, [WAY_FIELD, ...copied]),
        ),
      );
    // the first way's name is the dish's until it is given one
    const first =
      values.find((v) => v.itemId === dishId && v.field === WAY_FIELD)?.text ?? dish.name;
    if (
      first.toLowerCase() === name.toLowerCase() ||
      (await liveTwin(w.db, w.owner, "recipe_way", name, dishId))
    )
      return "taken" as const;
    const [row] = await w.add(catalogItems, [
      {
        ...(given ? { id: given } : {}),
        catalog: "recipe_way",
        name,
        parentId: dishId,
        basedOnId: fromId,
      },
    ]);
    const id = row!.id;
    await w.add(
      catalogValues,
      values
        .filter((v) => v.itemId === fromId && copied.includes(v.field))
        .map((v) => ({ ...v, itemId: id })),
    );
    const parts = await w.db
      .select()
      .from(catalogParts)
      .where(and(ownedBy(catalogParts, w.owner), eq(catalogParts.itemId, fromId)));
    await w.add(
      catalogParts,
      parts.map((p) => ({ ...p, itemId: id })),
    );
    return { id };
  },
});

/** A new ricetta of `dishId` named `name`, its lines those of `fromId` (the dish: its first way). */
export const createWay = (
  db: Db,
  owner: Owner,
  dishId: string,
  name: string,
  fromId: string,
): Promise<{ id: string } | "taken" | "gone"> =>
  call(db, owner, createWayVerb, { dishId, name, fromId });
