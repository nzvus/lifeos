/**
 * core/plans/blocks.ts — blocchi as the Piano reads them (MOD-30, MOD-36, ADR-0062): a catalog
 * «block» whose what is its parts (one object, or a rotation's in order, PL-01, PL-02) or a type
 * with defaults (`kind`: an abitudine is a tracker's, PL-03), whose when is `when` / `at` /
 * `anchor` / `offsetMin` (PL-10) and whose how often is `recurrence` (the engine's, PL-20).
 * `readBlocks` turns his rows into `Block`s; `blocksOn` is the pure Piano of one day from them.
 */
import { and, eq, inArray, isNotNull, isNull, sql, type SQL } from "drizzle-orm";
import type { Db } from "../db/db";
import {
  catalogItems,
  catalogParts,
  catalogValues,
  entries,
  entryValues,
  kinds,
} from "../db/schema";
import { together } from "../db/together";
import { plannedOn, type Recurrence } from "../engines/time/recurrence";
import { parseRecurrence } from "../kinds/recurrence";
import type { IsoDate } from "../engines/time";
import { ownedBy, type Owner } from "../identity/owner";
import { among, ownsItem, textValues } from "./items";
import { BUILTIN_KINDS } from "../kinds/builtins";
import { dayPartOf, type DayPart } from "../entries/day-part";
import { keptLines, type RepeatLine, type RepeatPart } from "./repeat-lines";
import { AREAS, BLOCK_WHEN, type Area } from "../kinds/catalog";
import {
  heldThing,
  goneOf,
  heldTracker,
  nothingLeft,
  partOn,
  waysOf,
  type HeldThing,
  type HeldTracker,
} from "./things-held";

export { parseRecurrence };

export type BlockWhen =
  | { kind: "none" }
  | { kind: "time"; atMin: number }
  | { kind: "after" | "before"; anchorId: string; offsetMin: number }
  | { kind: "wake" | "bed"; offsetMin: number }
  /** A part of the day, no hour in it (PL-10): never one made up. */
  | { kind: "part"; part: DayPart };

/** The thing's name, till the blocco is given another by hand. */
const titleOf = (name: string, title: string | undefined) => {
  const [, first, n] = /^(.*) (\d+)$/.exec(name) ?? [];
  return n && title?.startsWith(first!) ? { title } : {};
};

export type BlockItem = { itemId: string; quantity: string | null };

export type Block = {
  id: string;
  /** Its own in the list of blocchi: one of a name taken there has a number after it. */
  name: string;
  /** What a day calls it (PL-44), when its name is that and a number. */
  title?: string;
  area: Area;
  /** Its object, or a rotation's objects in order (PL-02); empty for a type with defaults. */
  items: BlockItem[];
  /** A type with defaults (an entry kind or his tracker), when it has no object (PL-01, PL-03). */
  kind: string | null;
  /** The foods it repeats, with its kind (PL-44): not a rotation, all of them each time. */
  lines?: RepeatLine[] | null;
  /** The saved meal those foods are of, when the entry was one's. */
  of?: string | null;
  /** Of a pasto it repeats, its other ricette: any of them does it (PA-31). */
  ways?: Record<string, string[]>;
  /** What it repeats that is archived or deleted, while the rest goes on. */
  gone?: string[];
  /** The first day it plans (PL-44: the day after «Ripeti»); none: every day. */
  from?: IsoDate | null;
  defaults: Record<string, unknown>;
  when: BlockWhen;
  durationMin: number | null;
  recurrence: Recurrence;
};

const hhmm = (s: string | undefined) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s ?? "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

/** A blocco's values that «Ripeti» writes (PL-44): its first day, its part of the day, its meal. */
export const FROM = "from";
export const PART = "part";
export const OF = "of";
/** The name of the thing itself, when a blocco of that name was there: this one has a number. */
export const TITLE = "title";
/** The blocco an archived one was moved into: its entries are that one's (`repeat.ts`). */
export const INTO = "into";

