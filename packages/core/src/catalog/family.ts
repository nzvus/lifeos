/**
 * core/catalog/family.ts — the family model of every catalog object
 * (dossiers/objects.md §4–§5). An item's `parentId` is a *level*: its parent is in the catalog
 * above (food › product › format). The meals a meal holds are its lines (MOD-23,
 * ADR-0065), `basedOnId` is provenance only («Parti da…»). The old *variant* — a parent in the
 * same catalog, storing only its differences (ADR-0060) — is no longer made or read by the app
 * (his 27 Nov §333, R-333): `basesOf`, `variantParts` and `resolveParts` stay only so that
 * `variantsToKin` can turn an old one into a line (the script, an old export loaded). Pure.
 */

export type FamilyItem = {
  id: string;
  catalog: string;
  parentId: string | null;
  name?: string;
};

/** The value of one joined into another («Unisci»): the one kept. */
export const MERGED_INTO = "mergedInto";

/** How deep variants may go (ADR-0060 tripwire: past three, rethink). */
export const MAX_VARIANT_DEPTH = 3;

/**
 * The bases of a variant, nearest first ([] for an item that is not one):
 * parents of the same catalog, stopping at a loop or past the depth.
 */
export function basesOf(id: string, items: ReadonlyMap<string, FamilyItem>): string[] {
  const out: string[] = [];
  const seen = new Set([id]);
  let at = items.get(id);
  while (at?.parentId && out.length < MAX_VARIANT_DEPTH) {
    const up = items.get(at.parentId);
    if (!up || up.catalog !== at.catalog || seen.has(up.id)) break;
    out.push(up.id);
    seen.add(up.id);
    at = up;
  }
  return out;
}

/** A recipe's part as stored: a food, its quantity and unit, the defaults (preferred product, removed). */
export type Part = {
  partItemId: string;
  quantity: string | null;
  unit: string | null;
  defaults: Record<string, unknown>;
};

/**
 * A variant's parts: its base's, then its own rows — a food already in the
 * base takes the variant's quantity and product, a new one is added after,
 * a row marked `removed` takes the food out.
 */
export function variantParts(base: readonly Part[], own: readonly Part[]): Part[] {
  const out = base.map((p) => ({ ...p }));
  for (const o of own) {
    const at = out.findIndex((p) => p.partItemId === o.partItemId);
    if (o.defaults["removed"] === true) {
      if (at >= 0) out.splice(at, 1);
    } else if (at >= 0) out[at] = { ...o };
    else out.push({ ...o });
  }
  return out;
}

/** A recipe's parts with its bases applied, from the farthest base down to it. */
export function resolveParts(
  id: string,
  items: ReadonlyMap<string, FamilyItem>,
  partsOf: (id: string) => readonly Part[],
): Part[] {
  const chain = [...basesOf(id, items)].reverse(); // the farthest base first
  if (chain.length === 0) return partsOf(id).map((p) => ({ ...p }));
  let parts = partsOf(chain[0]!).map((p) => ({ ...p }));
  for (const b of chain.slice(1)) parts = variantParts(parts, partsOf(b));
  return variantParts(parts, partsOf(id));
}

/** How deep a held meal's line expands (ADR-0065, the same bound as variants). */
export const MAX_KIN_DEPTH = 3;

const productOf = (p: Part) => {
  const x = p.defaults["preferredProduct"];
  return typeof x === "string" ? x : null;
};
/** A food line's identity: the food, its unit and its preferred product. */
export const lineKey = (p: Part) =>
  p.partItemId + "|" + (p.unit ?? "g") + "|" + (productOf(p) ?? "");
/** What two lines must share to be summed: the food, and its preset preps (cooked is not raw). */
const sumKey = (p: Part) => {
  const preps = p.defaults["stati"];
  return lineKey(p) + "|" + (Array.isArray(preps) ? [...preps].sort().join() : "");
};

/**
 * A meal's foods with its held meals expanded (MOD-23, ADR-0065): a line whose item is another
 * meal counts as that meal's foods × the line's quantity, at any depth up to three; a line in a
 * loop or deeper is left out. Equal foods (same unit, product and preps) are summed, in first-seen order.
 * `partsOf` gives a meal's own parts, null for an item that is not a meal of foods: a food, or a
 * stima, a line of its own × k (W-56). Pure.
 */
export function expandParts(
  id: string,
  partsOf: (id: string) => readonly Part[] | null,
): Part[] {
  const out = new Map<string, Part>();
  const walk = (at: string, k: number, seen: ReadonlySet<string>) => {
    for (const p of partsOf(at) ?? []) {
      const q = Number(p.quantity ?? 1) * k;
      if (partsOf(p.partItemId) !== null) {
        if (!seen.has(p.partItemId) && seen.size < MAX_KIN_DEPTH + 1)
          walk(p.partItemId, q, new Set([...seen, p.partItemId]));
        continue;
      }
      const key = sumKey(p);
      const had = out.get(key);
      // The stored text stays when nothing was multiplied or summed.
      const quantity =
        p.quantity === null || (k === 1 && !had)
          ? p.quantity
          : String(+(q + Number(had?.quantity ?? 0)).toFixed(3));
      out.set(key, { ...p, quantity });
    }
  };
  walk(id, 1, new Set([id]));
  return [...out.values()];
}

