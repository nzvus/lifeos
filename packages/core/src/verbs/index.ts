/**
 * core/verbs — every verb of patterns.md §2 as one function (PAT-24): `act(db, owner, verb,
 * type, id, payload)`, validated against the type's declaration in the registry (MOD-01), through
 * identity-taking queries (ADR-0057). No feature writes its own archive, delete or merge again.
 *
 * `act` is one verb of the door (`door.ts`): its reads and every write in one transaction, through
 * the Writer, a refusal after a write undoing them all. Its **undo** is the rows the door recorded
 * (Q-544 (a)): `undo` reverts them exactly, as every verb's «Annulla» (PAT-21; sealed for the
 * screen in `undo.ts`). A verb that is not undone (merge) answers `undo: null`, and its screen
 * asks first (PAT-73).
 *
 * Phase 3 builds the generic part only: names, declared fields, parts, family links. A type's
 * specialised values (nutrients, sets) stay in its folder (model.md §8); trackers (stored in
 * `kinds`) get archive, restore and their name here, the rest of their verbs when they move.
 */
import { and, asc, eq, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import * as z from "zod";
import type { Db } from "../db/db";
import {
  catalogItems,
  catalogParts,
  catalogValues,
  entries,
  entryLines,
  kinds,
} from "../db/schema";
import { isRead, keepSaid, readFrom } from "../catalog/keep-past";
import { mergeIn, mergePreview } from "../catalog/merge";
import { nameTooLong } from "../catalog/family";
import { liveTwin } from "../catalog/live";
import { time } from "../entries/inputs";
import { restoreEntryVerb, trashEntryVerb } from "../entries/trash";
import { detachIn } from "../food/kin";
import { isPackName } from "../food/pack-name";
import { mealCatalogs, readRecipeFamily } from "../food/recipes";
import { joinMealVerb } from "../food/way-verbs";
import { ownedBy, type Owner } from "../identity/owner";
import { catalogType, valuesSchema, type CatalogType, type Verb } from "../kinds/catalog";
import { BUILTIN_KINDS } from "../kinds/builtins";
import { defineVerb, run, within } from "./door";
import { stopsRepeat } from "../plans/blocks";
import { revert, type Change, type Writer } from "./writer";

export type Values = Record<string, string | number | boolean | null>;

export type Payloads = {
  create: { name: string; values?: Values; parentId?: string | null };
  startFrom: { name: string };
  /** `sources`: where each value came from (MOD-12), when not typed (`scripts/fill-foods.ts`). */
  edit: { name?: string; values?: Values; sources?: Sources };
  /** `id` is the one that goes; `into` the one that stays. */
  merge: { into: string };
  archive: Record<string, never>;
  restore: Record<string, never>;
  trash: Record<string, never>;
  delete: Record<string, never>;
  /** `type` is the catalog type made, `id` the entry it is made from (MOD-14). */
  saveAs: { name: string };
};
export type ActVerb = keyof Payloads;

/** A value's provenance (MOD-12): its source and confidence. */
type Sources = Record<string, { source: string; confidence: string }>;

/** What «Annulla» puts back (PAT-21): the rows the door recorded, before and after. */
export type Undo = Change[];

type Refusal =
  | "unknown_type"
  | "verb_not_allowed"
  | "invalid"
  | "not_found"
  | "name_taken"
  | "in_use"
  // archived, still in a meal or a ciclo: `detail` the meal's name when one holds it (Q-466)
  | "held"
  // «Annulla» of rows written again since (`revert`)
  | "changed";

export type VerbResult =
  /** `stops`: a repeat of the archived thing stops with it (PL-70). */
  | { ok: true; id: string; undo: Undo | null; stops?: true }
  | { ok: false; refused: Refusal; detail?: string; offer?: Verb };

const ENTRY_KINDS = new Set(BUILTIN_KINDS.map((k) => k.key));
const refuse = (refused: Refusal, detail?: string, offer?: Verb): VerbResult => ({
  ok: false,
  refused,
  ...(detail ? { detail } : {}),
  ...(offer ? { offer } : {}),
});
/** Done; its changes are its undo, filled in by `act`. */
const done = (id: string): VerbResult => ({ ok: true, id, undo: [] });

/** A refusal judged after a write: thrown, so the door's transaction writes nothing. */
class Refused extends Error {
  constructor(readonly result: VerbResult) {
    super("refused");
  }
}

type Ask = { verb: ActVerb; type: string; id: string | null; payload: unknown; at: Date };

/** `act` as a verb of the door: its command replays the same, `at` the time it stamps. */
export const actVerb = defineVerb({
  name: "act",
  input: z.object({
    verb: z.string(),
    type: z.string(),
    id: z.string().nullable(),
    payload: z.unknown(),
    at: time,
  }),
  write: async (w, ask, given): Promise<VerbResult> => {
    const r = await actIn(w, ask as Ask, given);
    if (!r.ok && w.changes.length) throw new Refused(r);
    return r;
  },
});

/** One verb on one thing (PAT-24). `type` is a registry key: a catalog type or an entry kind. */
export async function act<V extends ActVerb>(
  db: Db,
  owner: Owner,
  verb: V,
  type: string,
  id: string | null,
  payload: Payloads[V],
  /** The id of what a «create» makes, when the caller has one (ADR-0070). */
  made?: string,
): Promise<VerbResult> {
  try {
    const ask = { verb, type, id, payload, at: new Date() };
    const r = await run(db, owner, actVerb, ask, { id: made });
    if (!r.ok) return refuse("invalid", r.detail);
    const v = r.value;
    return v.ok && v.undo ? { ...v, undo: r.changes } : v;
  } catch (e) {
    if (e instanceof Refused) return e.result;
    throw e;
  }
}

/** «Annulla» (PAT-21): the rows a verb wrote, put back; `id` the first thing it names. */
export async function undo(db: Db, owner: Owner, u: Undo): Promise<VerbResult> {
  const r = await revert(db, owner, u);
  if (!r.ok) return refuse(r.refused);
  const row = u[0]?.after[0] ?? u[0]?.before[0];
  return { ok: true, id: String(row?.["id"] ?? row?.["itemId"] ?? ""), undo: null };
}

async function actIn(
  w: Writer,
  { verb, type, id, payload, at }: Ask,
  given: string | null,
): Promise<VerbResult> {
  const t = catalogType(type);
  if (!t) {
    if (!ENTRY_KINDS.has(type)) return refuse("unknown_type", type);
    return actOnEntry(w, verb, type, id, at);
  }
  if (!t.verbs.includes(verb)) return refuse("verb_not_allowed", verb);
  if (t.storage.table === "kinds") return actOnTracker(w, verb, id, payload, at);
  if (verb === "create") return create(w, t, payload as Payloads["create"], given);
  if (verb === "saveAs") return saveAs(w, t, id, payload as Payloads["saveAs"]);
  const item = id ? await readItem(w.db, w.owner, t, id) : null;
  if (!item || (item.deletedAt && verb !== "restore")) return refuse("not_found");
  // what was eaten of it says what it said (MOD-11, Q-691 (a))
  return keepSaid(w, movedBy(item, verb, payload), () =>
    onItem(w, t, item, { verb, payload, at }),
  );
}

/** The foods whose lines may read something else after this verb; a join keeps its own (`mergeIn`). */
function movedBy(item: Item, verb: ActVerb, payload: unknown): string[] {
  // a copy of an ingrediente is another one, with no past
  if (verb === "merge" || (verb === "startFrom" && !item.parentId)) return [];
  const p = payload as Payloads["edit"] | undefined;
  // its name too: a study's factors for its stati go by it (Q-449 (a))
  if (verb === "edit" && p?.name === undefined && !isRead(Object.keys(p?.values ?? {})))
    return [];
  return readFrom(item);
}

async function onItem(
  w: Writer,
  t: CatalogType,
  item: Item,
  { verb, payload, at }: Pick<Ask, "verb" | "payload" | "at">,
): Promise<VerbResult> {
  switch (verb) {
    case "startFrom":
      return startFrom(w, item, payload as Payloads["startFrom"]);
    case "edit":
      return edit(w, t, item, payload as Payloads["edit"]);
    case "merge":
      return merge(w, t, item, payload as Payloads["merge"], at);
    case "archive": {
      const stops = await stopsRepeat(w.db, w.owner, item.id);
      // the meals holding an archived one let it go, as a deleted one does (Q-447 (a), MOD-23):
      // restored, it comes back without its links
      for (const h of await mealHolders(w, item.id)) await detachIn(w, h.id, item.id);
      const r = await setState(w, item, { archivedAt: at });
      return r.ok && stops ? { ...r, stops } : r;
    }
    case "restore":
      // one step back: a deleted thing to where it was (the archive, if it was there; Q-466 (a)),
      // with the brands that went with it; an archived one to the lists, with the packs its bin
      // hid with it
      if (!item.deletedAt) return unarchive(w, item);
      await restoreOwnParts(w, item.id, item.deletedAt);
      return setState(w, item, { deletedAt: null });
    case "delete":
      return remove(w, item, at);
    default:
      return refuse("verb_not_allowed", verb);
  }
}

/** One catalog object as its ObjectPage shows it (PAT-30): name, state, declared values. */
type ObjectRead = {
  type: string;
  id: string;
  name: string;
  archived: boolean;
  values: Values;
};

/** Reads one live catalog object of the owner (PAT-04); null if not hers, gone or not one. */
export async function readObject(
  db: Db,
  owner: Owner,
  type: string,
  id: string,
): Promise<ObjectRead | null> {
  const t = catalogType(type);
  if (!t) return null;
  if (t.storage.table === "kinds") {
    const [k] = await db
      .select({ id: kinds.id, name: kinds.name, archivedAt: kinds.archivedAt })
      .from(kinds)
      .where(and(ownedBy(kinds, owner), eq(kinds.id, id)));
    return k
      ? { type: t.key, id: k.id, name: k.name, archived: !!k.archivedAt, values: {} }
      : null;
  }
  const item = await readItem(db, owner, t, id);
  if (!item || item.deletedAt) return null;
  const values = await readValues(
    db,
    owner,
    item.id,
    t.fields.map((f) => f.key),
  );
  return {
    type: t.key,
    id: item.id,
    name: item.name,
    archived: !!item.archivedAt,
    values,
  };
}

/**
 * The owner's live, not archived objects of one catalog type, by name (PAT-18's choices); `beside`:
 * only those under the same thing as this one (the marche of its ingrediente).
 */
export async function listObjects(
  db: Db,
  owner: Owner,
  type: string,
  beside?: string,
): Promise<{ id: string; name: string }[]> {
  const t = catalogType(type);
  if (!t) return [];
  if (t.storage.table === "kinds")
    return db
      .select({ id: kinds.id, name: kinds.name })
      .from(kinds)
      .where(and(ownedBy(kinds, owner), isNull(kinds.archivedAt)))
      .orderBy(asc(kinds.name));
  const rows = await db
    .select({ id: catalogItems.id, name: catalogItems.name })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        eq(catalogItems.catalog, t.storage.catalog),
        isNull(catalogItems.deletedAt),
        isNull(catalogItems.archivedAt),
        beside
          ? sql`${catalogItems.parentId} is not distinct from (select b.parent_id from ${catalogItems} b
              where b.id = ${beside} and b.user_id = ${owner.id})`
          : undefined,
      ),
    )
    .orderBy(asc(catalogItems.name));
  if (!t.storage.flag) return rows;
  const flagged = await db
    .select({ id: catalogValues.itemId })
    .from(catalogValues)
    .where(
      and(
        ownedBy(catalogValues, owner),
        eq(catalogValues.field, t.storage.flag),
        eq(catalogValues.bool, true),
      ),
    );
  const ok = new Set(flagged.map((f) => f.id));
  return rows.filter((r) => ok.has(r.id));
}

