"use server";
/**
 * A food's and a prodotto's create forms (`/cibo/cibo/nuovo`, `/cibo/prodotto/nuovo?di=`; PAT-04,
 * PAT-11) and the food page's «In casa» (dossiers/pantry.md §6): the form checked by core, then
 * written. Its values are edited in place through `core/verbs` (PAT-13), not here.
 */
import { revalidatePath } from "next/cache";
import { F, ungrouped } from "@lifeos/kit";
import { redirect } from "next/navigation";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import type { Db } from "@lifeos/core/db/db";
import type { Owner } from "@lifeos/core/identity/owner";
import { typedAmount } from "@/features/library/pantry";
import { amountCents } from "@/features/money/movement-form";
import { madeOf } from "@/features/typed-over";
import { thingOnce } from "@lifeos/core/catalog/once";
import { logCount, logPurchase } from "@lifeos/core/pantry";
import { SNAPSHOT_FIELDS } from "@lifeos/core/food/choices";
import {
  checkFood,
  createFood,
  createFormat,
  createProductFrom,
  packMade,
  readFoodByBarcode,
  readFoodName,
  setEstimate,
  setPackPrice,
  setPackSize,
  type ValueSources,
  type FoodValueError,
} from "@lifeos/core/food/edit";
import { makeIntake, makeWithPack, type Made } from "@lifeos/core/food/make-with-pack";
import { act } from "@lifeos/core/verbs";
import { removeBrand, removePack, type Removed } from "@lifeos/core/food/remove";
import { revertToken, withUndo } from "@/app/_server/undo";
import { isValidGtin } from "@lifeos/core/food/barcode";
import { typedIntake } from "@lifeos/core/food/intake";
import { setSource } from "@lifeos/core/food/set-source";
import type { SourceKind } from "@lifeos/core/food/source";
import { isPackName } from "@lifeos/core/food/pack-name";
import { fetchOff } from "@/app/_server/openfoodfacts";
import { dryRun } from "@lifeos/core/db/dry-run";
import { readLibrary } from "../../../oggi/elenco/library-data";
import type { BarcodeAnswer, CodeOffer } from "@/features/library/code-band";
import { OFF_EXTRAS, offSource, type OffPrefill } from "@lifeos/core/food/off";
import { mealKindDoubts } from "@lifeos/core/food/typed-doubt";
import { savedDoubt } from "@/features/food/doubt-words";
import { ownerClock } from "@/app/_server/clock";
import { logicalDay } from "@lifeos/core/engines/time";
import { readFoodChoices } from "@lifeos/core/food/catalog";
import { likelyFoods } from "@/features/library/library";
import { RECIPE_WORDS } from "@/features/food/composer";
import { food as foodWords } from "@/i18n/food";
import { foodGrouped } from "@/features/library/food-grouped";
import type { FoodFormState } from "@/features/library/FoodForm";

const WORDS: Record<FoodValueError, string> = {
  number: "Scrivi un numero, per esempio 13 o 13,5.",
  too_much: "È troppo per 100 g: controlla il numero.",
  nova: "NOVA va da 1 a 4.",
};

/** A pack's name, its size written with its unit («500 g»); null for a size that makes none. */
function packName(size: string | null | undefined, unit: "g" | "ml"): string | null {
  const name = size ? F.num(Number(size), unit) : "";
  return isPackName(name) ? name : null;
}

/** The name of a live food this one likely repeats (ADR-0060 slice f), or null. */
async function nearFood(
  db: Awaited<ReturnType<typeof getDb>>,
  owner: Awaited<ReturnType<typeof requireOwner>>,
  name: string,
  /** The one this very ask made, its answer lost: never its own likely repeat. */
  made: string | undefined,
): Promise<string | null> {
  const { clock } = await ownerClock();
  const near = likelyFoods(
    name,
    await readFoodChoices(db, owner, logicalDay(new Date(), clock)),
  );
  return near.find((f) => f.foodId !== made)?.name ?? null;
}

/**
 * A form sent again after an answer that never came: what it made holds its name and its label as
 * typed now. False when the name is another's.
 */
