/**
 * core/food/preset.ts — a saved pasto's riga's preset stati (Q-410 (a), his W-146: «anche nei
 * pasti nell'elenco, dovrei poter presettare i loro stati, le catene di stati»): the pick lives
 * on the pasto's own line, `defaults.stati`, beside its marca and confezione — no column, no
 * migration. A pasto put on a day starts each riga as eaten after them (`recipeLines`,
 * `onUsualBrand`); a day's riga changed after is its own (ADR-0007).
 */
import type { Db } from "../db/db";
import type { IsoDate } from "../engines/time";
import type { Owner } from "../identity/owner";
import type { Part } from "../catalog/family";
import { readFoodChoices } from "./catalog";
import { statiCibo } from "./choices";
import { readRecipeFamily, rewriteParts } from "./recipes";
import { eatenWith, pickKey, preparazioniFor, PRESET_FIELD } from "./states";

/**
 * A pasto's own line `key` (`food` or `food:product`) takes the pick `stati` (its keys, the parte
 * edibile among them when its share is on). The chain's rule is the day's (FD-96, `eatenWith`): a
 * pick it refuses on this cibo is not saved. The pick a riga has by itself — only its parte
 * edibile, or nothing on a cibo with none — is no preset: the key goes, the riga as weighed.
 * Only its own line: a genitore's food changes in the genitore (MOD-23). False when the pasto is
 * not his live one, it has no such own line, the cibo is gone, or the pick is refused.
 */
export async function setRecipeFoodStati(
  db: Db,
  owner: Owner,
  today: IsoDate,
  id: string,
  key: string,
  stati: readonly string[],
): Promise<boolean> {
  const { family, partsOf } = await readRecipeFamily(db, owner);
  const mine = partsOf(id);
  const [food, product] = key.split(":") as [string, string | undefined];
  if (!mine || family.has(food)) return false;
  const brandOf = (p: Part) =>
    (p.defaults["preferredProduct"] as string | undefined) ?? null;
  const at = mine.findIndex(
    (p) => p.partItemId === food && brandOf(p) === (product ?? null),
  );
  if (at < 0) return false;
  const choices = await readFoodChoices(db, owner, today);
  const cibo = choices.find((x) => x.key === food);
  // a marca that is no longer a choice reads as its cibo, as the pasto's reader does
  const c = choices.find((x) => x.key === key) ?? cibo;
  if (!c || !cibo) return false;
  const info = statiCibo(c, cibo);
  if (!eatenWith(c.per100, info, stati)) return false;
  const usual = preparazioniFor(
    info.group ?? null,
    info.edible ? Number(info.edible) : null,
  ).map((s) => s.key);
  const { [PRESET_FIELD]: _was, ...rest } = mine[at]!.defaults;
  void _was;
  const defaults =
    pickKey(stati) === pickKey(usual) ? rest : { ...rest, [PRESET_FIELD]: [...stati] };
  await db.transaction((tx) =>
    rewriteParts(
      tx as unknown as Db,
      owner,
      id,
      mine.map((p, i) => (i === at ? { ...p, defaults } : p)),
    ),
  );
  return true;
}