type Item = typeof catalogItems.$inferSelect;

async function readItem(
  db: Db,
  owner: Owner,
  t: CatalogType,
  id: string,
): Promise<Item | null> {
  if (t.storage.table !== "catalog_items") return null;
  const [row] = await db
    .select()
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        eq(catalogItems.id, id),
        eq(catalogItems.catalog, t.storage.catalog),
      ),
    );
  if (!row) return null;
  if (t.storage.flag) {
    const [flag] = await db
      .select({ bool: catalogValues.bool })
      .from(catalogValues)
      .where(
        and(
          ownedBy(catalogValues, owner),
          eq(catalogValues.itemId, id),
          eq(catalogValues.field, t.storage.flag),
        ),
      );
    if (flag?.bool !== true) return null;
  }
  return row;
}

/** One live name per catalog and parent (catalog_items_live_name_uq), asked before writing. */
const nameTaken = async (
  w: Writer,
  catalog: string,
  parentId: string | null,
  name: string,
  except?: string,
) => (await liveTwin(w.db, w.owner, catalog, name, parentId, except)) !== null;

const cleanName = (name: unknown) => (typeof name === "string" ? name.trim() : "");

const asColumns = (v: string | number | boolean) =>
  typeof v === "number"
    ? { num: String(v) }
    : typeof v === "boolean"
      ? { bool: v }
      : { text: v };

