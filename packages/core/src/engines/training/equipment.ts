/**
 * What an exercise is, as the registry declares it (MOD-01; target.md §7.4, his «ap yc» of
 * 17 Nov): its equipment, how its sides work, the muscles it can train, and the load step
 * that follows from them (TR-02). Pure.
 */
import { dumbbellStep, loadStep } from "./progression";

export const EQUIPMENT = [
  "barbell",
  "dumbbell",
  "cable",
  "machine",
  "bodyweight",
] as const;
export type Equipment = (typeof EQUIPMENT)[number];

/**
 * How its sides work (§7.4 q3): both together; one side at a time (each side its own set,
 * TR-13); both together with the load typed per side (the total is twice what he types).
 */
export const SIDES = ["both", "one_at_a_time", "per_side"] as const;
export type Sides = (typeof SIDES)[number];

/** The muscle groups an exercise names, main first (TR-03, TR-25); his data uses these. */
export const MUSCLES = [
  "chest",
  "front_delts",
  "side_delts",
  "rear_delts",
  "triceps",
  "biceps",
  "forearms",
  "lats",
  "upper_back",
  "lower_back",
  "abs",
  "obliques",
  "quads",
  "hamstrings",
  "glutes",
  "adductors",
  "calves",
] as const;

/** Older values were saved in Italian («manubri»): one name per idea, read as the key. */
const EQUIPMENT_ALIASES: Record<string, Equipment> = {
  bilanciere: "barbell",
  manubri: "dumbbell",
  manubrio: "dumbbell",
  cavi: "cable",
  macchina: "machine",
  sbarra: "bodyweight",
  parallele: "bodyweight",
  "corpo libero": "bodyweight",
};

export function equipmentOf(v: string | null | undefined): Equipment | null {
  if (!v) return null;
  const k = v.trim().toLowerCase();
  return (EQUIPMENT as readonly string[]).includes(k)
    ? (k as Equipment)
    : (EQUIPMENT_ALIASES[k] ?? null);
}

/** The old yes/no `unilateral` read as sides, when `sides` is not set. */
export function sidesOf(sides: string | null | undefined, unilateral: boolean): Sides {
  return (SIDES as readonly string[]).includes(sides ?? "")
    ? (sides as Sides)
    : unilateral
      ? "one_at_a_time"
      : "both";
}

/**
 * The step his own working loads show (TR-02, his 25 Nov «yes, as many other types of
 * exercises»): the smallest gap between the distinct loads he used, from three loads up, within
 * 0,5–10 kg. Null when the history cannot say. 55 · 60 · 62,5 → 2,5; 35 · 40 · 45 · 50 → 5.
 */
export function learnStep(loads: readonly number[]): number | null {
  const kg = [
    ...new Set(loads.filter((x) => x > 0).map((x) => Math.round(x * 100) / 100)),
  ].sort((a, b) => a - b);
  if (kg.length < 3) return null;
  const gap = Math.min(
    ...kg.slice(1).map((x, i) => Math.round((x - kg[i]!) * 100) / 100),
  );
  return gap >= 0.5 && gap <= 10 ? gap : null;
}

/**
 * His gym's dumbbells, kg each, sorted (Q-361 (a), his 4 Dec: «da 2 a 10, poi ci sono i 12 e
 * mezzo, i 14, i 15, i 17 e mezzo, poi i 20 e poi a scalare… 22 e mezzo, 25, 27 e mezzo»).
 */
export type Rack = readonly number[];

/** A rack typed as text: numbers apart by spaces, «;» or «, »; «2-10» every kg between.
 * A weight no dumbbell has (0, over 200) refuses the whole: one left out unsaid was lost (W-279). */