/** A blocco's when from its values (PL-10); an incomplete one is «none» (PL-12 then decides). */
export function blockWhen(v: Readonly<Record<string, string | undefined>>): BlockWhen {
  const w = BLOCK_WHEN.find((x) => x === v["when"]);
  const off = Number(v["offsetMin"] ?? 0) || 0;
  const part = dayPartOf(v[PART]);
  if (part && w === undefined) return { kind: "part", part };
  if (w === "time") {
    const at = hhmm(v["at"]);
    return at === null ? { kind: "none" } : { kind: "time", atMin: at };
  }
  if (w === "after" || w === "before")
    return v["anchor"]
      ? { kind: w, anchorId: v["anchor"], offsetMin: off }
      : { kind: "none" };
  if (w === "wake" || w === "bed") return { kind: w, offsetMin: off };
  return { kind: "none" };
}

const liveBlock = (owner: Owner) =>
  and(
    ownedBy(catalogItems, owner),
    eq(catalogItems.catalog, "block"),
    isNull(catalogItems.archivedAt),
    isNull(catalogItems.deletedAt),
  );
/** His live blocchi's ids, as a select inside another. */
export const liveBlockIds = (db: Pick<Db, "select">, owner: Owner) =>
  db.select({ id: catalogItems.id }).from(catalogItems).where(liveBlock(owner));

/**
 * The live blocchi that name one of these (`ids`, a select) outside their parts: the saved thing a
 * «Ripeti» is of, the marca or the confezione of a line (PL-44). With the parts, all that holds a thing.
 */
export const repeatsNaming = (owner: Owner, ids: SQL) => sql`(
  select b.id from ${catalogItems} b
  where b.user_id = ${owner.id} and b.catalog = 'block' and b.archived_at is null
    and b.deleted_at is null and (
      exists (select from ${catalogValues} v where v.user_id = b.user_id and v.item_id = b.id
        and v.field = ${OF} and v.ref_item_id in ${ids})
      or exists (select from ${catalogParts} p where p.user_id = b.user_id and p.item_id = b.id
        and exists (select from ${ids} x(id) where x.id::text in
          (p.defaults->>'preferredProduct', p.defaults->>'preferredFormat')))))`;

/** What `blocksFrom` reads: his live blocchi, what they say and what they hold. */
export function blockParts(
  db: Pick<Db, "select">,
  owner: Owner,
  /** Their ids, once read; else named in the statement itself. */
  known?: readonly string[],
) {
  const live = liveBlock(owner);
  const ids = known ?? liveBlockIds(db, owner);
  return {
    blocks: db
      .select({ id: catalogItems.id, name: catalogItems.name })
      .from(catalogItems)
      .where(known ? and(live, inArray(catalogItems.id, [...known])) : live)
      .orderBy(catalogItems.name),
    blockValues: db
      .select({
        itemId: catalogValues.itemId,
        field: catalogValues.field,
        num: catalogValues.num,
        text: catalogValues.text,
        ref: catalogValues.refItemId,
        of: sql<HeldThing>`case when ${catalogValues.field} = ${OF}
          then ${heldThing(owner, sql`${catalogValues.refItemId}`)} end`,
        tracker: sql<HeldTracker>`case when ${catalogValues.field} = 'kind'
          then ${heldTracker(owner, sql`${catalogValues.text}`)} end`,
      })
      .from(catalogValues)
      .where(and(ownedBy(catalogValues, owner), among(catalogValues.itemId, ids))),
    blockHolds: db
      .select({
        itemId: catalogParts.itemId,
        position: catalogParts.position,
        partItemId: catalogParts.partItemId,
        quantity: catalogParts.quantity,
        unit: catalogParts.unit,
        defaults: catalogParts.defaults,
        is: heldThing(
          owner,
          sql`${catalogParts.partItemId}`,
          partOn(sql`${catalogParts.defaults}`),
        ),
      })
      .from(catalogParts)
      .where(and(ownedBy(catalogParts, owner), among(catalogParts.itemId, ids)))
      .orderBy(catalogParts.itemId, catalogParts.position),
  };
}
type BlockRows = {
  [K in keyof ReturnType<typeof blockParts>]: Awaited<ReturnType<typeof blockParts>[K]>;
};