async function writeValues(
  w: Writer,
  itemId: string,
  values: Values,
  sources: Sources = {},
) {
  for (const [field, v] of Object.entries(values)) {
    await w.drop(
      catalogValues,
      and(eq(catalogValues.itemId, itemId), eq(catalogValues.field, field))!,
    );
    if (v !== null && v !== "")
      await w.add(catalogValues, [{ itemId, field, ...asColumns(v), ...sources[field] }]);
  }
}

async function readValues(
  db: Db,
  owner: Owner,
  itemId: string,
  fields: string[],
): Promise<Values> {
  const rows = fields.length
    ? await db
        .select()
        .from(catalogValues)
        .where(
          and(
            ownedBy(catalogValues, owner),
            eq(catalogValues.itemId, itemId),
            inArray(catalogValues.field, fields),
          ),
        )
    : [];
  const values: Values = Object.fromEntries(fields.map((f) => [f, null]));
  for (const r of rows)
    values[r.field] = r.num !== null ? Number(r.num) : (r.bool ?? r.text ?? null);
  return values;
}

async function create(
  w: Writer,
  t: CatalogType,
  p: Payloads["create"],
  given: string | null,
): Promise<VerbResult> {
  if (t.storage.table !== "catalog_items") return refuse("verb_not_allowed");
  const name = cleanName(p?.name);
  const values = valuesSchema(t).safeParse(p?.values ?? {});
  if (!name || nameTooLong(name) || !values.success)
    return refuse("invalid", values.error?.message);
  if (t.named === "weight" && !isPackName(name)) return refuse("invalid", "name");
  if (t.fields.some((f) => f.required && (p.values?.[f.key] ?? null) === null))
    return refuse("invalid", "required");
  const parentId = p.parentId ?? null;
  if (t.family.rule === "levels" && t.family.parent) {
    const parentType = catalogType(t.family.parent);
    if (
      !parentId ||
      !parentType ||
      !(await readItem(w.db, w.owner, parentType, parentId))
    )
      return refuse("invalid", "parent");
  } else if (parentId) return refuse("invalid", "parent");
  const { catalog, flag } = t.storage;
  // the name of the one this ask made already, its answer lost, is its own
  if (await nameTaken(w, catalog, parentId, name, given ?? undefined))
    return refuse("name_taken");
  const said = { catalog, name, parentId };
  const row = await w.addMade(catalogItems, given, said, isNull(catalogItems.deletedAt));
  const holds = { ...(values.data as Values), ...(flag ? { [flag]: true } : {}) };
  // a new marca moves its ingrediente's mean; a new ingrediente has no past
  const moved = parentId && isRead(Object.keys(holds)) ? readFrom(row) : [];
  await keepSaid(w, moved, () => writeValues(w, row.id, holds));
  return done(row.id);
}

