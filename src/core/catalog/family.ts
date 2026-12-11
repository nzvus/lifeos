/**
 * core/catalog/family.ts — the family model of every catalog object
 * (dossiers/objects.md §4–§5). An item's `parentId` is a *level*: its parent is in the catalog
 * above (food › product › format). A pasto's parents are its lines (genitori e figli: MOD-23,
 * ADR-0065), `basedOnId` is provenance only («Parti da…»). The old *variant* — a parent in the
 * same catalog, storing only its differences (ADR-0060) — is no longer made or read by the app
 * (his 27 Nov §333, R-333): `basesOf`, `variantParts` and `resolveParts` stay only so that
 * `variantsToKin` can turn an old one into a figlio (the script, an old export loaded). Pure.
 */

export type FamilyItem = { id: string; catalog: string; parentId: string | null };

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

/** How deep parent lines expand (ADR-0065, the same bound as variants). */
export const MAX_KIN_DEPTH = 3;

const productOf = (p: Part) => {
  const x = p.defaults["preferredProduct"];
  return typeof x === "string" ? x : null;
};
/** A food line's identity: the food, its unit and its preferred product. */
export const lineKey = (p: Part) =>
  p.partItemId + "|" + (p.unit ?? "g") + "|" + (productOf(p) ?? "");

/**
 * A pasto's foods with its parent lines expanded (MOD-23, ADR-0065): a line whose item is another
 * pasto counts as that pasto's foods × the line's quantity, at any depth up to three; a line in a
 * loop or deeper is left out. Equal foods (same unit and product) are summed, in first-seen order.
 * `partsOf` gives a pasto's own parts, null for an item that is not a pasto. Pure.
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
      const key = lineKey(p);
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
 * A pasto's lines once a stored parent is let go (MOD-23; his W-28, Q-117 (a)): the parent's line
 * leaves and its foods × k become the pasto's own, added to the same food where it had one — the
 * foods unchanged, only the link gone. Null when the parent is not a pasto held as a line. Pure.
 */
export function letGo(
  mine: readonly Part[],
  parentId: string,
  partsOf: (id: string) => readonly Part[] | null,
): Part[] | null {
  const line = mine.find((p) => p.partItemId === parentId);
  // only a pasto is a genitore: a cibo held as a line has no foods to give back
  if (!line || partsOf(parentId) === null) return null;
  const k = Number(line.quantity ?? 1);
  const at = mine.indexOf(line);
  const next: Part[] = mine.filter((p) => p !== line).map((p) => ({ ...p }));
  // the foods it had no line of take the parent's place, in the parent's order
  const fresh: Part[] = [];
  for (const food of expandParts(parentId, partsOf)) {
    const q = Number(food.quantity ?? 0) * k;
    // the same food the pasto already holds (a food line, not a pasto): one line, summed
    const had = next.find(
      (p) => partsOf(p.partItemId) === null && lineKey(p) === lineKey(food),
    );
    if (had) had.quantity = String(+(Number(had.quantity ?? 0) + q).toFixed(3));
    else fresh.push({ ...food, quantity: String(+q.toFixed(3)) });
  }
  next.splice(at, 0, ...fresh);
  return next;
}

export type Kin = { id: string; k: number; stored: boolean };

/**
 * Each pasto's parents (MOD-23): the ones stored as its lines, and the ones found — P is a parent
 * of C when every food of P (at least two) is in C's expanded foods, same unit and product, at
 * P's quantity × one common k (within 2 %). Two pasti with the same foods are kin only when k ≠ 1
 * (the smaller is the parent); equal ones are twins, not kin. Of the found ones only the largest
 * are kept and never two sharing a food, so a parent of a parent is not a parent too. Pure.
 */
export function kinship(
  pasti: readonly { id: string; own: readonly Part[]; foods: readonly Part[] }[],
): Map<string, Kin[]> {
  const ids = new Set(pasti.map((x) => x.id));
  const ratio = (parent: readonly Part[], child: readonly Part[]): number | null => {
    if (parent.length < 2) return null;
    let k: number | null = null;
    for (const p of parent) {
      const c = child.find((x) => lineKey(x) === lineKey(p));
      if (!c || !Number(p.quantity) || !Number(c.quantity)) return null;
      const r = Number(c.quantity) / Number(p.quantity);
      if (k === null) k = r;
      else if (Math.abs(r - k) / k > 0.02) return null;
    }
    return k;
  };
  const out = new Map<string, Kin[]>();
  for (const c of pasti) {
    const stored: Kin[] = c.own
      .filter((p) => ids.has(p.partItemId))
      .map((p) => ({ id: p.partItemId, k: Number(p.quantity ?? 1), stored: true }));
    const found: { id: string; k: number; foods: readonly Part[] }[] = [];
    for (const p of pasti) {
      if (p.id === c.id || stored.some((s) => s.id === p.id)) continue;
      const k = ratio(p.foods, c.foods);
      if (k === null) continue;
      if (p.foods.length === c.foods.length && k < 1.02) continue; // twins, or c is the smaller
      found.push({ id: p.id, k: +k.toFixed(2), foods: p.foods });
    }
    found.sort((a, b) => b.foods.length - a.foods.length);
    const taken = new Set(
      stored.flatMap((s) => pasti.find((x) => x.id === s.id)?.foods.map(lineKey) ?? []),
    );
    const kept: Kin[] = [];
    for (const f of found) {
      if (f.foods.some((x) => taken.has(lineKey(x)))) continue;
      f.foods.forEach((x) => taken.add(lineKey(x)));
      kept.push({ id: f.id, k: f.k, stored: false });
    }
    if (stored.length + kept.length > 0) out.set(c.id, [...stored, ...kept]);
  }
  return out;
}