/** His live blocchi (not archived, not deleted, something left to repeat), with what they hold. */
export async function readBlocks(db: Db, owner: Owner): Promise<Block[]> {
  const blocks = await blockParts(db, owner).blocks;
  if (blocks.length === 0) return [];
  const its = blockParts(
    db,
    owner,
    blocks.map((b) => b.id),
  );
  const [blockValues, blockHolds] = await Promise.all([its.blockValues, its.blockHolds]);
  return blocksFrom({ blocks, blockValues, blockHolds });
}

/** `less`: as they would be with this thing archived too. */
export function blocksFrom(
  { blocks, blockValues, blockHolds }: BlockRows,
  less?: string,
): Block[] {
  const vals = new Map<string, Record<string, string | undefined>>();
  for (const v of blockValues) {
    const m = vals.get(v.itemId) ?? {};
    m[v.field] = v.text ?? v.ref ?? (v.num === null ? undefined : String(Number(v.num)));
    vals.set(v.itemId, m);
  }
  return blocks.flatMap((r) =>
    blockOf(
      {
        ...r,
        values: vals.get(r.id) ?? {},
        ofIs: blockValues.find((v) => v.itemId === r.id && v.of)?.of,
        tracker: blockValues.find((v) => v.itemId === r.id && v.tracker)?.tracker,
        parts: blockHolds.filter((p) => p.itemId === r.id),
      },
      less,
    ),
  );
}

/** Whether archiving this thing stops a repeat, as the toast then says (PA-15): one statement. */
export const stopsRepeat = async (db: Db, owner: Owner, id: string) =>
  stopsFrom(await together(db, blockParts(db, owner)), id);

/** The same of blocchi read already. */
export function stopsFrom(read: BlockRows, id: string): boolean {
  const left = new Set(blocksFrom(read, id).map((b) => b.id));
  return blocksFrom(read).some((b) => b.recurrence.type !== "inCycle" && !left.has(b.id));
}

type BlockRow = {
  id: string;
  name: string;
  values: Readonly<Record<string, string | undefined>>;
  /** What is known of the saved thing it is of, of its tracker, and of each part. */
  ofIs?: HeldThing | undefined;
  tracker?: HeldTracker | undefined;
  parts: readonly (RepeatPart & { is?: HeldThing })[];
};

/** What a blocco holds: its defaults, its lines when it is of a kind, the things it repeats. */
function heldIn({ values: v, ofIs, tracker, parts }: BlockRow) {
  let defaults: Record<string, unknown> = {};
  try {
    const d: unknown = v["defaults"] ? JSON.parse(v["defaults"]) : {};
    if (d && typeof d === "object" && !Array.isArray(d))
      defaults = d as Record<string, unknown>;
  } catch {
    defaults = {};
  }
  const lines = v["kind"] ? keptLines(parts, defaults) : null;
  const repeats = {
    tracker,
    of: v[OF] ? { id: v[OF], is: ofIs } : null,
    things: parts.map((p) => ({
      id: p.partItemId,
      is: p.is,
      on: [p.defaults["preferredProduct"], p.defaults["preferredFormat"]],
    })),
    loose: !!lines?.some((l) => !l.itemId),
  };
  return { defaults, lines, repeats };
}

/** Whether all a blocco repeats is archived. */
export const allGone = (r: BlockRow) => nothingLeft(heldIn(r).repeats);

/**
 * One blocco from its rows; none when it says no area, or no way of coming back, or when all it
 * repeats is archived (`nothingLeft`): it is as one stopped, till that comes back.
 */