/** «Parti da…» (PAT-16): a new object based on it, its values and parts copied, `basedOnId` kept. */
async function startFrom(
  w: Writer,
  from: Item,
  p: Payloads["startFrom"],
): Promise<VerbResult> {
  const name = cleanName(p?.name);
  if (!name) return refuse("invalid", "name");
  if (await nameTaken(w, from.catalog, from.parentId, name)) return refuse("name_taken");
  const [row] = await w.add(catalogItems, [
    { catalog: from.catalog, name, parentId: from.parentId, basedOnId: from.id },
  ]);
  const values = await w.db
    .select()
    .from(catalogValues)
    .where(and(ownedBy(catalogValues, w.owner), eq(catalogValues.itemId, from.id)));
  await w.add(
    catalogValues,
    values.map((v) => ({ ...v, itemId: row!.id })),
  );
  const parts = await w.db
    .select()
    .from(catalogParts)
    .where(and(ownedBy(catalogParts, w.owner), eq(catalogParts.itemId, from.id)));
  await w.add(
    catalogParts,
    parts.map((v) => ({ ...v, itemId: row!.id })),
  );
  return done(row!.id);
}

/** «Modifica» in place (PAT-13): the name and declared values. */
async function edit(
  w: Writer,
  t: CatalogType,
  item: Item,
  p: Payloads["edit"],
): Promise<VerbResult> {
  const values = valuesSchema(t).safeParse(p?.values ?? {});
  if (!values.success) return refuse("invalid", values.error.message);
  const name = p?.name === undefined ? undefined : cleanName(p.name);
  if (name === "" || (name && nameTooLong(name, item.name)))
    return refuse("invalid", "name");
  // a new pack name is its weight; the word it has stays (W-201)
  if (name && t.named === "weight" && name !== item.name && !isPackName(name))
    return refuse("invalid", "name");
  if (name && (await nameTaken(w, item.catalog, item.parentId, name, item.id)))
    return refuse("name_taken");
  if (name) await w.change(catalogItems, eq(catalogItems.id, item.id), { name });
  await writeValues(w, item.id, values.data as Values, p?.sources);
  return done(item.id);
}

