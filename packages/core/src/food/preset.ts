/**
 * core/food/preset.ts — a saved meal's line's preset preps (Q-410 (a), his W-146: «anche nei
 * pasti nell'elenco, dovrei poter presettare i loro stati, le catene di stati»): the pick lives
 * on the meal's own line, `defaults.stati`, beside its brand and confezione — no column, no
 * migration. A meal put on a day starts each line as eaten after them (`recipeLines`,
 * `onUsualBrand`); a day's line changed after is its own (ADR-0007).
 */
import type { Db } from "../db/db";
import type { IsoDate } from "../engines/time";
import type { Owner } from "../identity/owner";
import type { Part } from "../catalog/family";
import { readFoodChoices } from "./catalog";
import { prepsFood } from "./choices";
import { ownLines, setRecipeParts } from "./recipes";
import { eatenWith, pickKey, preparationsFor, PRESET_FIELD } from "./states";

/**
 * A meal's own line `key` (`food` or `food:product`) takes the pick `stati` (its keys, the part
 * edibile among them when its share is on). The chain's rule is the day's (FD-96, `eatenWith`): a
 * pick it refuses on this food is not saved. The pick a line has by itself — only its part
 * edibile, or nothing on a food with none — is no preset: the key goes, the line as weighed.
 * Only its own line: a parent's food changes in the parent (MOD-23). False when the meal is
 * not his live one, it has no such own line, the food is gone, or the pick is refused. It reads
 * and judges, then writes through one verb (`setRecipeParts`, PAT-24).
 */
export async function setRecipeFoodPreps(
  db: Db,
  owner: Owner,
  today: IsoDate,
  id: string,
  key: string,
  preps: readonly string[],
): Promise<boolean> {
  const own = await ownLines(db, owner, id, key);
  if (!own) return false;
  const { mine, food, product } = own;
  const brandOf = (p: Part) =>
    (p.defaults["preferredProduct"] as string | undefined) ?? null;
  const at = mine.findIndex(
    (p) => p.partItemId === food && brandOf(p) === (product ?? null),
  );
  if (at < 0) return false;
  const choices = await readFoodChoices(db, owner, today);
  const foodChoice = choices.find((x) => x.key === food);
  // a brand that is no longer a choice reads as its food, as the meal's reader does
  const c = choices.find((x) => x.key === key) ?? foodChoice;
  if (!c || !foodChoice) return false;
  const info = prepsFood(c, foodChoice);
  if (!eatenWith(c.per100, info, preps)) return false;
  const usual = preparationsFor(
    info.group ?? null,
    info.edible ? Number(info.edible) : null,
  ).map((s) => s.key);
  const { [PRESET_FIELD]: _was, ...rest } = mine[at]!.defaults;
  void _was;
  const defaults =
    pickKey(preps) === pickKey(usual) ? rest : { ...rest, [PRESET_FIELD]: [...preps] };
  return setRecipeParts(
    db,
    owner,
    id,
    mine.map((p, i) => (i === at ? { ...p, defaults } : p)),
  );
}
