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
import { and, asc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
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
import { isRead, keepLater, keepSaid, readFrom } from "../catalog/keep-past";
import { mergeIn } from "../catalog/merge";
import { nameTooLong } from "../catalog/family";
import { liveItem, liveTwin } from "../catalog/live";
import { time } from "../entries/inputs";
import { restoreEntryVerb, trashEntryVerb } from "../entries/trash";
import { detachIn } from "../food/kin";
import { isPackName } from "../food/pack-name";
import { joinMealVerb, nameTwice } from "../food/way-verbs";
import { ownedBy, type Owner } from "../identity/owner";
import { catalogType, valuesSchema, type CatalogType, type Verb } from "../kinds/catalog";
import { BUILTIN_KINDS } from "../kinds/builtins";
import { defineVerb, run, within } from "./door";
import {
  holdersAsked,
  isMeal,
  readFor,
  readItem,
  type Item,
  type Its,
  type Value,
} from "./item-reads";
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
  // archived, still in a meal or the plan: `detail` the name of what holds it (Q-466, MOD-20)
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
const done = (id: string): Extract<VerbResult, { ok: true }> => ({
  ok: true,
  id,
  undo: [],
});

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
  /** The id of what a «create» or a «startFrom» makes, when the caller has one (ADR-0070). */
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
  const its = id ? await readFor(w, t, id, verb, payload) : null;
  if (!its || (its.item.deletedAt && verb !== "restore")) return refuse("not_found");
  return onItem(w, t, its, { verb, payload, at }, given);
}

/**
 * The verb's last writes (`rows`, as a change says them), after those it sent already (`from`, where
 * its own begin): what was eaten of the thing says what it said (MOD-11, Q-691 (a)).
 */
async function keepEaten(w: Writer, { past }: Its, from: number, rows: Change[]) {
  if (past) await keepLater(w, past, [...w.changes.slice(from), ...rows]);
}