/**
 * «Unisci» (PAT-18), taken back by «Annulla» as every verb (PAT-21). Two pasti go the Elenco's one
 * way (`joinMeal`, MOD-21): no food and no ricetta of either is lost.
 */
async function merge(
  w: Writer,
  t: CatalogType,
  gone: Item,
  p: Payloads["merge"],
  at: Date,
): Promise<VerbResult> {
  const keep = p?.into ? await readItem(w.db, w.owner, t, p.into) : null;
  if (!keep) return refuse("not_found", "into");
  if (keep.id === gone.id) return refuse("invalid", "merge");
  if (mealCatalogs().includes(keep.catalog)) {
    const did = await within(w, joinMealVerb, { mealId: gone.id, dishId: keep.id, at });
    if (did === "taken") return refuse("name_taken");
    return did === "gone" ? refuse("invalid", "merge") : done(keep.id);
  }
  return (await mergeIn(w, keep.id, gone.id, at))
    ? done(keep.id)
    : refuse("invalid", "merge");
}

async function setState(
  w: Writer,
  item: Item,
  set: { archivedAt?: Date | null; deletedAt?: Date | null },
) {
  await w.change(catalogItems, eq(catalogItems.id, item.id), set);
  return done(item.id);
}

/**
 * «Ripristina» from the archive: a marca's bin stamps its packs with it (`removeBrand`), so those of
 * its very stamp come back; one archived before by itself has its own, and stays.
 */
async function unarchive(w: Writer, item: Item): Promise<VerbResult> {
  const withIt = item.archivedAt
    ? and(
        eq(catalogItems.parentId, item.id),
        eq(catalogItems.archivedAt, item.archivedAt),
        isNull(catalogItems.deletedAt),
      )
    : undefined;
  await w.change(catalogItems, or(eq(catalogItems.id, item.id), withIt)!, {
    archivedAt: null,
  });
  return done(item.id);
}

/** The items that hold this one as a line (a meal its foods, or another meal). */
const holdersOf = (w: Writer, id: string) =>
  w.db
    .select({ id: catalogParts.itemId })
    .from(catalogParts)
    .where(and(ownedBy(catalogParts, w.owner), eq(catalogParts.partItemId, id)));

/** The meals holding a meal as a line; none for anything that is not a meal. */
async function mealHolders(w: Writer, id: string) {
  const holders = await holdersOf(w, id);
  return holders.length > 0 && (await readRecipeFamily(w.db, w.owner)).family.has(id)
    ? holders
    : [];
}