export function blockOf(r: BlockRow, less?: string): Block[] {
  const v = r.values;
  const recurrence = parseRecurrence(v["recurrence"]);
  const area = AREAS.find((a) => a === v["area"]);
  if (!recurrence || !area) return [];
  const { defaults, lines, repeats } = heldIn(r);
  if (nothingLeft(repeats, less)) return [];
  return [
    {
      id: r.id,
      name: r.name,
      ...titleOf(r.name, v[TITLE]),
      area,
      items: lines
        ? []
        : r.parts.map((p) => ({ itemId: p.partItemId, quantity: p.quantity })),
      kind: v["kind"] ?? null,
      lines,
      of: v[OF] ?? null,
      ...waysOf(repeats),
      ...goneOf(repeats),
      from: v[FROM] ?? null,
      defaults,
      when: blockWhen(v),
      durationMin: v["durationMin"] ? Number(v["durationMin"]) : null,
      recurrence,
    },
  ];
}

/** Whether it is a kind alone that «Ripeti» brings back (W-283): it has a first day, a type's none. */
export const kindAgain = (b: Block) => b.kind !== null && !b.lines && !!b.from;

/** Whether a blocco comes back by days and holds one thing: a repeat (PL-44). */
export const oneThing = (b: Block) =>
  (b.recurrence.type === "daily" || b.recurrence.type === "weekdays") &&
  (!!b.lines || (b.kind === null && b.items.length === 1) || kindAgain(b));

export type BlockDue = { block: Block; itemId: string | null };

/**
 * The blocchi that fall on `day` (PL-40), each with the object it holds that day: a rotation
 * takes the item after the last one done by that blocco (PL-02; `lastDone`, by blocco id),
 * skipping items no longer live (`live`). A flexible frequency («3 volte a settimana») plans
 * no fixed day (PL-20).
 */
export function blocksOn(
  blocks: readonly Block[],
  day: IsoDate,
  lastDone: ReadonlyMap<string, string> = new Map(),
  live?: ReadonlySet<string>,
): BlockDue[] {
  return blocks
    .filter((b) => plannedOn(b.recurrence, day) && (!b.from || day >= b.from))
    .map((b) => {
      const items = live ? b.items.filter((i) => live.has(i.itemId)) : b.items;
      if (items.length === 0) return { block: b, itemId: null };
      const last = lastDone.get(b.id);
      const at = last ? items.findIndex((i) => i.itemId === last) : -1;
      return { block: b, itemId: items[(at + 1) % items.length]!.itemId };
    });
}

export type BlockWhat = {
  /** Its object, or a rotation's in order (PL-01, PL-02), each with its catalog and servings. */
  items: { id: string; name: string; catalog: string; quantity: string | null }[];
  /** A type with defaults instead (an entry kind or his tracker's key, PL-01, PL-03). */
  kind: string | null;
  /** The type's default values (an activity's category), when it is a type. */
  defaults: Record<string, string>;
  /** It repeats these foods whole (PL-44): `items` are not a rotation. */
  repeats?: true;
};

/** A blocco's `defaults` JSON as text values; anything else is none. */
const parseDefaults = (text: string | null | undefined): Record<string, string> => {
  try {
    const d: unknown = text ? JSON.parse(text) : {};
    return d && typeof d === "object" && !Array.isArray(d)
      ? Object.fromEntries(
          Object.entries(d).filter(
            (e): e is [string, string] => typeof e[1] === "string",
          ),
        )
      : {};
  } catch {
    return {};
  }
};

/** What one blocco of his holds, for its page and its Composer; null when it is not his. */
export async function readBlockWhat(
  db: Db,
  owner: Owner,
  id: string,
): Promise<BlockWhat | null> {
  if (!(await ownsItem(db, owner, id, "block"))) return null;
  const [items, kind] = await Promise.all([
    db
      .select({
        id: catalogParts.partItemId,
        name: catalogItems.name,
        catalog: catalogItems.catalog,
        quantity: catalogParts.quantity,
      })
      .from(catalogParts)
      .innerJoin(catalogItems, eq(catalogItems.id, catalogParts.partItemId))
      .where(and(ownedBy(catalogParts, owner), eq(catalogParts.itemId, id)))
      .orderBy(catalogParts.position),
    typeOf(db, owner, id),
  ]);
  return {
    items,
    ...kind,
    ...(kind.kind !== null && items.length > 0 ? { repeats: true } : {}),
  };
}

