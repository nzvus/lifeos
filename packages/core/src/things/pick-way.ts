/**
 * core/things/pick-way.ts — another ricetta of its dish picked on a voce (MOD-21, Q-695 (a)): what a
 * tap on that ricetta logs now (`foodTap`, on its usual marca · confezione), written in the voce's
 * place by `setEntryWay`. Only a ricetta the lists offer: an archived one is refused.
 */
import type { Db } from "../db/db";
import type { IsoDate } from "../engines/time";
import { setEntryWay } from "../entries/way";
import { readFoodChoices, readRecipeChoices } from "../food/catalog";
import { onUsualBrand } from "../food/usual-brand";
import type { Owner } from "../identity/owner";
import { foodTap } from "./log";

export async function pickWay(
  db: Db,
  owner: Owner,
  id: string,
  wayId: string,
  today: IsoDate,
): Promise<boolean> {
  const choices = await readFoodChoices(db, owner, today);
  const recipes = await readRecipeChoices(db, owner, today, choices);
  const tap = foodTap(wayId, choices, recipes);
  if (!tap || typeof tap === "string" || tap.of?.itemId !== wayId) return false;
  return setEntryWay(db, owner, {
    id,
    wayId,
    lines: await onUsualBrand(db, owner, today, tap.lines, choices, tap.stati),
    estimated: tap.values["estimated"] === "true",
    confidence: tap.of.confidence ?? "1",
    ...(tap.weight ? { weight: tap.weight } : {}),
  });
}