async function typedAgain(
  db: Db,
  owner: Owner,
  type: "food" | "product",
  id: string,
  name: string,
  label: Readonly<Record<string, string>>,
): Promise<boolean> {
  const values = Object.fromEntries(
    SNAPSHOT_FIELDS.map((f) => [f, label[f] ? Number(label[f]) : null]),
  );
  const r = await act(db, owner, "edit", type, id, { name, values });
  if (!r.ok && r.refused !== "name_taken") throw new Error("typedAgain: " + r.refused);
  return r.ok;
}

/** A number of the food's form as typed, without the dots of its thousands (door-7). */
const typedIn = (form: Record<string, string>, field: string) =>
  ungrouped(form[field] ?? "", foodGrouped(field));

/** «Nuovo cibo»: creates it, then its page (or back to the composer). */
export async function saveFood(
  /** Where a new food goes once made (the composer), checked by the page. */
  back: string | null,
  prev: FoodFormState,
  data: FormData,
): Promise<FoodFormState> {
  const owner = await requireOwner();
  const form: Record<string, string> = {};
  for (const [k, v] of data.entries()) if (typeof v === "string") form[k] = v;
  const again = (errors: Record<string, string>) => ({
    errors,
    values: form,
    n: prev.n + 1,
  });
  const checked = checkFood(
    form["name"] ?? "",
    Object.fromEntries(SNAPSHOT_FIELDS.map((f) => [f, typedIn(form, f)])),
  );
  if (!checked.ok) {
    const errors: Record<string, string> = {};
    if (checked.name)
      errors["name"] = RECIPE_WORDS[checked.name].replace("pasto", "cibo");
    for (const [f, code] of Object.entries(checked.at)) errors[f] = WORDS[code];
    return again(errors);
  }
  const db = await getDb();
  // A likely duplicate is said once (ADR-0060 slice f); saving again goes on.
  const id = madeOf(data);
  const near =
    form["twinOk"] !== "yes" ? await nearFood(db, owner, checked.name, id) : null;
  if (near)
    return {
      errors: {
        name:
          "Esiste già «" +
          near +
          "»: se è una sua marca, aggiungila dalla sua pagina («+ Marca»). Se è un’altra cosa, premi di nuovo Salva.",
      },
      values: { ...form, twinOk: "yes" },
      n: prev.n + 1,
    };
  // What the barcode filled beyond the label (FOOD-48): micros, caffeine, the package.
  const extra: Record<string, string> = {};
  const bad: Record<string, string> = {};
  for (const k of [...Object.keys(OFF_EXTRAS).map((x) => "x." + x), "packageSize"]) {
    const raw = typedIn(form, k).trim().replace(",", ".");
    if (raw === "") continue;
    if (!/^\d{1,6}(\.\d{1,3})?$/.test(raw)) bad[k] = WORDS.number;
    else extra[k.replace(/^x\./, "")] = raw;
  }
  const brand = (form["brand"] ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
  if (Object.keys(bad).length > 0) return again(bad);
  const unit = form["unit"] === "ml" ? "ml" : "g";
  const barcode = isValidGtin(form["barcode"] ?? "") ? form["barcode"]! : null;
  const { packageSize, ...values } = extra;
  // a code is a pack's, and a pack is named by its size (FD-03, W-201): asked, never «confezione»
  if ((barcode || packageSize) && !packName(packageSize, unit))
    return again({ packageSize: foodWords.brands.packBad });
  // The brand is the food's first product (its values are the food's); the package and
  // the barcode are its format (ADR-0060: a barcode is one size of one product).
  const food = {
    ...({ name: checked.name, unit, barcode: null } as const),
    ...{ values: checked.values, extra: values },
  };
  const its = brandWithPack(unit, brand, packageSize ?? null, barcode);
  const made = await thingOnce<Made>(
    db,
    owner,
    id,
    (id) => makeWithPack(db, owner, { food, brand: its }, id),
    async (id) => {
      if (!(await typedAgain(db, owner, "food", id, food.name, food.values)))
        return "taken";
      for (const [field, num] of Object.entries(values))
        await setEstimate(db, owner, id, field, num);
      // its marca is there already, or was typed since
      if (its) await makeWithPack(db, owner, { food: { id }, brand: its });
      return { id, brand: null };
    },
  );
  if (typeof made === "string")
    return again({ name: "Hai già un ingrediente con questo nome." });
  revalidatePath("/", "layout");
  redirect(back ?? "/cibo/cibo/" + made.id);
}

/** Saves «Nuovo prodotto» of a food: the brand and the label's values. */
export async function saveProduct(
  foodId: string,
  prev: FoodFormState,
  data: FormData,
): Promise<FoodFormState> {
  const owner = await requireOwner();
  const form: Record<string, string> = {};
  for (const [k, v] of data.entries()) if (typeof v === "string") form[k] = v;
  const again = (errors: Record<string, string>) => ({
    errors,
    values: form,
    n: prev.n + 1,
  });
  const checked = checkFood(
    form["name"] ?? "",
    Object.fromEntries(SNAPSHOT_FIELDS.map((f) => [f, typedIn(form, f)])),
  );
  if (!checked.ok) {
    const errors: Record<string, string> = {};
    if (checked.name) errors["name"] = "Scrivi la marca, per esempio Lidl.";
    for (const [f, code] of Object.entries(checked.at)) errors[f] = WORDS[code];
    return again(errors);
  }
  const db = await getDb();
  const barcode = isValidGtin(form["barcode"] ?? "") ? form["barcode"]! : null;
  const typed = typedIn(form, "packageSize").trim().replace(",", ".");
  const size = /^\d+(\.\d+)?$/.test(typed) ? typed : null;
  const unit = form["unit"] === "ml" ? "ml" : "g";
  if ((barcode || typed) && !packName(size, unit))
    return again({ packageSize: foodWords.brands.packBad });
  // From a scan («È una marca di un tuo cibo?»): a brand it already has gets a new format.
  const brand = brandWithPack(unit, checked.name, size, barcode, checked.values);
  const made = await brandOnce(db, owner, foodId, brand, madeOf(data), async (id) => {
    if (!(await typedAgain(db, owner, "product", id, checked.name, checked.values)))
      return "taken";
    const pack = brand?.pack && (await createFormat(db, owner, id, brand.pack));
    // «taken» with no code to hold is the confezione it made
    return pack === "taken" && barcode ? "pack" : null;
  });
  if (made === "gone") return again({ form: "Questo ingrediente non c’è più." });
  if (made === "taken") return again({ name: "Questo ingrediente ha già questa marca." });
  if (made === "pack") return again({ packageSize: foodWords.brands.packTaken });
  revalidatePath("/", "layout");
  redirect("/cibo/cibo/" + foodId);
}

/**
 * The brand a scan or a package brings (ADR-0060), for the food made or there already («marca non
 * indicata» with no name): its format named by its size («500 g»), with the barcode. A code with no
 * size (Open Food Facts gives none) makes no pack: it stays on the brand made here (W-201). Null when
 * there is none of the three.
 */
function brandWithPack(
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
const brandOnce = (
  db: Db,
  owner: Owner,
  foodId: string,
  brand: ReturnType<typeof brandWithPack>,
  id: string | undefined,
  /** None: made of its name alone, in place. */
  typed?: (id: string) => Promise<"taken" | "pack" | null>,
) =>
  thingOnce<Made>(
    db,
    owner,
    id,
    (id) => makeWithPack(db, owner, { food: { id: foodId }, brand }, id),
    async (id) => (await typed?.(id)) ?? { id: foodId, brand: { id, made: true } },
    (r) => typeof r === "string" || (r.brand?.id === id && !r.brand?.made),
    typed ? undefined : brand?.brand,
  );

/**
 * «+» on a food's brands in its box (his §197): a new brand from the most used one (`fromId`);
 * null when made, else why not, in his words.
 * Here and on every add below, `id` is its own, made at the tap (ADR-0070): tried again after an
 * answer that never came, it is the one stored.
 */
export async function addBrand(
  foodId: string,
  name: string,
  fromId: string | null,
  id?: string,
): Promise<string | null> {
  const db = await getDb();
  const owner = await requireOwner();
  const made = await thingOnce(
    db,
    owner,
    id,
    (id) => createProductFrom(db, owner, foodId, name, fromId, id),
    (id) => ({ id }),
    undefined,
    name,
  );
  if (made === "taken") return foodWords.brands.taken;
  if (made === "gone") return foodWords.brands.gone;
  revalidatePath("/", "layout");
  return null;
}

/**
 * A brand's packs in its box (his §221): a size typed adds a pack (`productId`) or changes one
 * (`formatId`), its name the size itself («750 g»). Null when done, else why not.
 */
export async function addPack(
  productId: string,
  size: number,
  unit: "g" | "ml",
  id?: string,
): Promise<string | null> {
  if (!(size > 0)) return foodWords.brands.packBad;
  const db = await getDb();
  const owner = await requireOwner();
  const pack = { name: F.num(size, unit), unit, size: String(size), barcode: null };
  const made = await thingOnce(
    db,
    owner,
    id,
    (id) => createFormat(db, owner, productId, pack, id),
    (id) => id,
    (r) => !packMade(r),
    pack.name,
  );
  if (made === "taken") return foodWords.brands.packTaken;
  if (made === "name") return foodWords.brands.packBad;
  if (!made) return foodWords.brands.gone;
  revalidatePath("/", "layout");
  return null;
}

/** A change made in place: its «Annulla» token, or why not, in words. */
type Undoable =
  { ok: true; undo: string | null; doubt?: string } | { ok: false; refused: string };

/**
 * A pack's price typed in its box, in € (his Q-52 (a)): a purchase of it today; null when done,
 * else why not; `undo` puts back what that day had (none: taken out).
 */
export async function packPrice(formatId: string, euros: number): Promise<Undoable> {
  if (!(euros >= 0) || euros > 1000)
    return { ok: false, refused: foodWords.brands.priceBad };
  const owner = await requireOwner();
  const db = await getDb();
  const { clock } = await ownerClock();
  const day = logicalDay(new Date(), clock);
  const { value, undo } = await withUndo(owner, () =>
    setPackPrice(db, owner, formatId, Math.round(euros * 100), day),
  );
  if (value === "gone") return { ok: false, refused: foodWords.brands.gone };
  revalidatePath("/", "layout");
  return { ok: true, undo };
}

/** A pack's size changed: its undo gives back its name too, a word stored before (W-201). */
export async function setPack(
  formatId: string,
  size: number,
  unit: "g" | "ml",
): Promise<Undoable> {
  const no = (refused: string) => ({ ok: false as const, refused });
  if (!(size > 0)) return no(foodWords.brands.packBad);
  const owner = await requireOwner();
  const db = await getDb();
  const { value, undo } = await withUndo(owner, () =>
    setPackSize(db, owner, formatId, String(size), F.num(size, unit)),
  );
  if (value === "name") return no(foodWords.brands.packBad);
  if (!value) return no(foodWords.brands.gone);
  revalidatePath("/", "layout");
  return { ok: true, undo };
}

/**
 * The bin of a held brand (Q-463 (M1), PAT-13, MOD-20): it and its packs deleted when no
 * line and no price names them, else archived; what was done, and the toast's «Annulla» token.
 */
export async function binBrand(productId: string): Promise<Binned> {
  return binned((db, owner) => removeBrand(db, owner, productId));
}

/** The bin of a held confezione (Q-463 (M1)): the same rule, on it alone. */
export async function binPack(formatId: string): Promise<Binned> {
  return binned((db, owner) => removePack(db, owner, formatId));
}

type Binned = (Removed & { undo: string | null }) | { refused: string };

async function binned(
  remove: (db: Db, owner: Owner) => Promise<Removed | "gone">,
): Promise<Binned> {
  const owner = await requireOwner();
  const db = await getDb();
  const { value, undo } = await withUndo(owner, () => remove(db, owner));
  if (value === "gone") return { refused: foodWords.brands.gone };
  revalidatePath("/", "layout");
  return { ...value, undo };
}

/** «Annulla» on a bin's toast: its rows as they were (PAT-21, Q-544 (a)). */
export async function binBack(token: string): Promise<boolean> {
  return revertToken(token);
}

/**
 * A kind or micro per 100 of a food or brand typed in place (his §224); null takes it away. Its
 * undo puts back the stored row, its source and confidence too (undo-2).
 */
export async function estimateSet(
  itemId: string,
  field: string,
  value: number | null,
): Promise<Undoable> {
  const no = (refused: string) => ({ ok: false as const, refused });
  if (value !== null && !(value >= 0)) return no(foodWords.brands.estimateBad);
  const owner = await requireOwner();
  const db = await getDb();
  const { value: was, undo } = await withUndo(owner, () =>
    setEstimate(db, owner, itemId, field, value === null ? null : String(value)),
  );
  if (was === "gone") return no(foodWords.brands.gone);
  if (was === "field") return no(foodWords.brands.estimateBad);
  revalidatePath("/", "layout");
  // a typed pasto's box marks no doubt: its save says it
  return {
    ok: true,
    undo,
    ...savedDoubt(await mealKindDoubts(db, owner, itemId, field)),
  };
}

/** Where one number of an ingrediente, a marca or a typed pasto comes from, said in its tile (MOD-12). */
export async function sourceSet(
  itemId: string,
  field: string,
  source: SourceKind,
): Promise<Undoable> {
  const owner = await requireOwner();
  const db = await getDb();
  const { value, undo } = await withUndo(owner, () =>
    setSource(db, owner, "item", itemId, field, source),
  );
  if (!value) return { ok: false, refused: foodWords.brands.gone };
  revalidatePath("/", "layout");
  return { ok: true, undo };
}

/**
 * A barcode asked in the band (his §226): one of his foods first, else Open Food Facts (FD-90);
 * «bad» when the digits do not pass the check digit.
 */
export async function barcodeLookup(code: string): Promise<BarcodeAnswer> {
  if (!isValidGtin(code)) return { status: "bad" };
  const db = await getDb();
  const owner = await requireOwner();
  const mine = await readFoodByBarcode(db, owner, code);
  if (mine) {
    const name = await readFoodName(db, owner, mine);
    if (name) return { status: "mine", foodId: mine, name };
  }
  const off = await fetchOff(code);
  if (off.status !== "found") return { status: off.status };
  return { status: "found", name: off.prefill.name, brand: off.prefill.description };
}

/** Each value read from Open Food Facts by `code`, with where it comes from (MOD-12, W-201). */
const readBy = (code: string, values: Readonly<Record<string, string>>): ValueSources =>
  Object.fromEntries(Object.keys(values).map((f) => [f, offSource(code)]));

/**
 * «Aggiungi come marca» (his §226): the product Open Food Facts gives for `code` becomes a brand
 * of this food — its label's values, its pack and the code on it (ADR-0060); a field in `keep`
 * stays the food's (Q-464 (P1): a tile tapped in the preview keeps his value). "size": the brand
 * is there already and the code came with no size, so with no pack to go on (W-201); "taken": its
 * pack has another code.
 */
async function brandFromCode(
  db: Awaited<ReturnType<typeof getDb>>,
  owner: Awaited<ReturnType<typeof requireOwner>>,
  foodId: string,
  prefill: OffPrefill,
  barcode: string,
  keep: readonly string[],
  id?: string,
) {
  const brand = (prefill.description || prefill.name).slice(0, 80);
  const values = Object.fromEntries(
    SNAPSHOT_FIELDS.flatMap((f) =>
      prefill[f] && !keep.includes(f) ? [[f, prefill[f]]] : [],
    ),
  );
  const from = readBy(barcode, values);
  const size = prefill.packageSize || null;
  // a brand of that name already there: the code goes on it, its values stay as they are
  const its = brandWithPack(prefill.unit, brand, size, barcode, values, from);
  const made = await brandOnce(db, owner, foodId, its, id);
  if (made === "taken") return "size" as const;
  if (made === "pack") return "taken" as const;
  return made === "gone" ? made : { brand, made: made.brand! };
}

/**
 * The box as the code would leave it (Q-464 (P1), his W-163 (10) «una preview di come
 * apparirebbero tutti i dati cambiati»): the brand made and read in a transaction that is then
 * rolled back (`dryRun`), so every number is the app's own and nothing is written before
 * «Conferma».
 */
export async function offerFromCode(
  foodId: string,
  code: string,
  keep: string[],
): Promise<CodeOffer> {
  const W = foodWords.brands;
  const off = await fetchOff(code);
  if (off.status !== "found") return { say: W.codeGone };
  const owner = await requireOwner();
  const { clock, weights } = await ownerClock();
  const today = logicalDay(new Date(), clock);
  return dryRun(await getDb(), async (tx): Promise<CodeOffer> => {
    const r = await brandFromCode(tx, owner, foodId, off.prefill, code, keep);
    if (r === "gone") return { say: W.gone };
    if (r === "size") return { say: W.packBad };
    if (r === "taken") return { say: W.packTaken };
    const lib = await readLibrary(
      tx,
      owner,
      today,
      clock,
      weights,
      true,
      false,
      false,
      "foods",
      foodId,
    );
    const lower = r.brand.toLowerCase();
    const p = lib.row?.products?.find((x) =>
      r.made.made ? x.id === r.made.id : x.name.toLowerCase() === lower,
    );
    return lib.row && lib.opened && p
      ? { row: lib.row, view: lib.opened, key: p.key, taken: !r.made.made }
      : { say: W.gone };
  });
}

/** «Conferma» on the preview (Q-464 (P1)): written, the fields in `keep` left the food's. */
export async function addBrandFromCode(
  foodId: string,
  code: string,
  keep: string[] = [],
  id?: string,
): Promise<{ ok: boolean; say: string }> {
  const W = foodWords.brands;
  const off = await fetchOff(code);
  if (off.status !== "found") return { ok: false, say: W.codeGone };
  const db = await getDb();
  const owner = await requireOwner();
  const r = await brandFromCode(db, owner, foodId, off.prefill, code, keep, id);
  if (r === "gone") return { ok: false, say: W.gone };
  if (r === "size") return { ok: false, say: W.packBad };
  if (r === "taken") return { ok: false, say: W.packTaken };
  revalidatePath("/", "layout");
  return { ok: true, say: r.made.made ? W.code.added : W.code.onBrand(r.brand) };
}

/** «In casa»: back to the food's page; a wrong value comes back as `?dispensa=<field>`. */
const back = (foodId: string, error?: string) =>
  "/cibo/cibo/" + foodId + (error ? "?dispensa=" + error : "") + "#dispensa";

export async function bought(
  foodId: string,
  itemId: string,
  data: FormData,
): Promise<void> {
  const owner = await requireOwner();
  const str = (k: string) =>
    typeof data.get(k) === "string" ? (data.get(k) as string) : "";
  const quantity = typedAmount(str("quantity"), true);
  const packages = typedAmount(str("packages"), true);
  // read as money's own field reads it: «1.000», which may be one euro, is asked again
  const euro = str("price").trim();
  const price = euro === "" ? null : /^0+([.,]0*)?$/.test(euro) ? 0 : amountCents(euro);
  if (typeof quantity !== "string" || Number(quantity) <= 0)
    redirect(back(foodId, "quantity"));
  if (typeof packages === "number") redirect(back(foodId, "packages"));
  if (euro !== "" && price === null) redirect(back(foodId, "price"));
  const shop = str("shop").trim().slice(0, 60) || null;
  const { clock } = await ownerClock();
  const now = new Date();
  await logPurchase(
    await getDb(),
    owner,
    {
      itemId,
      day: logicalDay(now, clock),
      at: now,
      quantity,
      packages: packages as string | null,
      priceCents: price,
      shop,
    },
    madeOf(data),
  );
  revalidatePath("/", "layout");
  redirect(back(foodId));
}

export async function counted(foodId: string, data: FormData): Promise<void> {
  const owner = await requireOwner();
  const q = typedAmount(
    typeof data.get("left") === "string" ? (data.get("left") as string) : "",
    true,
  );
  if (typeof q !== "string") redirect(back(foodId, "left"));
  const { clock } = await ownerClock();
  const now = new Date();
  await logCount(
    await getDb(),
    owner,
    {
      foodId,
      day: logicalDay(now, clock),
      at: now,
      quantity: q,
    },
    madeOf(data),
  );
  revalidatePath("/", "layout");
  redirect(back(foodId));
}

/** What a food made in place answers (his §228, K2): its name, or why not in his words. */
export type MadeInPlace = { made: string } | { refused: string; twin?: true };

/** A food made in place of its name alone, once; `near`: why not, before it is made. */
async function madeByName(
  typed: string,
  id: string | undefined,
  make: (
    db: Db,
    owner: Owner,
    name: string,
    id?: string,
  ) => ReturnType<typeof createFood>,
  near?: (db: Db, owner: Owner, name: string) => Promise<string | null>,
): Promise<MadeInPlace> {
  const checked = checkFood(typed, {});
  if (!checked.ok)
    return {
      refused: RECIPE_WORDS[checked.name ?? "empty"].replace("pasto", "cibo"),
    };
  const { name } = checked;
  const db = await getDb();
  const owner = await requireOwner();
  const twin = await near?.(db, owner, name);
  if (twin) return { refused: foodWords.make.twin(twin), twin: true };
  const made = await thingOnce(
    db,
    owner,
    id,
    (id) => make(db, owner, name, id),
    (id) => ({ id }),
    undefined,
    name,
  );
  if (made === "taken") return { refused: foodWords.make.taken };
  revalidatePath("/", "layout");
  return { made: name };
}

/**
 * «+ Nuovo cibo» in the Library (his §226–§228, K2): a food of only its name, every value then
 * typed in its box. A likely duplicate is said once (`twinOk` false); Enter again makes it.
 */
export async function newFood(
  typed: string,
  twinOk: boolean,
  id?: string,
): Promise<MadeInPlace> {
  return madeByName(
    typed,
    id,
    (db, owner, name, id) =>
      createFood(db, owner, name, "g", {}, null, {}, undefined, id),
    twinOk ? undefined : (db, owner, name) => nearFood(db, owner, name, id),
  );
}

/**
 * «+ Nuova assunzione» (W-42, PAT-60, FD-64): its name and what one dose weighs, in one line; the
 * dose's name, its caffeina, creatina and kcal are then typed in its box (PAT-13).
 */
export async function newIntake(typed: string, id?: string): Promise<MadeInPlace> {
  const t = typedIntake(typed);
  if (!t) return { refused: foodWords.make.noDose };
  // no kcal, as the old form's empty field: energy-free until typed (FD-64)
  const its = { unit: t.unit, values: { kcal: "0" }, barcode: null, extra: {} };
  return madeByName(t.name, id, (db, owner, name, id) =>
    makeIntake(db, owner, { food: { name, ...its }, dose: t.dose }, id),
  );
}

/**
 * The barcode band of a new food (his §228, K2): what Open Food Facts gives for `code` becomes the
 * food — its name, its label's values and micros — and its brand carries the pack and the code
 * (ADR-0060), as the old «Nuovo cibo» page did.
 */
export async function newFoodFromCode(code: string, id?: string): Promise<MadeInPlace> {
  const off = await fetchOff(code);
  if (off.status !== "found") return { refused: foodWords.brands.codeGone };
  const p = off.prefill;
  const checked = checkFood(
    p.name,
    Object.fromEntries(SNAPSHOT_FIELDS.map((f) => [f, p[f] ?? ""])),
  );
  // a value past its maximum is left out, never the whole food (K3 will mark it)
  const values = checked.ok
    ? checked.values
    : Object.fromEntries(
        SNAPSHOT_FIELDS.flatMap((f) =>
          p[f] && !checked.at[f] ? [[f, p[f].replace(",", ".")]] : [],
        ),
      );
  const name = checked.ok ? checked.name : p.name.trim().slice(0, 40);
  if (!name) return { refused: foodWords.make.noName };
  const db = await getDb();
  const owner = await requireOwner();
  const extras = Object.fromEntries(
    Object.entries(p.extras).filter(([, v]) => v && /^\d{1,6}(\.\d{1,3})?$/.test(v)),
  ) as Record<string, string>;
  const from = readBy(code, { ...extras, ...values });
  const brand = (p.description || "").slice(0, 80);
  const it = {
    food: { name, unit: p.unit, values, barcode: null, extra: extras, sources: from },
    brand: brandWithPack(p.unit, brand, p.packageSize || null, code),
  };
  const made = await thingOnce<Made>(
    db,
    owner,
    id,
    (id) => makeWithPack(db, owner, it, id),
    (id) => ({ id, brand: null }),
    undefined,
    name,
  );
  if (typeof made === "string") return { refused: foodWords.make.taken };
  revalidatePath("/", "layout");
  return { made: name };
}
