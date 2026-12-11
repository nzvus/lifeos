"use server";
/**
 * A saved pasto's cibi with their stati, read when its box opens in the Elenco (Q-410 (a); W-10:
 * never for the whole list): by cibo, the day's own builder (`ciboStati`, PAT-113) judged as the
 * Elenco judges (`readJudgeRefs`, Q-291 (a)) — so a riga's row of stati is the day's, tile by tile.
 */
import { readRecipeChoices } from "@/core/food/catalog";
import type { StatiOf } from "@/features/box/stati-row";
import { ciboStati } from "../../../oggi/day-brands";
import { readCibiOnOpen } from "./elenco-read";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The pasto among his live ones, his choices by key, and the Elenco's judge (lazy). */
async function readPasto(id: string) {
  if (!UUID.test(id)) return null;
  const { db, owner, today, choices, judge } = await readCibiOnOpen();
  const pasto = (await readRecipeChoices(db, owner, today, choices)).find(
    (r) => r.recipeId === id,
  );
  return pasto ? { pasto, by: new Map(choices.map((c) => [c.key, c])), judge } : null;
}

export async function pastoStati(id: string): Promise<Record<string, StatiOf>> {
  const got = await readPasto(id);
  if (!got) return {};
  const { pasto, by } = got;
  const cibi = new Set(pasto.parts.flatMap((p) => by.get(p.key)?.foodId ?? []));
  if (cibi.size === 0) return {};
  const refs = await got.judge();
  const out: Record<string, StatiOf> = {};
  for (const food of cibi) {
    const cibo = by.get(food);
    const stati = cibo ? ciboStati(cibo, refs) : null;
    if (stati) out[food] = stati;
  }
  return out;
}
