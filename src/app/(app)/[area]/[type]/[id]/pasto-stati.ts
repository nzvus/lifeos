"use server";
/**
 * A saved pasto's cibi with their stati, read when its box opens in the Elenco (Q-410 (a); W-10:
 * never for the whole list): by cibo, the day's own builder (`ciboStati`, PAT-113) judged as the
 * Elenco judges (`readJudgeRefs`, Q-291 (a)) — so a riga's row of stati is the day's, tile by tile.
 * And its keeping row's voti (Q-412 (a)): the pasto's voto after a tap on each keeping stato.
 */
import { readRecipeChoices } from "@/core/food/catalog";
import { keepingKeys, keepingNext, keepingOn, type KeepRiga } from "@/core/food/states";
import type { StatiOf } from "@/features/box/stati-row";
import { ciboStati } from "../../../oggi/day-brands";
import { mealBox } from "../../../oggi/elenco/meal-box";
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

/**
 * A saved pasto's voto after a tap on each of its keeping stati (Q-412 (a); stato §29, as
 * `keepingVoti` on a day): `own` names its own righe (a genitore's change in the genitore,
 * MOD-23); each riga the tap reaches takes its new preset and the pasto is judged again as the
 * Elenco judges it (`mealBox`). By stato; none: no keeping stato on it.
 */
export async function pastoKeepVoti(
  id: string,
  own: readonly string[],
): Promise<Record<string, number>> {
  if (
    !Array.isArray(own) ||
    own.length > 80 ||
    !own.every(
      (k) =>
        typeof k === "string" &&
        k.split(":").length <= 2 &&
        k.split(":").every((x) => UUID.test(x)),
    )
  )
    return {};
  const got = await readPasto(id);
  if (!got || got.pasto.estimate) return {};
  const { pasto, by } = got;
  const refs = await got.judge();
  const mine = new Set(own);
  const righe = pasto.parts.map((p): KeepRiga | null => {
    const food = mine.has(p.key) ? by.get(p.key)?.foodId : undefined;
    const cibo = food ? by.get(food) : undefined;
    const st = cibo ? ciboStati(cibo, refs) : null;
    return st
      ? { options: st.options, start: st.start, on: p.stati ?? st.on ?? [] }
      : null;
  });
  const at = righe.flatMap((r, n) => (r ? [n] : []));
  const rows = at.map((n) => righe[n]!);
  const votoOf = (parts: typeof pasto.parts) =>
    mealBox({ ...pasto, parts }, by, refs).score?.value ?? null;
  const out: Record<string, number> = {};
  for (const k of keepingKeys(rows)) {
    const next = keepingOn(rows, k.key) ? [] : keepingNext(rows, k.key);
    const v = votoOf(
      pasto.parts.map((p, n) => {
        const pick = next[at.indexOf(n)];
        return pick ? { ...p, stati: pick } : p;
      }),
    );
    if (v !== null) out[k.key] = v;
  }
  return out;
}
