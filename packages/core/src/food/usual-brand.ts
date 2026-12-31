/**
 * core/food/usual-brand.ts — the brand · confezione a new line of a food starts on (Q-302 (a);
 * his W-65: «deve essere impossibile poter utilizzare degli ingredienti senza selezionare di
 * default almeno una confezione e quindi una marca»): the brand he used most — in the days the
 * app counts uses in, then ever, then the first made (§130) — and that brand's pack by the same
 * rule. A food with no brand stays on itself; «Nessuna marca» is never where a line starts
 * (PAT-111), only where he puts it. What he picked — a line's brand, a meal's — is kept: only
 * the part he did not name is filled.
 */
import type { Db } from "../db/db";
import type { CheckedLine } from "../entries/check";
import type { IsoDate } from "../engines/time";
import type { Owner } from "../identity/owner";
import { packed, purchasesOf, readFoodChoices, readPacks, type Pack } from "./catalog";
import { prepsFood, USE_DAYS, weighed, type FoodChoice } from "./choices";
import { formatPrices } from "./cost";
import { packUsesAsked } from "./foods-asked";
import { eatenWith } from "./states";

/** A pack's lines: in the days uses count, and ever. */
export type PackUse = { uses: number; all: number };

type Brand = Pick<FoodChoice, "key" | "foodId" | "productId" | "uses" | "life">;

/** The most used of `xs`; level: the first, which is the first made (§130). */
function mostUsed<T>(xs: readonly T[], use: (x: T) => PackUse): T | undefined {
  let best: T | undefined;
  for (const x of xs) {
    if (best === undefined) {
      best = x;
      continue;
    }
    const a = use(x);
    const b = use(best);
    if (a.uses > b.uses || (a.uses === b.uses && a.all > b.all)) best = x;
  }
  return best;
}

/**
 * Where a new line of `food` starts: its choice key and pack. With `product`, that brand is his
 * pick and only its pack is chosen. Null: the food has no brand (or not that one).
 */
export function usualBrand(
  food: string,
  /** His choices in the order made (`readFoodChoices`). */
  choices: readonly Brand[],
  packs: ReadonlyMap<string, readonly Pick<Pack, "id">[]>,
  packUses: ReadonlyMap<string, PackUse>,
  product?: string | null,
): { key: string; product: string; format: string | null } | null {
  const brands = choices.filter(
    (c) => c.foodId === food && c.productId && (!product || c.productId === product),
  );
  const m = mostUsed(brands, (c) => ({ uses: c.uses, all: c.life?.uses ?? c.uses }));
  if (!m?.productId) return null;
  const pack = mostUsed(
    packs.get(m.productId) ?? [],
    (p) => packUses.get(p.id) ?? { uses: 0, all: 0 },
  );
  return { key: m.key, product: m.productId, format: pack?.id ?? null };
}

/** Each pack's lines in his meals and intakes, as `readFoodChoices` counts a brand's. */
export const readPackUses = async (
  db: Db,
  owner: Owner,
  today: IsoDate,
  days = USE_DAYS,
) => packUsesFrom(await packUsesAsked(db, owner, today, days));

export const packUsesFrom = (
  rows: Awaited<ReturnType<typeof packUsesAsked>>,
): Map<string, PackUse> =>
  new Map(
    rows.flatMap((r) =>
      r.formatId ? [[r.formatId, { uses: r.uses, all: r.all }] as const] : [],
    ),
  );

/** The brand · confezione a meal's new ingredient starts on: `usualBrand`, read for one food. */
export async function readUsualBrand(
  db: Db,
  owner: Owner,
  today: IsoDate,
  food: string,
  product?: string | null,
): Promise<{ product: string; format: string | null } | null> {
  const [choices, packs, used] = await Promise.all([
    readFoodChoices(db, owner, today),
    readPacks(db, owner),
    readPackUses(db, owner, today),
  ]);
  return usualBrand(food, choices, packs, used, product);
}