/** «Elimina» an object (PAT-20): only if nothing uses it; otherwise Archivia is offered. */
async function remove(w: Writer, item: Item, at: Date): Promise<VerbResult> {
  if (item.deletedAt) return refuse("not_found");
  if (item.archivedAt) return removeArchived(w, item, at);
  const used = await mergePreview(w.db, w.owner, item.id);
  const [child] = await w.db
    .select({ id: catalogItems.id })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, w.owner),
        eq(catalogItems.parentId, item.id),
        isNull(catalogItems.deletedAt),
      ),
    )
    .limit(1);
  const holders = await holdersOf(w, item.id);
  if (used.entries + used.lines + used.plans > 0 || child)
    return refuse("in_use", undefined, "archive");
  // held as a line by something, and not a meal (a food in a meal): refused before any change
  if (holders.length > 0 && !(await readRecipeFamily(w.db, w.owner)).family.has(item.id))
    return refuse("in_use", undefined, "archive");
  // a meal only held by others: each lets it go, its foods their own (W-28, Q-117
  // (a), his 30 Nov «non riesco… a eliminare… pasti perché entrano in conflitto con i
  // genitori»); anything else held as a part (a food in a meal) stays refused. Restored, the
  // meal comes back without its links: the lines' search puts it back in.
  for (const h of holders)
    if (!(await detachIn(w, h.id, item.id)))
      return refuse("in_use", undefined, "archive");
  return setState(w, item, { deletedAt: at });
}

/** A thing's own parts, as its box holds them (PAT-30): a food's brands and their packs, a dish's
 *  ricette. */
async function ownParts(w: Writer, id: string, gone: Date | null = null) {
  const under = (parents: string[]) =>
    parents.length === 0
      ? Promise.resolve([] as { id: string }[])
      : w.db
          .select({ id: catalogItems.id })
          .from(catalogItems)
          .where(
            and(
              ownedBy(catalogItems, w.owner),
              inArray(catalogItems.parentId, parents),
              gone ? eq(catalogItems.deletedAt, gone) : isNull(catalogItems.deletedAt),
            ),
          );
  const brands = (await under([id])).map((r) => r.id);
  return [...brands, ...(await under(brands)).map((r) => r.id)];
}

/** «Ripristina» of a deleted thing: the brands and packs that went with it, by its one stamp. */
async function restoreOwnParts(w: Writer, id: string, gone: Date) {
  const ids = await ownParts(w, id, gone);
  if (ids.length)
    await w.change(catalogItems, inArray(catalogItems.id, ids), { deletedAt: null });
}

/**
 * «Elimina» from the archive (Q-466 (a), MOD-20; his W-163 (6) «non posso nemmeno eliminarli»):
 * the days' use no longer holds it — they keep its name and numbers, its row stays (ADR-0007).
 * Its brands and packs go with it, one stamp «Ripristina» puts back. A meal holding it,
 * or one of its brands, as a part, or a ciclo naming it, still refuses: they would change. A
 * meal only held by others is let go by them, as `remove` (W-28). Never offers «Archivia».
 */
async function removeArchived(w: Writer, item: Item, at: Date): Promise<VerbResult> {
  const own = await ownParts(w, item.id);
  const family = (await readRecipeFamily(w.db, w.owner)).family;
  const [holder] = family.has(item.id)
    ? []
    : await w.db
        .select({ name: catalogItems.name })
        .from(catalogParts)
        .innerJoin(catalogItems, eq(catalogItems.id, catalogParts.itemId))
        .where(
          and(
            ownedBy(catalogParts, w.owner),
            inArray(catalogParts.partItemId, [item.id, ...own]),
            isNull(catalogItems.deletedAt),
          ),
        )
        .limit(1);
  if (holder) return refuse("held", holder.name);
  if ((await mergePreview(w.db, w.owner, item.id)).plans > 0) return refuse("held");
  // a dish's ricette go with it: a meal holding one lets it go too; those that go keep their lines
  for (const id of [item.id, ...own])
    for (const h of await holdersOf(w, id))
      if (h.id !== item.id && !own.includes(h.id) && !(await detachIn(w, h.id, id)))
        return refuse("held");
  await w.change(catalogItems, inArray(catalogItems.id, [item.id, ...own]), {
    deletedAt: at,
  });
  return done(item.id);
}