export function parseRack(text: string): Rack | null {
  const out: number[] = [];
  for (const raw of text.split(/[\s;]+|,\s+/).filter(Boolean)) {
    const t = raw.replace(/,/g, ".");
    const range = /^(\d+(?:\.\d+)?)[-–](\d+(?:\.\d+)?)$/.exec(t);
    if (range) {
      const [a, b] = [Number(range[1]), Number(range[2])];
      if (!(a < b) || b - a > 100) return null;
      for (let x = a; x <= b + 1e-9; x += 1) out.push(Math.round(x * 100) / 100);
    } else if (/^\d+(?:\.\d+)?$/.test(t)) out.push(Number(t));
    else return null;
  }
  if (out.some((x) => x <= 0 || x > 200)) return null;
  const kg = [...new Set(out)].sort((a, b) => a - b);
  return kg.length >= 2 ? kg : null;
}

/** The rack as he would type it: runs of whole kg as «2–10», the rest one by one. */
export function rackText(rack: Rack): string {
  const parts: string[] = [];
  const it = (x: number) => String(x).replace(".", ",");
  for (let i = 0; i < rack.length;) {
    let j = i;
    while (
      j + 1 < rack.length &&
      Number.isInteger(rack[j]!) &&
      rack[j + 1] === rack[j]! + 1
    )
      j++;
    parts.push(j - i >= 2 ? `${it(rack[i]!)}–${it(rack[j]!)}` : it(rack[i]!));
    i = j - i >= 2 ? j + 1 : i + 1;
  }
  return parts.join(" ");
}

/**
 * A pair's step on the stored total from his rack (Q-361 (a)): the gap of the rack's interval
 * the dumbbell falls in, twice — so up from 17,5 a dumbbell gives 20, down from 17,5 gives 15
 * (`n − step(n − ε)`, as `progress` asks). Outside the rack: the rack's nearest gap.
 */
export function rackStep(rack: Rack, totalKg: number): number {
  const per = totalKg / 2;
  let i = rack.findIndex((x) => x > per + 1e-9);
  if (i <= 0) i = i === 0 ? 1 : rack.length - 1;
  return Math.round((rack[i]! - rack[i - 1]!) * 2 * 100) / 100;
}

/**
 * The next dumbbell his rack has from the one shown (W-222, Q-361 (a)): up, the lightest above
 * it; down, the heaviest under it — so «−» from 10 kg on his rack is 9, never 7,5 (the gap
 * above 10). In the rack's own unit; null past its ends.
 */
export function rackNext(rack: Rack, kg: number, up: boolean): number | null {
  return (
    (up ? rack.find((x) => x > kg + 1e-9) : rack.findLast((x) => x < kg - 1e-9)) ?? null
  );
}

/** The rack an exercise's load steps by (Q-361 (a)): a dumbbell's, unless his own step wins. */
export function rackFor(
  e: { equipment: Equipment | null; loadStepKg?: number | null | undefined },
  rack?: Rack | null,
): Rack | null {
  return e.equipment === "dumbbell" && !(e.loadStepKg && e.loadStepKg > 0)
    ? (rack ?? null)
    : null;
}

/**
 * One tap of load on the stored total (§7.4 q2): his own step for this exercise wins; else
 * dumbbells by his rack (Q-361 (a)), else the usual rack's pairs; else the step his history shows (`learnStep`); else by its
 * equipment — a machine's stack 5 kg, cables 2,5 kg, a barbell or anything else as TR-02
 * (2,5 kg from 20 kg, else 1 kg).
 */
export function stepFor(
  e: {
    equipment: Equipment | null;
    loadStepKg?: number | null | undefined;
    learntStepKg?: number | null | undefined;
  },
  kg: number,
  rack?: Rack | null,
): number {
  if (e.loadStepKg && e.loadStepKg > 0) return e.loadStepKg;
  const pairs = rackFor(e, rack);
  if (pairs) return rackStep(pairs, kg);
  if (e.equipment === "dumbbell") return dumbbellStep(kg);
  if (e.learntStepKg && e.learntStepKg > 0) return e.learntStepKg;
  if (e.equipment === "machine") return 5;
  if (e.equipment === "cable") return 2.5;
  return loadStep(kg);
}