async function onItem(
  w: Writer,
  t: CatalogType,
  its: Its,
  { verb, payload, at }: Pick<Ask, "verb" | "payload" | "at">,
  given: string | null,
): Promise<VerbResult> {
  const { item } = its;
  switch (verb) {
    case "startFrom":
      // a copy of a marca moves its ingrediente's mean; one of an ingrediente has no past
      return keepSaid(w, item.parentId ? readFrom(item) : [], () =>
        startFrom(w, item, payload as Payloads["startFrom"], given),
      );
    case "edit":
      return edit(w, t, its, payload as Payloads["edit"]);
    case "merge":
      return merge(w, its, at);
    case "archive": {
      const from = w.changes.length;
      // the meals holding an archived one let it go, as a deleted one does (Q-447 (a), MOD-23):
      // restored, it comes back without its links
      if (isMeal(item)) for (const h of its.holders) await detachIn(w, h.id, item.id);
      const r = await setState(w, its, from, [item.id], { archivedAt: at });
      return its.stops ? { ...r, stops: true } : r;
    }
    case "restore":
      return restore(w, its);
    case "delete":
      return remove(w, its, at);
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

/**
 * These values alone over what the thing says; `had`: its rows of them, when they were read with the
 * owner's lock held. One over one changes its row in place, which waits for no other table's (the door's
 * line goes with it). Answers the rows, as a change says them.
 */
async function writeValues(
  w: Writer,
  itemId: string,
  values: Values,
  sources: Sources = {},
  had?: readonly Value[],
): Promise<Change> {
  const fields = Object.keys(values);
  const before = fields.map((field) => ({ itemId, field }));
  const says = Object.entries(values).flatMap(([field, v]) =>
    v === null || v === "" ? [] : [{ field, is: { ...asColumns(v), ...sources[field] } }],
  );
  const after = says.map(({ field, is }) => ({ itemId, field, ...is }));
  const at = and(eq(catalogValues.itemId, itemId), inArray(catalogValues.field, fields))!;
  const [old] = had ?? [];
  const [one] = says;
  if (old?.refItemId === null && one && fields.length === 1)
    await w.changeLater(catalogValues, at, {
      ...{ num: null, text: null, bool: null, unit: null },
      ...{ source: "typed", confidence: "1", ...one.is },
    });
  else {
    if (fields.length && had?.length !== 0) await w.dropLater(catalogValues, at);
    await w.addLater(catalogValues, after);
  }
  return { table: "catalog_values", before, after };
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

/** The item its screen made the id of, added once (`addMade`); null when the id is another person's. */
async function addOnce(
  w: Writer,
  given: string | null,
  said: Omit<typeof catalogItems.$inferInsert, "userId" | "id">,
) {
  const row = await w.addMade(catalogItems, given, said, isNull(catalogItems.deletedAt));
  if (!given || row.id === given) return row;
  const mine = and(ownedBy(catalogItems, w.owner), eq(catalogItems.id, given));
  const [had] = await w.db.select({ id: catalogItems.id }).from(catalogItems).where(mine);
  return had ? row : null;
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
  const row = await addOnce(w, given, { catalog, name, parentId });
  if (!row) return refuse("invalid", "id");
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
  given: string | null,
): Promise<VerbResult> {
  const name = cleanName(p?.name);
  if (!name) return refuse("invalid", "name");
  const { catalog, parentId } = from;
  if (await nameTaken(w, catalog, parentId, name, given ?? undefined))
    return refuse("name_taken");
  const had = given && (await liveItem(w.db, w.owner, given, catalog));
  const row = await addOnce(w, given, { catalog, name, parentId, basedOnId: from.id });
  if (!row) return refuse("invalid", "id");
  // asked again, its first answer lost: it holds its copies already
  if (had) return done(row.id);
  const values = await w.db
    .select()
    .from(catalogValues)
    .where(and(ownedBy(catalogValues, w.owner), eq(catalogValues.itemId, from.id)));
  await w.add(
    catalogValues,
    values.map((v) => ({ ...v, itemId: row.id })),
  );
  const parts = await w.db
    .select()
    .from(catalogParts)
    .where(and(ownedBy(catalogParts, w.owner), eq(catalogParts.itemId, from.id)));
  await w.add(
    catalogParts,
    parts.map((v) => ({ ...v, itemId: row.id })),
  );
  return done(row.id);
}

/** «Modifica» in place (PAT-13): the name and declared values. */
async function edit(
  w: Writer,
  t: CatalogType,
  its: Its,
  p: Payloads["edit"],
): Promise<VerbResult> {
  const { item } = its;
  const values = valuesSchema(t).safeParse(p?.values ?? {});
  if (!values.success) return refuse("invalid", values.error.message);
  const name = p?.name === undefined ? undefined : cleanName(p.name);
  if (name === "" || (name && nameTooLong(name, item.name)))
    return refuse("invalid", "name");
  // a new pack name is its weight; the word it has stays (W-201)
  if (name && t.named === "weight" && name !== item.name && !isPackName(name))
    return refuse("invalid", "name");
  if (name && its.twin.length > 0) return refuse("name_taken");
  const from = w.changes.length;
  const rows: Change[] = [];
  if (name) {
    await w.changeLater(catalogItems, eq(catalogItems.id, item.id), { name });
    const named = [{ id: item.id, name }];
    rows.push({ table: "catalog_items", before: named, after: named });
  }
  const said = values.data as Values;
  rows.push(await writeValues(w, item.id, said, p?.sources, its.had));
  await keepEaten(w, its, from, rows);
  return done(item.id);
}

/**
 * «Unisci» (PAT-18), taken back by «Annulla» as every verb (PAT-21). Two pasti go the Elenco's one
 * way (`joinMeal`, MOD-21): no food and no ricetta of either is lost.
 */
async function merge(
  w: Writer,
  { item: gone, into: keep }: Its,
  at: Date,
): Promise<VerbResult> {
  if (!keep) return refuse("not_found", "into");
  if (keep.id === gone.id) return refuse("invalid", "merge");
  if (isMeal(keep)) {
    const did = await within(w, joinMealVerb, { mealId: gone.id, dishId: keep.id, at });
    if (did === "taken") {
      const twice = await nameTwice(w.db, w.owner, gone.id, keep.id);
      return refuse("name_taken", twice ?? undefined);
    }
    return did === "gone" ? refuse("invalid", "merge") : done(keep.id);
  }
  return (await mergeIn(w, keep.id, gone.id, at))
    ? done(keep.id)
    : refuse("invalid", "merge");
}

/** The stamp of these things, the verb's last write (`from`: `keepEaten`). */
async function setState(
  w: Writer,
  its: Its,
  from: number,
  ids: string[],
  set: { archivedAt?: Date | null; deletedAt?: Date | null },
) {
  await w.changeLater(catalogItems, inArray(catalogItems.id, ids), set);
  const rows = ids.map((id) => ({ id, ...set }));
  await keepEaten(w, its, from, [{ table: "catalog_items", before: rows, after: rows }]);
  return done(its.item.id);
}

const sameTime = (a: Date | null, b: Date | null) => a?.getTime() === b?.getTime();

/**
 * «Ripristina», one step back: a deleted thing to where it was (the archive, if it was there; Q-466
 * (a)), with the brands and packs that went with it, by its one stamp. From the archive to the lists:
 * a marca's bin stamps its packs with it (`removeBrand`), so those of its very stamp come back; one
 * archived before by itself has its own, and stays. A deleted one has left its name free: taken
 * since, or one of its parts', it is refused, as an edit to that name.
 */
async function restore(w: Writer, its: Its): Promise<VerbResult> {
  const { item, under } = its;
  if (its.twin.length > 0) return refuse("name_taken");
  const back = item.deletedAt
    ? ownParts(its, item.deletedAt)
    : under.flatMap((k) =>
        k.parentId === item.id &&
        !k.deletedAt &&
        k.archivedAt &&
        sameTime(k.archivedAt, item.archivedAt)
          ? [k.id]
          : [],
      );
  const set = item.deletedAt ? { deletedAt: null } : { archivedAt: null };
  return setState(w, its, w.changes.length, [item.id, ...back], set);
}

/** «Elimina» an object (PAT-20): only if nothing uses it; otherwise Archivia is offered. */
async function remove(w: Writer, its: Its, at: Date): Promise<VerbResult> {
  const { item, uses, under, holders } = its;
  if (item.archivedAt) return removeArchived(w, its, at);
  const used = its.named || uses!.entries + uses!.lines + uses!.plans > 0;
  const child = under.some((k) => k.parentId === item.id && !k.deletedAt);
  // a repeat of it uses it too, though no day has it yet, or no more (PA-18); what holds it as a line,
  // and is not a pasto (a food in a pasto), is told before any change
  if (used || child || its.holder || (holders.length > 0 && !isMeal(item)))
    return refuse("in_use", undefined, "archive");
  // a meal only held by others: each lets it go, its foods their own (W-28, Q-117
  // (a), his 30 Nov «non riesco… a eliminare… pasti perché entrano in conflitto con i
  // genitori»); anything else held as a part (a food in a meal) stays refused. Restored, the
  // meal comes back without its links: the lines' search puts it back in.
  const from = w.changes.length;
  for (const h of holders)
    if (!(await detachIn(w, h.id, item.id)))
      return refuse("in_use", undefined, "archive");
  return setState(w, its, from, [item.id], { deletedAt: at });
}

/** A thing's own parts, as its box holds them (PAT-30): a food's brands and their packs, a dish's
 *  ricette; those still there, or those deleted at `gone`. */
function ownParts({ item, under }: Its, gone: Date | null = null): string[] {
  const its = (parents: string[]) =>
    under.flatMap((k) =>
      parents.includes(k.parentId!) && sameTime(k.deletedAt, gone) ? [k.id] : [],
    );
  const brands = its([item.id]);
  return [...brands, ...its(brands)];
}

/**
 * «Elimina» from the archive (Q-466 (a), MOD-20; his W-163 (6) «non posso nemmeno eliminarli»):
 * the days' use no longer holds it — they keep its name and numbers, its row stays (ADR-0007).
 * Its brands and packs go with it, one stamp «Ripristina» puts back. What holds it, or
 * one of its brands, still refuses, by name (`Its.holder`): it would change. A
 * meal only held by others is let go by them, as `remove` (W-28). Never offers «Archivia».
 */
async function removeArchived(w: Writer, its: Its, at: Date): Promise<VerbResult> {
  if (its.holder) return refuse("held", its.holder);
  const all = [its.item.id, ...ownParts(its)];
  const from = w.changes.length;
  // a dish's ricette go with it: a meal holding one lets it go too; those that go keep their lines
  if (its.holders.some((h) => !all.includes(h.id)))
    for (const id of all)
      for (const h of await holdersAsked(w, [id]))
        if (!all.includes(h.id) && !(await detachIn(w, h.id, id))) return refuse("held");
  return setState(w, its, from, all, { deletedAt: at });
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
  const stops = verb === "archive" && (await stopsRepeat(w.db, w.owner, id));
  const rows = await w.change(kinds, eq(kinds.id, id), {
    archivedAt: verb === "archive" ? at : null,
  });
  if (!rows.length) return refuse("not_found");
  return stops ? { ...done(id), stops } : done(id);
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