/** «Salva come …» (MOD-14): an entry's lines or children become the parts of a new object. */
async function saveAs(
  w: Writer,
  t: CatalogType,
  entryId: string | null,
  p: Payloads["saveAs"],
): Promise<VerbResult> {
  if (!t.savedFrom || t.storage.table !== "catalog_items" || !entryId)
    return refuse("verb_not_allowed");
  const name = cleanName(p?.name);
  if (!name) return refuse("invalid", "name");
  const { db, owner } = w;
  const [entry] = await db
    .select({ id: entries.id, kind: entries.kind })
    .from(entries)
    .where(
      and(ownedBy(entries, owner), eq(entries.id, entryId), isNull(entries.deletedAt)),
    );
  if (!entry || entry.kind !== t.savedFrom.kind) return refuse("not_found");
  const parts =
    t.savedFrom.parts === "lines"
      ? await db
          .select({
            partItemId: entryLines.itemId,
            quantity: entryLines.quantity,
            unit: entryLines.unit,
          })
          .from(entryLines)
          .where(
            and(
              ownedBy(entryLines, owner),
              eq(entryLines.entryId, entryId),
              isNotNull(entryLines.itemId),
            ),
          )
          .orderBy(asc(entryLines.position))
      : (
          await db
            .select({ partItemId: entries.itemId })
            .from(entries)
            .where(
              and(
                ownedBy(entries, owner),
                eq(entries.parentId, entryId),
                isNull(entries.deletedAt),
                isNotNull(entries.itemId),
              ),
            )
            .orderBy(asc(entries.startAt), asc(entries.createdAt))
        ).map((r) => ({ ...r, quantity: null, unit: null }));
  if (await nameTaken(w, t.storage.catalog, null, name)) return refuse("name_taken");
  const [row] = await w.add(catalogItems, [{ catalog: t.storage.catalog, name }]);
  await w.add(
    catalogParts,
    parts.map((part, position) => ({
      itemId: row!.id,
      position,
      partItemId: part.partItemId!,
      quantity: part.quantity,
      unit: part.unit,
    })),
  );
  return done(row!.id);
}

/** An entry: «Elimina» goes to the trash with its children; «Ripristina» brings them back. */
async function actOnEntry(
  w: Writer,
  verb: ActVerb,
  kind: string,
  id: string | null,
  at: Date,
): Promise<VerbResult> {
  if (!id) return refuse("not_found");
  const [row] = await w.db
    .select({ kind: entries.kind })
    .from(entries)
    .where(and(ownedBy(entries, w.owner), eq(entries.id, id)));
  if (!row || row.kind !== kind) return refuse("not_found");
  const did =
    verb === "trash" || verb === "delete"
      ? await within(w, trashEntryVerb, { id, at })
      : verb === "restore"
        ? await within(w, restoreEntryVerb, { id })
        : null;
  if (did === null) return refuse("verb_not_allowed", verb);
  return did ? done(id) : refuse("not_found");
}

/** A tracker (a `kinds` row): archive, restore and its name here; its other verbs move later. */
async function actOnTracker(
  w: Writer,
  verb: ActVerb,
  id: string | null,
  payload: unknown,
  at: Date,
): Promise<VerbResult> {
  if (id && verb === "edit") return renameTracker(w, id, payload as Payloads["edit"]);
  if (!id || (verb !== "archive" && verb !== "restore"))
    return refuse("verb_not_allowed", verb);
  const rows = await w.change(kinds, eq(kinds.id, id), {
    archivedAt: verb === "archive" ? at : null,
  });
  return rows.length ? done(id) : refuse("not_found");
}

/** A tracker's new name (PAT-13): 2–40 characters, not another of his trackers' names. */
async function renameTracker(
  w: Writer,
  id: string,
  p: Payloads["edit"],
): Promise<VerbResult> {
  const name = cleanName(p?.name);
  if (name.length < 2 || name.length > 40) return refuse("invalid", "name");
  const mine = await w.db
    .select({ id: kinds.id, name: kinds.name })
    .from(kinds)
    .where(ownedBy(kinds, w.owner));
  if (!mine.some((k) => k.id === id)) return refuse("not_found");
  if (mine.some((k) => k.id !== id && k.name.toLowerCase() === name.toLowerCase()))
    return refuse("name_taken");
  await w.change(kinds, eq(kinds.id, id), { name });
  return done(id);
}
