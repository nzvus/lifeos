/**
 * oggi/elenco/own-sources.ts — where the numbers of an open box come from (MOD-12): only the
 * thing's own, a typed pasto's, an ingrediente's or a marca's. The list says none of them.
 */
import { LABEL_FIELDS, readEstimateSources } from "@lifeos/core/food/catalog";
import { KIND_FIELDS } from "@lifeos/core/food/kinds";
import { MICRO_FIELDS } from "@lifeos/core/food/micros";
import type { NutrientsData } from "@lifeos/kit";

type Sources = Awaited<ReturnType<typeof readEstimateSources>>;
type Db = Parameters<typeof readEstimateSources>[0];
type Owner = Parameters<typeof readEstimateSources>[1];

const EVERY = [...LABEL_FIELDS, ...KIND_FIELDS, ...MICRO_FIELDS];

/** Every number of these typed pasti. */
export const readMealSources = (db: Db, owner: Owner, ids: readonly string[]) =>
  readEstimateSources(db, owner, ids, [], EVERY);

/** The label's numbers of the open food and of its brands (its kinds' and micros' are read). */
export const readLabelSources = (
  db: Db,
  owner: Owner,
  foods: readonly { foodId: string | null; productId: string | null }[],
  open: string,
) =>
  readEstimateSources(
    db,
    owner,
    foods.flatMap((f) => (f.foodId === open ? [f.productId ?? open] : [])),
    [],
    LABEL_FIELDS,
  );

/** One item's own: a brand's without its food's, a confezione's own label (`over`) aside. */
export function ownSources(
  read: { all: Sources; labels: Sources } | undefined,
  id: string | undefined,
  over: Record<string, number> = {},
): Pick<NutrientsData, "sources"> {
  if (!read || !id) return {};
  const mine = { ...read.all.get(id), ...read.labels.get(id) };
  return { sources: without(mine, Object.keys(over)) };
}

/** A food's box without the fields its brands hold: their source is theirs (ADR-0068). */
export const heldAside = (
  data: NutrientsData,
  held: readonly string[] | null,
): NutrientsData =>
  held && data.sources ? { ...data, sources: without(data.sources, held) } : data;

const without = <T>(of: Readonly<Record<string, T>>, out: readonly string[]) =>
  Object.fromEntries(Object.entries(of).filter(([f]) => !out.includes(f)));