/** How far apart a near genitore's ratios may be (his «yc» on Q-193 (a), 1 Dec): ±10 %. */
export const NEAR = 0.1;

/**
 * Each pasto's near genitore, offered and never linked by itself (his W-28, Q-117 (a), Q-193
 * (a)): a pasto P that is not already its kin, every food of P (at least two) in it, the ratios
 * within ±`NEAR` of each other (beyond MOD-23's 2 %), no food shared with its genitori, not its
 * twin, not a loop. k is the smallest ratio (two decimals, as stored), so P × k never holds more
 * of a food than the pasto does: linked, its totals are unchanged. The one with the most foods, then the closest. Pure.
 */
export function nearKin(
  pasti: readonly { id: string; foods: readonly Part[] }[],
  kin: ReadonlyMap<string, Kin[]>,
  tol = NEAR,
): Map<string, { id: string; k: number }> {
  const byId = new Map(pasti.map((x) => [x.id, x]));
  const out = new Map<string, { id: string; k: number }>();
  for (const c of pasti) {
    const mine = kin.get(c.id) ?? [];
    const taken = new Set(mine.flatMap((m) => byId.get(m.id)?.foods.map(lineKey) ?? []));
    let best: { id: string; k: number; n: number; spread: number } | null = null;
    for (const p of pasti) {
      if (p.id === c.id || p.foods.length < 2 || mine.some((m) => m.id === p.id))
        continue;
      // c already a genitore of p: linking p to c would loop
      if ((kin.get(p.id) ?? []).some((m) => m.id === c.id)) continue;
      const rs: number[] = [];
      for (const f of p.foods) {
        const h = c.foods.find((x) => lineKey(x) === lineKey(f));
        if (!h || !Number(f.quantity) || !Number(h.quantity) || taken.has(lineKey(f)))
          break;
        rs.push(Number(h.quantity) / Number(f.quantity));
      }
      if (rs.length !== p.foods.length) continue;
      const lo = Math.min(...rs);
      const spread = Math.max(...rs) / lo - 1;
      if (spread > tol) continue;
      // the same foods at about the same amounts: twins, not kin (MOD-23)
      if (p.foods.length === c.foods.length && Math.abs(lo - 1) <= tol) continue;
      // two decimals, as a part's quantity is stored (numeric(10, 2)); what × k leaves of a food
      // stays the pasto's own line (0,83 × 60 g of avena leaves 0,2 g of its 50 g)
      const k = Math.floor(lo * 100) / 100;
      if (!(k > 0)) continue;
      if (
        !best ||
        p.foods.length > best.n ||
        (p.foods.length === best.n && spread < best.spread)
      )
        best = { id: p.id, k, n: p.foods.length, spread };
    }
    if (best) out.set(c.id, { id: best.id, k: best.k });
  }
  return out;
}

/** The children of each pasto: the inverse of `kinship`. */
export function childrenOf(kin: ReadonlyMap<string, Kin[]>): Map<string, Kin[]> {
  const out = new Map<string, Kin[]>();
  for (const [child, parents] of kin)
    for (const p of parents)
      out.set(p.id, [...(out.get(p.id) ?? []), { id: child, k: p.k, stored: p.stored }]);
  return out;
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
 * When it only adds to its base — every base food kept, same unit and marca, never less — it is a
 * **figlio**: the base × 1, then what it adds (a food it raises, by the difference). Otherwise
 * (a food removed or lowered, another marca) its resolved lines become its own: a pasto among
 * them is then its parent line (Purè e Ragù: Ragù × 1, Purè × 1). Pure.
 */
export function variantAsKin(
  baseId: string,
  base: readonly Part[],
  resolved: readonly Part[],
): { lines: Part[]; figlio: boolean } {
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
  if (!adds) return { lines: resolved.map((p) => ({ ...p })), figlio: false };
  const more = resolved.flatMap((r) => {
    const b = base.find((x) => x.partItemId === r.partItemId);
    if (!b) return [{ ...r }];
    const d = +(Number(r.quantity ?? 0) - Number(b.quantity ?? 0)).toFixed(3);
    return d > 0 ? [{ ...r, quantity: String(d) }] : [];
  });
  return {
    lines: [{ partItemId: baseId, quantity: "1", unit: null, defaults: {} }, ...more],
    figlio: true,
  };
}

/** An old variant converted: its new lines, whether it is a figlio, the base it was a variant of. */
export type KinPlan = { id: string; baseId: string; lines: Part[]; figlio: boolean };

/**
 * Every old variant among these pasti as kin (R-333): for each pasto whose parent is a pasto, the
 * lines `variantAsKin` gives, all from the state before any change, so a chain reads its old bases.
 * The caller writes each plan's lines, clears its parent and keeps the base as `basedOnId`. `items`
 * are the pasti only. Pure.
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
