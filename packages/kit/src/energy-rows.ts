/**
 * The kcal as a cell among a thing's measures (PAT-105; his §178): split out of `nutrient-rows.ts`
 * (its 800-line limit), same function.
 */
import { F } from "./format";
import {
  KCAL_PER_G,
  MACRO_COLOR,
  NAME,
  TONES,
  heatLevel,
  type NutrientsData,
} from "./nutrient-rows";
import { pct } from "./numbers";

/**
 * The kcal as a sixth cell among the macros' (his §178: «aggiungendo le calorie… dovrebbe
 * interagire come le altre»): its number, its track (where the energy comes from, by macro in
 * their colours, or by ingredient in shades of the kcal's colour), and, picked, the two
 * sections of its band — by macro and by ingredient, each in kcal.
 */
export function energyL1(
  d: NutrientsData,
  by: "foods" | "kinds" = "foods",
  /** A food lit (A4): the others' pieces dimmed. */
  sel: string | null = null,
) {
  const macro = d.macros
    .map((m) => ({ key: m.key, name: NAME[m.key], kcal: m.v * KCAL_PER_G[m.key] }))
    .filter((m) => m.kcal > 0);
  const food = [...(d.foods ?? [])]
    .filter((f) => f.kcal > 0)
    .sort((a, b) => b.kcal - a.kcal);
  const total = d.kcal?.v ?? macro.reduce((a, m) => a + m.kcal, 0);
  if (total <= 0) return null;
  const tone = (n: number) =>
    "color-mix(in srgb, var(--kcal) " +
    Math.round(TONES[Math.min(TONES.length - 1, n)]! * 100) +
    "%, transparent)";
  const mSum = macro.reduce((a, m) => a + m.kcal, 0) || 1;
  const fSum = food.reduce((a, f) => a + f.kcal, 0) || 1;
  const byMacro = macro.map((m) => ({
    key: m.key,
    name: m.name,
    w: pct(m.kcal, mSum),
    c: MACRO_COLOR[m.key],
    v: F.num(Math.round(m.kcal), "kcal"),
  }));
  const fTop = food[0]?.kcal ?? 1;
  // one food alone (a food's own «Nutrienti»): no «da dove», as the macros' (his §241 (h), §321)
  const byFood =
    food.length < 2
      ? []
      : food.map((f, n) => ({
          key: f.key + ":" + n,
          name: f.name,
          w: pct(f.kcal, fTop),
          c: tone(n),
          v: F.num(Math.round(f.kcal), "kcal"),
        }));
  const segs =
    by === "kinds" || byFood.length === 0
      ? byMacro.map((m) => ({ w: m.w, bg: m.c }))
      : food.map((f, n) => ({
          w: pct(f.kcal, fSum),
          bg:
            sel !== null && sel !== f.key
              ? "color-mix(in srgb, var(--kcal) 12%, transparent)"
              : tone(n),
        }));
  return {
    short: F.num(Math.round(total), "kcal"),
    /** Its verdict where it has zones (a day); a meal's kcal is not judged (FD-35): the dash. */
    level: d.kcal?.zones?.length
      ? heatLevel(total + (d.kcal.others ?? 0), d.kcal.zones)
      : null,
    aria: "Energia: " + F.num(Math.round(total), "kcal"),
    segs,
    byMacro,
    byFood,
  };
}