/**
 * New lines, each on its food's usual brand · confezione where it names none: a line of a bare
 * food gets both, a line on a brand its pack; a line that names its pack (a meal's ingredient)
 * keeps it, while that pack is there: one binned since counts as none named (`catalog/offered.ts`).
 * The snapshot is that choice's on `day` (ADR-0007), as a line moved by hand carries
 * it (`lineOnBrand`): the brand's values as weighed, the pack's own label and price over them.
 * A line with no food (an estimate), or whose food has no brand, is left as it is.
 * `stati`, by line (Q-410 (a)): a saved meal's line's preset — its snapshot is then as eaten
 * after them, each a number of the line (FD-96), on the brand and pack it landed on; a preset
 * the chain no longer allows on its food is left out: the line as weighed.
 */
export async function onUsualBrand(
  db: Db,
  owner: Owner,
  day: IsoDate,
  lines: readonly CheckedLine[],
  choices: readonly FoodChoice[],
  preps?: readonly (readonly string[] | undefined)[],
): Promise<CheckedLine[]> {
  if (!lines.some((l) => l.itemId)) return [...lines];
  const [packs, used] = await Promise.all([
    readPacks(db, owner),
    readPackUses(db, owner, day),
  ]);
  const ids = landed(lines, choices, packs, used).flatMap((x) =>
    x?.pack ? [x.pack.id] : [],
  );
  const bought = ids.length > 0 ? await purchasesOf(db, owner, ids) : [];
  const brands = { packs, used, prices: formatPrices(bought, day) };
  return onBrands(brands, lines, choices, preps);
}

/** The packs there are, how often each was used, what each costs on the day of the lines. */
export type Brands = {
  packs: ReadonlyMap<string, readonly Pack[]>;
  used: ReadonlyMap<string, PackUse>;
  prices: ReturnType<typeof formatPrices>;
};

/** Where each line lands: its choice and pack; null: it stays as it is. */
function landed(
  lines: readonly CheckedLine[],
  choices: readonly FoodChoice[],
  packs: Brands["packs"],
  used: Brands["used"],
) {
  const by = new Map(choices.map((c) => [c.key, c]));
  return lines.map((l) => {
    if (!l.itemId) return null;
    const there = packs.get(l.productId ?? "")?.some((p) => p.id === l.formatId);
    const to = there
      ? {
          key: l.productId ? l.itemId + ":" + l.productId : l.itemId,
          format: l.formatId!,
        }
      : usualBrand(l.itemId, choices, packs, used, l.productId);
    const c = to ? by.get(to.key) : undefined;
    if (!to || !c) return null;
    const pack = to.format
      ? packs.get(c.productId ?? "")?.find((p) => p.id === to.format)
      : undefined;
    return { c, pack };
  });
}

/** `onUsualBrand` over what is read already. Pure. */
export function onBrands(
  { packs, used, prices }: Brands,
  lines: readonly CheckedLine[],
  choices: readonly FoodChoice[],
  preps?: readonly (readonly string[] | undefined)[],
): CheckedLine[] {
  const by = new Map(choices.map((c) => [c.key, c]));
  const on = landed(lines, choices, packs, used);
  return lines.map((l, i) => {
    const x = on[i];
    const pick = preps?.[i];
    // where it landed, else the choice it names (a food with no brand still takes its preps)
    const c =
      x?.c ??
      (pick && l.itemId
        ? by.get(l.productId ? l.itemId + ":" + l.productId : l.itemId)
        : undefined);
    if (!c) return l;
    const per100 = packed(c, x?.pack, x?.pack ? prices.get(x.pack.id) : undefined);
    const eaten = pick
      ? eatenWith(per100, prepsFood(c, by.get(c.foodId ?? "")), pick)
      : null;
    if (!x && !eaten) return l;
    return {
      ...l,
      ...(x ? { productId: x.c.productId, formatId: x.pack?.id ?? null } : {}),
      per100: eaten ?? weighed({ per100, ...(c.edible ? { edible: c.edible } : {}) }),
    };
  });
}
