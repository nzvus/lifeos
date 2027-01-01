/**
 * The marca a form or a code makes with its confezione, and a form sent again after a lost answer
 * (ADR-0070): what it made the first time holds what is typed now. The actions are `food-actions.ts`.
 */
import { F } from "@lifeos/kit";
import { thingOnce } from "@lifeos/core/catalog/once";
import type { Db } from "@lifeos/core/db/db";
import { SNAPSHOT_FIELDS } from "@lifeos/core/food/choices";
import type { ValueSources } from "@lifeos/core/food/edit";
import { makeWithPack, packAgain, type Made } from "@lifeos/core/food/make-with-pack";
import { isPackName } from "@lifeos/core/food/pack-name";
import type { Owner } from "@lifeos/core/identity/owner";
import { act } from "@lifeos/core/verbs";

/** A pack's name, its size written with its unit («500 g»); null for a size that makes none. */
export function packName(
  size: string | null | undefined,
  unit: "g" | "ml",
): string | null {
  const name = size ? F.num(Number(size), unit) : "";
  return isPackName(name) ? name : null;
}

/**
 * A form sent again after an answer that never came: what it made holds its name and its label as
 * typed now (no `label`: its name alone). False when the name is another's.
 */
export async function typedAgain(
  db: Db,
  owner: Owner,
  type: "food" | "product",
  id: string,
  name: string,
  label?: Readonly<Record<string, string>>,
): Promise<boolean> {
  const values = Object.fromEntries(
    label ? SNAPSHOT_FIELDS.map((f) => [f, label[f] ? Number(label[f]) : null]) : [],
  );
  const r = await act(db, owner, "edit", type, id, { name, values });
  if (!r.ok && r.refused !== "name_taken") throw new Error("typedAgain: " + r.refused);
  return r.ok;
}

/**
 * The brand a scan or a package brings (ADR-0060), for the food made or there already («marca non
 * indicata» with no name): its format named by its size («500 g»), with the barcode. A code with no
 * size (Open Food Facts gives none) makes no pack: it stays on the brand made here (W-201). Null when
 * there is none of the three.
 */
export function brandWithPack(
  unit: "g" | "ml",
  brand: string,
  size: string | null,
  barcode: string | null,
  values: Readonly<Record<string, string>> = {},
  sources?: ValueSources,
) {
  if (!brand && !size && !barcode) return null;
  const name = packName(size, unit);
  return {
    brand: brand || "marca non indicata",
    values: { ...values },
    ...(sources ? { sources } : {}),
    ...(!name && barcode ? { barcode } : {}),
    pack: name ? { name, unit, size, barcode } : null,
  };
}

/**
 * A marca made on an ingrediente once (ADR-0070): `id` its own, made by the screen. Asked again after
 * an answer that never came, `typed` writes what was typed since on the one there, or refuses it.
 */
export const brandOnce = (
  db: Db,
  owner: Owner,
  foodId: string,
  brand: ReturnType<typeof brandWithPack>,
  id: string | undefined,
  /** None: made of its name alone, in place. */
  typed?: (db: Db, owner: Owner, id: string) => Promise<"taken" | "pack" | null>,
) =>
  thingOnce<Made>(
    db,
    owner,
    id,
    (id) => makeWithPack(db, owner, { food: { id: foodId }, brand, typed: !!typed }, id),
    async (id) =>
      (await typed?.(db, owner, id)) ?? { id: foodId, brand: { id, made: true } },
    (r) => typeof r === "string" || (r.brand?.id === id && !r.brand?.made),
    typed ? undefined : brand?.brand,
  );

/** The marca a form made, sent again: its name, its `label` when the form has one, its confezione. */
export const typedBrand =
  (
    its: NonNullable<ReturnType<typeof brandWithPack>>,
    label?: Readonly<Record<string, string>>,
  ) =>
  async (db: Db, owner: Owner, id: string) =>
    !(await typedAgain(db, owner, "product", id, its.brand, label))
      ? "taken"
      : (await packAgain(db, owner, id, its.pack))
        ? null
        : "pack";