/** A blocco's type and its default values, when it holds a type (PL-01, PL-03). */
async function typeOf(
  db: Db,
  owner: Owner,
  id: string,
): Promise<{ kind: string | null; defaults: Record<string, string> }> {
  const rows = await db
    .select({ field: catalogValues.field, text: catalogValues.text })
    .from(catalogValues)
    .where(
      and(
        ownedBy(catalogValues, owner),
        eq(catalogValues.itemId, id),
        inArray(catalogValues.field, ["kind", "defaults"]),
      ),
    );
  const text = (f: string) => rows.find((v) => v.field === f)?.text ?? null;
  return { kind: text("kind"), defaults: parseDefaults(text("defaults")) };
}

export type BlockListRow = {
  id: string;
  name: string;
  area: string | null;
  recurrence: string | null;
};

/** His blocchi for Library (PL-70): live, or the archived ones; name, area and how often. */
export async function listBlocks(
  db: Db,
  owner: Owner,
  archived: boolean,
): Promise<BlockListRow[]> {
  const rows = await db
    .select({ id: catalogItems.id, name: catalogItems.name })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        eq(catalogItems.catalog, "block"),
        isNull(catalogItems.deletedAt),
        archived ? isNotNull(catalogItems.archivedAt) : isNull(catalogItems.archivedAt),
      ),
    )
    .orderBy(catalogItems.name);
  if (rows.length === 0) return [];
  const v = await textValues(
    db,
    owner,
    rows.map((r) => r.id),
    ["area", "recurrence"],
  );
  return rows.map((r) => ({
    ...r,
    area: v(r.id, "area"),
    recurrence: v(r.id, "recurrence"),
  }));
}

/** The catalog types a blocco may hold (PL-01): a meal, a routine, a route. */
export const BLOCK_OBJECTS = ["recipe", "routine", "route"] as const;
/** What one may name: those, a meal joined to a dish since (MOD-21, Q-569 (a)): its ricetta, and
 * what «Ripeti» alone puts in one: an esercizio (W-283). */
const HELD_OBJECTS: readonly string[] = [...BLOCK_OBJECTS, "recipe_way", "exercise"];

export type BlockWhatInput =
  | { kind: string; defaults?: Readonly<Record<string, string>> }
  | { items: readonly { id: string; quantity: number | null }[] };

/**
 * What a blocco holds, replaced (PL-01…03): one or more objects of his, in order, each with its
 * servings (several = a rotation, PL-02) — or one type (a built-in entry kind or his tracker),
 * with its default values (an activity's category, as `defaults` JSON). The other one is cleared. «gone»: not his blocco; «invalid»: an object, a type or a quantity
 * that is not his or not one.
 */