/**
 * A meal's lines once a held meal is let go (MOD-23; his W-28, Q-117 (a)): the held one's line
 * leaves and its foods × k become the meal's own, added to the same food where it had one — the
 * foods unchanged, only the link gone. Null when it is not a meal held as a line. Pure.
 */
export function letGo(
  mine: readonly Part[],
  parentId: string,
  partsOf: (id: string) => readonly Part[] | null,
): Part[] | null {
  const line = mine.find((p) => p.partItemId === parentId);
  // only a meal is let go: a food held as a line has no foods to give back
  if (!line || partsOf(parentId) === null) return null;
  const k = Number(line.quantity ?? 1);
  const at = mine.indexOf(line);
  const next: Part[] = mine.filter((p) => p !== line).map((p) => ({ ...p }));
  // the foods it had no line of take the held meal's place, in its order
  const fresh: Part[] = [];
  for (const food of expandParts(parentId, partsOf)) {
    const q = Number(food.quantity ?? 0) * k;
    // the same food the meal already holds (a food line, not a meal): one line, summed
    const had = next.find(
      (p) => partsOf(p.partItemId) === null && sumKey(p) === sumKey(food),
    );
    if (had) had.quantity = String(+(Number(had.quantity ?? 0) + q).toFixed(3));
    else fresh.push({ ...food, quantity: String(+q.toFixed(3)) });
  }
  next.splice(at, 0, ...fresh);
  return next;
}

/**
 * The longest name a catalog object may be given (his §157, «yc» §158: «un cap al nome di
 * ingredienti e pasti»): 40 characters. A name already longer stays while it is left as it is.
 */
export const NAME_MAX = 40;
export const nameTooLong = (name: string, current?: string | null) =>
  name.length > NAME_MAX && name !== current;

/**
 * An old variant as kin (his 27 Nov §333, R-333, Q-60 (a): «adesso esistono genitori e figli, non
 * "versioni"»): the lines it should hold so that `expandParts` gives what `resolveParts` gave.
 * When it only adds to its base — every base food kept, same unit and brand, never less — it
 * **holds** it: the base × 1, then what it adds (a food it raises, by the difference). Otherwise
 * (a food removed or lowered, another brand) its resolved lines become its own: a meal among
 * them is then a held one's line (Purè e Ragù: Ragù × 1, Purè × 1). Pure.
 */
export function variantAsKin(
  baseId: string,
  base: readonly Part[],
  resolved: readonly Part[],
): { lines: Part[]; child: boolean } {
  const unit = (p: Part) => p.unit ?? "g";
  const at = (p: Part) => resolved.find((r) => r.partItemId === p.partItemId);
  const adds = base.every((b) => {
    const r = at(b);
    return (
      !!r &&
      unit(r) === unit(b) &&
      productOf(r) === productOf(b) &&
      Number(r.quantity ?? 0) >= Number(b.quantity ?? 0)
    );
  });
  if (!adds) return { lines: resolved.map((p) => ({ ...p })), child: false };
  const more = resolved.flatMap((r) => {
    const b = base.find((x) => x.partItemId === r.partItemId);
    if (!b) return [{ ...r }];
    const d = +(Number(r.quantity ?? 0) - Number(b.quantity ?? 0)).toFixed(3);
    return d > 0 ? [{ ...r, quantity: String(d) }] : [];
  });
  return {
    lines: [{ partItemId: baseId, quantity: "1", unit: null, defaults: {} }, ...more],
    child: true,
  };
}

/** An old variant converted: its new lines, whether it holds its base (`child`), the base it was a variant of. */
export type KinPlan = { id: string; baseId: string; lines: Part[]; child: boolean };

/**
 * Every old variant among these meals as kin (R-333): for each meal whose parent is a meal, the
 * lines `variantAsKin` gives, all from the state before any change, so a chain reads its old bases.
 * The caller writes each plan's lines, clears its parent and keeps the base as `basedOnId`. `items`
 * are the meals only. Pure.
 */
export function variantsToKin(
  items: ReadonlyMap<string, FamilyItem>,
  partsOf: (id: string) => readonly Part[],
): KinPlan[] {
  return [...items.values()]
    .filter((v) => v.parentId !== null && items.get(v.parentId)?.catalog === v.catalog)
    .map((v) => ({
      id: v.id,
      baseId: v.parentId!,
      ...variantAsKin(
        v.parentId!,
        resolveParts(v.parentId!, items, partsOf),
        resolveParts(v.id, items, partsOf),
      ),
    }));
}
