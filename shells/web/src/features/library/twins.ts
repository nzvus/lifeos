/**
 * features/library/twins.ts — «Possibili doppioni» (PAT-43; ADR-0060 slice f, his 17
 * near-duplicates; Q-11 «a», 7 Nov): the one name detector (`core/catalog/twins.ts`) for foods
 * and exercises — the same words in any order, one thing to merge — and beside it the food
 * proposals: a food with a brand in its name is a brand of the other. Never a pair he said are
 * different. No meal is proposed as a variant since the varianti went (R-333): a ricetta
 * is joined to its dish by hand, from its box (MOD-21). Pure.
 */
import { brandInName } from "@lifeos/core/catalog/brand-of";
import { nameKey, nameTwins, pairKey } from "@lifeos/core/catalog/twins";
import { fold, isOffered, type FoodChoice } from "@lifeos/core/food/choices";
import { foodTwins } from "./library";

export type Twin = {
  kind: "food";
  a: { id: string; name: string };
  b: { id: string; name: string };
  propose: "brand" | "merge" | null;
  brand: string | null;
};

const pair = pairKey;
/** «Burro d'arachidi» and «Burro di arachidi» are the same words. */
const plain = (n: string) =>
  fold(n)
    .replace(/\b(d|di|de|del|della)\b|'/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export function twinPairs(
  all: readonly FoodChoice[],
  notTwins: ReadonlySet<string>,
): Twin[] {
  const foods = all.filter(isOffered);
  const out: Twin[] = [];
  const seen = new Set<string>();
  for (const f of foods) {
    if (f.productId !== null || !f.foodId) continue;
    for (const t of foodTwins(foods, f.foodId)) {
      const key = pair(f.foodId, t.id);
      if (seen.has(key) || notTwins.has(key)) continue;
      seen.add(key);
      const [a, b] = [{ id: f.foodId, name: f.name }, t];
      const brandA = brandInName(a.name);
      const brandB = brandInName(b.name);
      // The one with a brand in its name is the brand of the other.
      const branded = brandA && !brandB ? a : brandB && !brandA ? b : null;
      const other = branded === a ? b : a;
      const named = branded ? plain(branded.name.replace(/\([^)]*\)\s*$/, "")) : "";
      const near = branded && plain(other.name).startsWith(named.split(" ")[0] ?? "");
      // Only what has a proposal: a brand in the name, or the same words (his list stays short).
      if (branded && near)
        out.push({
          kind: "food",
          a: branded,
          b: other,
          propose: "brand",
          brand: brandInName(branded.name),
        });
      else if (nameKey(a.name) === nameKey(b.name))
        out.push({ kind: "food", a, b, propose: "merge", brand: null });
    }
  }
  // The one name detector (PAT-43): the same words in another order or with other small words
  // («Arachidi, burro di» and «Burro d'arachidi») even when their head word differs.
  const plainFoods = foods.flatMap((f) =>
    f.productId === null && f.foodId ? [{ id: f.foodId, name: f.name }] : [],
  );
  for (const [a, b] of nameTwins(plainFoods, notTwins)) {
    if (seen.has(pair(a.id, b.id))) continue;
    seen.add(pair(a.id, b.id));
    out.push({ kind: "food", a, b, propose: "merge", brand: null });
  }
  return out;
}

/** English names his converted data still has, and the Italian one they merge into (TRAIN-02). */
const SAME_EXERCISE: [string, string][] = [
  ["run", "corsa"],
  ["treadmill", "tapis roulant"],
  ["walk", "camminata"],
];

/** Exercises that are one with another under an English name (R5, TRAIN-37): keep the Italian. */
export function exerciseTwins(
  exercises: readonly { id: string; name: string }[],
  notTwins: ReadonlySet<string>,
): { keep: { id: string; name: string }; gone: { id: string; name: string } }[] {
  const by = (n: string) => exercises.find((e) => fold(e.name).trim() === n);
  const named = SAME_EXERCISE.flatMap(([en, it]) => {
    const gone = by(en);
    const keep = by(it);
    return gone && keep && !notTwins.has(pair(gone.id, keep.id))
      ? [
          {
            keep: { id: keep.id, name: keep.name },
            gone: { id: gone.id, name: gone.name },
          },
        ]
      : [];
  });
  // The one name detector (PAT-43): the same words, the first one kept.
  const seen = new Set(named.map((x) => pair(x.keep.id, x.gone.id)));
  return [
    ...named,
    ...nameTwins(exercises, notTwins)
      .filter(([a, b]) => !seen.has(pair(a.id, b.id)))
      .map(([a, b]) => ({
        keep: { id: a.id, name: a.name },
        gone: { id: b.id, name: b.name },
      })),
  ];
}