export async function setBlockWhat(
  db: Db,
  owner: Owner,
  id: string,
  what: BlockWhatInput,
): Promise<"ok" | "gone" | "invalid"> {
  return db.transaction(async (tx) => {
    if (!(await ownsItem(tx, owner, id, "block"))) return "gone";
    if ("kind" in what) {
      const own = await tx
        .select({ key: kinds.key })
        .from(kinds)
        .where(and(ownedBy(kinds, owner), eq(kinds.key, what.kind)));
      if (!BUILTIN_KINDS.some((k) => k.key === what.kind) && own.length === 0)
        return "invalid";
    } else {
      const ids = what.items.map((x) => x.id);
      if (ids.length === 0 || new Set(ids).size !== ids.length) return "invalid";
      if (what.items.some((x) => x.quantity !== null && !(x.quantity > 0)))
        return "invalid";
      const mine = await tx
        .select({ id: catalogItems.id })
        .from(catalogItems)
        .where(
          and(
            ownedBy(catalogItems, owner),
            inArray(catalogItems.id, ids),
            inArray(catalogItems.catalog, [...HELD_OBJECTS]),
            isNull(catalogItems.deletedAt),
          ),
        );
      if (mine.length !== ids.length) return "invalid";
    }
    // The same type saved again (its Composer) keeps its default values (the category).
    let kept: Record<string, string> = {};
    if ("kind" in what && what.defaults === undefined) {
      const before = await typeOf(tx, owner, id);
      if (before.kind === what.kind) kept = before.defaults;
    }
    await tx
      .delete(catalogParts)
      .where(and(ownedBy(catalogParts, owner), eq(catalogParts.itemId, id)));
    await tx
      .delete(catalogValues)
      .where(
        and(
          ownedBy(catalogValues, owner),
          eq(catalogValues.itemId, id),
          inArray(catalogValues.field, ["kind", "defaults"]),
        ),
      );
    const defaults = ("kind" in what && what.defaults) || kept;
    if ("kind" in what)
      await tx.insert(catalogValues).values([
        { userId: owner.id, itemId: id, field: "kind", text: what.kind },
        ...(Object.keys(defaults).length > 0
          ? [
              {
                userId: owner.id,
                itemId: id,
                field: "defaults",
                text: JSON.stringify(defaults),
              },
            ]
          : []),
      ]);
    else
      await tx.insert(catalogParts).values(
        what.items.map((x, position) => ({
          userId: owner.id,
          itemId: id,
          position,
          partItemId: x.id,
          quantity: x.quantity === null ? null : String(x.quantity),
        })),
      );
    return "ok";
  });
}

/** What «Ripeti» puts in a new blocco (PL-44): the entry's object or type, its day and time. */
export type BlockSeed = {
  /** Its object's name; null for an entry of a type (the page names it by its kind). */
  name: string | null;
  kind: string;
  day: IsoDate;
  startAt: Date | null;
  what: BlockWhatInput;
};

/** A live entry with the thing it is of: what a blocco made from it starts from. */
export async function entryHead(db: Db, owner: Owner, id: string) {
  const [e] = await db
    .select({
      kind: entries.kind,
      day: entries.day,
      startAt: entries.startAt,
      parentId: entries.parentId,
      blockId: entries.blockId,
      itemId: entries.itemId,
      name: catalogItems.name,
      catalog: catalogItems.catalog,
    })
    .from(entries)
    .leftJoin(
      catalogItems,
      and(eq(catalogItems.id, entries.itemId), eq(catalogItems.userId, entries.userId)),
    )
    .where(and(ownedBy(entries, owner), eq(entries.id, id), isNull(entries.deletedAt)));
  return e;
}

/**
 * An entry of his as the seed of a blocco (PL-44, «Ripeti»): a meal, a routine or a route it
 * is of, with its servings — else its type, with an activity's category. Null when not his.
 */
export async function blockSeedOf(
  db: Db,
  owner: Owner,
  entryId: string,
): Promise<BlockSeed | null> {
  const v = await entryHead(db, owner, entryId);
  if (!v) return null;
  const values = await db
    .select({ field: entryValues.field, num: entryValues.num, text: entryValues.text })
    .from(entryValues)
    .where(
      and(
        ownedBy(entryValues, owner),
        eq(entryValues.entryId, entryId),
        inArray(entryValues.field, ["servings", "category"]),
      ),
    );
  const of = (f: string) => values.find((x) => x.field === f);
  const object =
    v.itemId !== null && v.catalog !== null && HELD_OBJECTS.includes(v.catalog);
  const servings = Number(of("servings")?.num ?? of("servings")?.text ?? "") || null;
  const category = of("category")?.text ?? null;
  return {
    name: object ? v.name : null,
    kind: v.kind,
    day: v.day,
    startAt: v.startAt,
    what: object
      ? { items: [{ id: v.itemId!, quantity: servings }] }
      : { kind: v.kind, ...(category ? { defaults: { category } } : {}) },
  };
}
