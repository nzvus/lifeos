/**
 * core/sync/rebase.ts — what others changed, taken on a device that has writes of its own to send
 * (DT-66; ADR-0070; W-237, Q-647 (a): «the changed pasto stays: nothing you wrote is lost… When
 * both devices add an ingredient, both stay»).
 *
 * The server stores a batch only from a device that has seen every change before it
 * (`batch.ts` `sync`, `behind`), so each merge is made here, once, with both sides known: the
 * device's unsent writes are taken back, the others' rows written in their order, and the writes
 * put again on top, their rows what the server will hold. The device is then
 * the server's rows and its outbox, always. What meets:
 * - **One row changed on both:** what this device changed of it wins, the rest is the others'
 *   (`joined`: an entry, a line, the settings, a decision by field; any other row whole).
 * - **Taken away here, changed there** (the bin, an «Annulla» of an add, a line removed): it stays.
 * - **Taken away there, changed here:** it comes back whole, with what was changed.
 * - **A line added on both:** both stay, this device's after the others'.
 * - **A pasto put in the Elenco on both under one name:** the one already there is kept for both.
 * - **A thing repeated on both («Ripeti», PL-44):** one repeat, the one there, on the days of both;
 *   one of that name at another hour, or of other foods, stays beside it with a number.
 * - **A drink undone there («Annulla»), changed here:** it stays undone; the change goes aside.
 * What no rule joins (a cibo of one name made on both, two entries of one blocco, that drink) is
 * set aside alone, kept on the device, and all the others go (Q-683 (a), in place of the stop of
 * Q-594 (a)): `takeUnder`. The device stops, its outbox whole, only when the others' changes
 * cannot be taken at all (`Clash`). The writes put again are as many changes as share nothing
 * (`apart.ts`), so a later refusal of one never takes the rest. Node-free.
 */
import { and, asc, eq, getTableColumns, inArray, or } from "drizzle-orm";
import { getTableConfig, type PgColumn, type PgTable } from "drizzle-orm/pg-core";
import { liveTwin } from "../catalog/live";
import type { Db } from "../db/db";
import { changes } from "../db/schema/changes";
import { ownedBy, type Owner } from "../identity/owner";
import { ESTIMATE_MARK } from "../food/recipes";
import { isDrink, typeOfItem } from "../kinds";
import { byKey, PARENTS_FIRST, TABLES, type Change } from "../verbs/writer";
import { above, apart, idIn, isCatalog, named, placeOf, withLater } from "./apart";
import type { Unsent } from "./apart";
import { applyRows, brokenRule, owned, type Listed } from "./batch";
import { addChange, sideOf } from "./list";
import { putAside } from "./outbox";
import {
  comesBack,
  dayHeldBy,
  daysOfBoth,
  numbered,
  sameRepeat,
  titled,
  type Repeat,
} from "./repeats";

type Row = Record<string, unknown>;
/** A row as it was and as it is left; null: no row. */
type Net = { table: string; was: Row | null; left: Row | null };
type Nets = Map<string, Net>;
const BIN = "deletedAt";

/** The others' changes cannot be taken, whatever of the device's own is left out. */
export class Clash extends Error {}
/** A drink this device changed was undone there: its change goes aside (Q-683 (a)). */
class Undone extends Error {}
/** A try that went through, put back: it only asked. */
class Tried extends Error {}
/** Why a change of the device's cannot stand; null: another failure, not its own. */
const refusal = (e: unknown) => (e instanceof Undone ? e.message : brokenRule(e));

const same = (a: Row | null, b: Row | null) => JSON.stringify(a) === JSON.stringify(b);
const names = PARENTS_FIRST.map((t) => getTableConfig(t).name);

/** Many changes as one, a row each: as it was before the first, as the last left it. */
function netOf(list: Change[]): Nets {
  const out: Nets = new Map();
  for (const c of list) {
    const after = new Map(c.after.map((r) => [placeOf(c.table, r), r]));
    const before = new Map(c.before.map((r) => [placeOf(c.table, r), r]));
    for (const p of new Set([...before.keys(), ...after.keys()])) {
      const left = after.get(p) ?? null;
      const had = out.get(p);
      if (had) had.left = left;
      else out.set(p, { table: c.table, was: before.get(p) ?? null, left });
    }
  }
  for (const [p, n] of out) if (same(n.was, n.left)) out.delete(p);
  return out;
}

/**
 * The rows in an order the schema takes: what goes first (a line's place is free again), then what
 * is set or made, parents first; a thing of the catalog goes last, once nothing names it, its
 * name let go first (in the bin) when another takes it.
 */
function inOrder(nets: Iterable<Net>): Change[] {
  const of = new Map<string, Net[]>();
  for (const n of nets) of.set(n.table, [...(of.get(n.table) ?? []), n]);
  const gone = (table: string): Change => ({
    table,
    before: (of.get(table) ?? []).flatMap((n) => (n.left ? [] : [n.was!])),
    after: [],
  });
  const set = (table: string): Change => {
    const some = (of.get(table) ?? []).filter((n) => n.left);
    return {
      table,
      before: some.flatMap((n) => (n.was ? [n.was] : [])),
      after: some.map((n) => n.left!),
    };
  };
  const last = [...names].reverse();
  const things = of.get("catalog_items") ?? [];
  const name = (r: Row) =>
    [r["catalog"], r["parentId"], String(r["name"]).toLowerCase()].join();
  const taken = new Set(things.flatMap((n) => (n.left ? [name(n.left)] : [])));
  const freed = things.flatMap((n) => {
    if (n.left || n.was![BIN] || !taken.has(name(n.was!))) return [];
    const [was, bin] = [n.was!, { ...n.was!, [BIN]: new Date(0) }];
    n.was = bin;
    return [{ table: "catalog_items", before: [was], after: [bin] }];
  });
  return [
    ...freed,
    ...last.filter((t) => !isCatalog(t)).map(gone),
    ...names.map(set),
    ...last.filter(isCatalog).map(gone),
  ].filter((c) => c.before.length || c.after.length);
}

/** What each thing belongs to, learnt from the rows seen: a line its pasto, a serie its session. */
class Family {
  private up = new Map<string, string[]>();
  learn(table: string, r: Row | null) {
    if (r && typeof r["id"] === "string") this.up.set(r["id"], above(table, r));
  }
  /** These things and all they belong to. */
  all(ids: string[], out = new Set<string>()): Set<string> {
    for (const id of ids)
      if (!out.has(id)) {
        out.add(id);
        this.all(this.up.get(id) ?? [], out);
      }
    return out;
  }
  /** What a row is part of: itself, and all it belongs to. */
  of(table: string, r: Row) {
    return this.all([...idIn(r, "id"), ...above(table, r)]);
  }
  knows = (id: string) => this.up.has(id);
}

const binned = (n: Net) => !!n.was && !!n.left && !n.was[BIN] && !!n.left[BIN];

/** Columns that hold one fact together: this device's change of one takes them all. */
const TOGETHER: Record<string, string[][]> = {
  entries: [["startAt", "endAt"]],
  entry_lines: [["itemId", "productId", "formatId", "name", "unit"]],
};
/** The tables whose rows are joined by field; any other row is one fact. */
const BY_FIELD = new Set(["entries", "entry_lines", "settings", "decisions"]);
const isPlain = (v: unknown): v is Row =>
  typeof v === "object" && v !== null && !Array.isArray(v) && !(v instanceof Date);
const differs = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b);

/** `now` with what was changed from `was` to `left`: a preference or a payload by its own keys. */
function joined(table: string, now: Row, was: Row, left: Row): Row {
  if (!BY_FIELD.has(table)) return left;
  const out: Row = { ...now };
  const take = new Set(Object.keys(left).filter((k) => differs(was[k], left[k])));
  for (const all of TOGETHER[table] ?? [])
    if (all.some((k) => take.has(k))) for (const k of all) take.add(k);
  for (const k of take) {
    const [a, b, c] = [was[k], left[k], now[k]];
    if (!isPlain(a) || !isPlain(b) || !isPlain(c)) {
      out[k] = b;
      continue;
    }
    const part: Row = { ...c };
    for (const x of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (!differs(a[x], b[x])) continue;
      if (x in b) part[x] = b[x];
      else delete part[x];
    }
    out[k] = part;
  }
  return out;
}

/** The rows of a table at a column's values, the owner's. */
async function rowsAt(t: Db, owner: Owner, table: string, column: string, ids: string[]) {
  if (!ids.length) return [];
  const of = TABLES.get(table)!;
  const col = (getTableColumns(of) as Record<string, PgColumn>)[column]!;
  return (await t
    .select()
    .from(of as PgTable)
    .where(and(ownedBy(of, owner), inArray(col, ids)))) as Row[];
}

/** Rows that are one fact together, by what they belong to: written whole, never mixed. */
type Whole = { table: string; by: string; id: string; rows: Row[] };

/** A line put on another brand holds that brand's values; a saved pasto its own ingredients. */
async function wholesOf(t: Db, owner: Owner, mine: Nets): Promise<Whole[]> {
  const [brand] = TOGETHER["entry_lines"]!;
  const [lines, items] = [new Set<string>(), new Set<string>()];
  for (const { table, was, left } of mine.values()) {
    if (
      table === "entry_lines" &&
      was &&
      left &&
      brand!.some((k) => differs(was[k], left[k]))
    )
      lines.add(String(left["id"]));
    if (table === "catalog_parts") items.add(String((left ?? was!)["itemId"]));
  }
  const read = async (table: string, by: string, ids: Set<string>) => {
    const rows = await rowsAt(t, owner, table, by, [...ids]);
    return [...ids].map((id) => ({
      table,
      by,
      id,
      rows: rows.filter((r) => r[by] === id),
    }));
  };
  return [
    ...(await read("entry_line_values", "lineId", lines)),
    ...(await read("catalog_parts", "itemId", items)),
  ];
}

/** Whether a set holds any of these ids. */
const meets = (a: Iterable<string>, b: { has(id: string): boolean }) => {
  for (const id of a) if (b.has(id)) return true;
  return false;
};

/**
 * One merge: `t` holds the server's rows as of the answer, the device's writes (`mine`) are to
 * be put over them. `list`: the others' changes one by one; `whole`: the device's own sets.
 */
class Merge {
  private family = new Family();
  private theirs: Nets;
  /** The row there now: the database's, or as this merge puts it. */
  private now = new Map<string, Row>();
  private out: Nets = new Map();
  /** Taken away here, changed there: they stay. */
  private kept = new Set<string>();
  /** Deleted there for good, not made again since. */
  private deleted: Set<string>;
  /** Taken away here. */
  private gone = new Set<string>();
  /** A saved pasto, or a repeat, of this device whose name another holds there: that one. */
  private twin = new Map<string, string>();

  constructor(
    private t: Db,
    private owner: Owner,
    private mine: Nets,
    private list: Change[][],
    private whole: Whole[],
  ) {
    this.theirs = netOf(list.flat());
    this.deleted = new Set(
      [...this.theirs.values()].flatMap((n) => (n.left ? [] : idIn(n.was!, "id"))),
    );
  }

  async run(): Promise<Net[]> {
    await this.read();
    this.stay();
    await this.comeBack();
    await this.twins();
    this.sets();
    for (const n of this.mine.values()) this.one(n);
    await this.places();
    return [...this.out.values()].filter((n) => !same(n.was, n.left));
  }

  private load(table: string, rows: Row[]) {
    for (const r of rows) {
      this.family.learn(table, r);
      this.now.set(placeOf(table, r), r);
    }
  }

  private put(table: string, left: Row | null, at: Row) {
    const p = placeOf(table, at);
    const had = this.out.get(p);
    if (had) had.left = left;
    else this.out.set(p, { table, was: this.now.get(p) ?? null, left });
    if (left) this.now.set(p, left);
    else this.now.delete(p);
  }

  /** What is there now of each row to write, and what every row belongs to. */
  private async read() {
    const { t, owner, mine, theirs, family } = this;
    const all = [...mine.values(), ...theirs.values()];
    for (const n of all) family.learn(n.table, n.left ?? n.was);
    const missing = (k: string) => [
      ...new Set(
        all.flatMap((n) => idIn(n.left ?? n.was!, k)).filter((id) => !family.knows(id)),
      ),
    ];
    this.load(
      "entry_lines",
      await rowsAt(t, owner, "entry_lines", "id", missing("lineId")),
    );
    const held = [...mine.values()].flatMap((n) => [
      ...family.of(n.table, n.left ?? n.was!),
    ]);
    const above = [...missing("entryId"), ...missing("parentId"), ...held];
    this.load("entries", await rowsAt(t, owner, "entries", "id", [...new Set(above)]));
    const of = new Map<string, Row[]>();
    for (const n of mine.values())
      of.set(n.table, [...(of.get(n.table) ?? []), n.left ?? n.was!]);
    for (const [name, rows] of of) {
      const table = TABLES.get(name)!;
      const found = await t
        .select()
        .from(table as PgTable)
        .where(and(ownedBy(table, owner), or(...rows.map((r) => byKey(table, r)))));
      this.load(name, found as Row[]);
    }
    for (const w of this.whole)
      this.load(w.table, await rowsAt(t, owner, w.table, w.by, [w.id]));
  }

  /** What this device took away and another changed since: it stays (Q-647 (a)). */
  private stay() {
    const touched = new Set<string>();
    for (const n of this.theirs.values()) {
      // taken to the bin there too: no change to keep
      if (binned(n)) continue;
      const ids = n.left ? named(n.left) : above(n.table, n.was!);
      for (const id of this.family.all(ids)) touched.add(id);
    }
    // deleted there for good: its lines went with it, that is no change of it
    for (const id of this.deleted) touched.delete(id);
    const away = [...this.mine.values()].filter(
      (n) => typeof n.was?.["id"] === "string" && (!n.left || binned(n)),
    );
    for (const n of away) {
      const id = String(n.was!["id"]);
      (touched.has(id) ? this.kept : this.gone).add(id);
    }
    // a session stays with the exercises that left with it
    for (const n of away)
      if (n.left && meets(above(n.table, n.was!), this.kept)) {
        this.kept.add(String(n.was!["id"]));
        this.gone.delete(String(n.was!["id"]));
      }
    // what stays keeps what it names: a pasto its saved pasto, that one its ingredients
    for (let more = true; more;) {
      more = false;
      for (const n of this.mine.values()) {
        if (n.left || !meets(this.family.of(n.table, n.was!), this.kept)) continue;
        for (const id of named(n.was!))
          if (this.gone.delete(id)) {
            this.kept.add(id);
            more = true;
          }
      }
    }
  }

  /** What another took away and this device changed since: back, with all that left with it. */
  private async comeBack() {
    const wanted = new Set<string>();
    for (const n of this.mine.values()) {
      const r = n.left ?? n.was!;
      if (meets(this.family.of(n.table, r), this.kept)) continue;
      const ids = this.family.all(n.left && !binned(n) ? named(r) : above(n.table, r));
      if (!meets(ids, this.gone)) for (const id of ids) wanted.add(id);
    }
    const unbin = [];
    for (const id of wanted) {
      this.back(id);
      const e = this.now.get(placeOf("entries", { id }));
      const theirs = this.theirs.get(placeOf("entries", { id }));
      if (e && theirs && binned(theirs)) unbin.push(e);
    }
    const under = await rowsAt(
      this.t,
      this.owner,
      "entries",
      "parentId",
      unbin.map((e) => String(e["id"])),
    );
    for (const e of under)
      if (!this.now.has(placeOf("entries", e))) this.load("entries", [e]);
    for (const e of [...unbin, ...under]) {
      const parent = unbin.find((x) => x["id"] === e["parentId"]);
      if (!unbin.includes(e) && differs(parent?.[BIN], e[BIN])) continue;
      if (!this.gone.has(String(e["id"]))) this.put("entries", { ...e, [BIN]: null }, e);
    }
  }

  /** A thing deleted there, put again with every row that went with it, and what those name. */
  private back(id: string) {
    const away = (c: Change) => {
      const after = new Set(c.after.map((r) => placeOf(c.table, r)));
      return c.before.filter((r) => !after.has(placeOf(c.table, r)));
    };
    const change = this.list.findLast((rows) =>
      rows.some((c) => away(c).some((r) => r["id"] === id)),
    );
    if (!change) return;
    const root = change.find((c) => away(c).some((r) => r["id"] === id))!.table;
    // there again since, or never gone
    if (this.theirs.get(placeOf(root, { id }))?.left !== null) return;
    if (this.now.has(placeOf(root, { id }))) return;
    const drink = this.theirs.get(placeOf(root, { id }))!.was!;
    if (root === "entries" && isDrink(String(drink["kind"])))
      throw new Undone(`the drink ${id} was undone on another device`);
    for (const c of change)
      for (const r of away(c)) {
        if (!this.family.of(c.table, r).has(id)) continue;
        this.family.learn(c.table, r);
        this.put(c.table, r, r);
        for (const other of named(r)) if (other !== id) this.back(other);
      }
  }

  /**
   * Two things of one name, one on each side: the one there, for both, when this device made its
   * own from an entry (a pasto put in the Elenco, and each typed line of it): what it is made of is
   * in the entry's lines. So too one that comes back (`comeBack`) after its name was taken there,
   * and a repeat (`repeatTwin`), after the things it holds.
   */
  private async twins() {
    const all = [...this.mine.values()];
    const saved = new Set(
      all.flatMap((n) => (n.table === "entries" && n.left ? idIn(n.left, "itemId") : [])),
    );
    // a typed line kept with its pasto is a thing of its own, that only the pasto's parts name;
    // one composed by hand is not joined: its ingredients are nowhere else
    const typed = new Set(
      all.flatMap(({ table, left }) =>
        table === "catalog_values" && left?.["field"] === ESTIMATE_MARK
          ? idIn(left, "itemId")
          : [],
      ),
    );
    for (const { table, left } of all)
      if (table === "catalog_parts" && left)
        for (const id of idIn(left, "partItemId")) if (typed.has(id)) saved.add(id);
    for (const { table, was, left } of all) {
      const id = String(left?.["id"]);
      if (table === "catalog_items" && !was && saved.has(id)) await this.twinOf(left!);
    }
    for (const { table, was, left } of all)
      if (table === "catalog_items" && !was && comesBack(left))
        await this.repeatTwin(left!);
    const back = [...this.out.values()];
    for (const { table, was, left } of back)
      if (table === "catalog_items" && !was && left)
        await (comesBack(left) ? this.repeatTwin(left) : this.twinOf(left));
    await this.oneADay();
    if (!this.twin.size) return;
    for (const { table, left } of back)
      if (left)
        this.put(table, this.dropped(table, left) ? null : this.renamed(left), left);
  }

  /** The live thing there of this saved one's name, kept for both; none: it stays its own. */
  private async twinOf(left: Row) {
    const id = String(left["id"]);
    // a ricetta stands under its dish, that one's twin where it has one
    const { catalog, name, parentId } = this.renamed(left) as Record<
      string,
      string | null
    >;
    // saved from an entry's lines, by its type or its dish's; two cibi of one name are a clash
    const type = typeOfItem(catalog!);
    const above = type?.family.rule === "levels" && type.family.parent;
    const from = type?.savedFrom ?? (above ? typeOfItem(above)?.savedFrom : undefined);
    if (left[BIN] || from?.parts !== "lines") return;
    const there = await liveTwin(this.t, this.owner, catalog!, name!, parentId, id);
    // one this device takes away leaves its name to the new one
    if (there && !this.gone.has(there)) this.twin.set(id, there);
  }

  /** A blocco's rows, as this merge has them; `mine`: with what this device wrote of it. */
  private async repeat(id: string, mine: boolean): Promise<Repeat> {
    const rows = async (table: string, by: string) => {
      const at = new Map<string, Row>();
      const add = (r: Row) => void (r[by] === id && at.set(placeOf(table, r), r));
      (await rowsAt(this.t, this.owner, table, by, [id])).forEach(add);
      for (const [p, r] of this.now) if (p.startsWith(table + "[")) add(r);
      for (const [p, n] of mine ? this.mine : []) {
        if (n.left && n.table === table) add(n.left);
        if (!n.left) at.delete(p);
      }
      return [...at.values()].map(this.renamed);
    };
    const values = await rows("catalog_values", "itemId");
    return {
      item: (await rows("catalog_items", "id"))[0]!,
      values: new Map(values.map((r) => [String(r["field"]), r])),
      parts: await rows("catalog_parts", "itemId"),
    };
  }

  /**
   * A repeat of this device's whose name one there has (PL-44): the same thing at the same place
   * is that one, on the days of both; any other takes the next free number, as one made beside it
   * would (`freeName`), so neither goes.
   */
  private async repeatTwin(item: Row) {
    if (item[BIN]) return;
    const id = String(item["id"]);
    const mine = await this.repeat(id, true);
    const [full, catalog] = [String(mine.item["name"]), String(item["catalog"])];
    const own = new Set(
      [...this.mine.values(), ...this.out.values()].flatMap(({ table, left: r }) =>
        table === "catalog_items" && comesBack(r) && r!["id"] !== id
          ? [String(r!["name"]).toLowerCase()]
          : [],
      ),
    );
    let name = full;
    for (let n = 1; ; n += 1) {
      const at = await liveTwin(this.t, this.owner, catalog, name, null, id);
      const there = at && !this.gone.has(at) ? at : null;
      if (there && (await this.joins(mine, there))) return;
      if (!there && (name === full || !own.has(name.toLowerCase()))) break;
      name = numbered(mine, n);
    }
    if (name === full) return;
    this.write("catalog_items", { ...mine.item, name });
    for (const r of titled(mine)) this.write("catalog_values", r);
  }

  /** A row of this device's own thing, written otherwise than it was. */
  private write(table: string, r: Row) {
    const p = placeOf(table, r);
    const n = this.mine.get(p);
    if (n) n.left = r;
    if (this.now.has(p)) this.put(table, r, r);
    else if (!n) this.mine.set(p, { table, was: null, left: r });
  }

  /** The repeat `there` for this one too, where they are one: it takes its days. */
  private async joins(mine: Repeat, there: string) {
    const [id, its] = [mine.item["id"], await this.repeat(there, false)];
    const one = [...this.mine].some(
      ([p, { table, left }]) =>
        table === "entries" &&
        left?.["blockId"] === id &&
        this.now.get(p)?.["blockId"] === there,
    );
    if (!sameRepeat(mine, its, one)) return false;
    this.twin.set(String(id), there);
    for (const [was, left] of daysOfBoth(mine, its)) {
      this.load("catalog_values", [was]);
      this.put("catalog_values", left, was);
    }
    return true;
  }

  /** One entry a day is a repeat's (PL-40): where the one there has its own, this one is no one's. */
  private async oneADay() {
    const ids = [...this.mine.values()].flatMap((n) => dayHeldBy(n, this.twin) ?? []);
    const rows = await rowsAt(this.t, this.owner, "entries", "blockId", ids);
    const key = (r: Row, block: unknown) => [r["day"], block].join();
    const has = new Map(rows.map((r) => [key(r, r["blockId"]), r["id"]]));
    for (const n of this.mine.values()) {
      const to = dayHeldBy(n, this.twin);
      if (!to) continue;
      const k = key(n.left!, to);
      if (!has.has(k)) has.set(k, n.left!["id"]);
      else if (has.get(k) !== n.left!["id"])
        n.left = { ...n.left!, blockId: n.was?.["blockId"] ?? null };
    }
  }

  /** A twin's own row, or a row of it; a ricetta under it is not: it goes under the one there. */
  private dropped = (table: string, r: Row) =>
    isCatalog(table) && meets([...idIn(r, "id"), ...idIn(r, "itemId")], this.twin);

  /** In the bin here, deleted there: gone, and what this device put under it. */
  private away = (ids: Iterable<string>) =>
    [...ids].some((id) => this.gone.has(id) && this.deleted.has(id));

  /**
   * The sets written here whole: what is there of them goes. A thing taken away here has its set
   * taken away row by row too, never left to the schema's cascade: a later merge that keeps the
   * thing puts back only the rows its change holds.
   */
  private sets() {
    for (const w of this.whole) {
      const of = this.family.all([w.id]);
      if (meets(of, this.kept) || this.away(of) || this.twin.has(w.id)) continue;
      const own = new Set(w.rows.map((r) => placeOf(w.table, r)));
      for (const [p, r] of [...this.now])
        if (p.startsWith(w.table + "[") && r[w.by] === w.id && !own.has(p))
          this.put(w.table, null, r);
      for (const r of w.rows) this.put(w.table, this.renamed(r), r);
    }
  }

  private renamed = (r: Row): Row =>
    this.twin.size
      ? Object.fromEntries(
          Object.entries(r).map(([k, v]) => [k, this.twin.get(v as string) ?? v]),
        )
      : r;

  /** One row of this device's, over the one there. */
  private one({ table, was, left }: Net) {
    const r = left ?? was!;
    if (this.dropped(table, r)) return;
    if (this.whole.some((w) => w.table === table && r[w.by] === w.id)) return;
    const p = placeOf(table, r);
    const there = this.now.get(p);
    if (!left) {
      if (!there || meets(this.family.of(table, r), this.kept)) return;
      // a value changed there since stays, as a thing does
      if (typeof r["id"] !== "string" && this.theirs.get(p)?.left) return;
      return this.put(table, null, r);
    }
    const stays = binned({ table, was, left }) && this.kept.has(String(left["id"]));
    if (!there && this.away(this.family.of(table, r))) return;
    const to = this.renamed(stays ? { ...left, [BIN]: null } : left);
    if (
      stays &&
      !Object.keys(to).some((k) => k !== "updatedAt" && differs(to[k], was![k]))
    )
      return;
    if (!there) return this.put(table, to, r);
    if (was) return this.put(table, joined(table, there, was, to), r);
    // the settings made on both: the ones there, with this device's preferences
    if (table === "settings")
      return this.put(
        table,
        { ...there, prefs: { ...(there["prefs"] as Row), ...(to["prefs"] as Row) } },
        r,
      );
    this.put(table, to, r);
  }

  /** Lines put in a pasto where another holds their place: after its last. */
  private async places() {
    const made = [...this.out.values()].filter(
      (n) => n.table === "entry_lines" && n.left && !n.was,
    );
    const of = [...new Set(made.map((n) => String(n.left!["entryId"])))];
    const found = await rowsAt(this.t, this.owner, "entry_lines", "entryId", of);
    for (const id of of) {
      const mine = made.filter((n) => n.left!["entryId"] === id);
      const at = new Set<number>();
      for (const r of found) {
        const n = this.out.get(placeOf("entry_lines", r));
        const is = n ? n.left : r;
        if (is && is["entryId"] === id) at.add(Number(is["position"]));
      }
      mine.sort((a, b) => Number(a.left!["position"]) - Number(b.left!["position"]));
      for (const n of mine) {
        let position = Number(n.left!["position"]);
        if (at.has(position)) position = Math.max(...at) + 1;
        at.add(position);
        n.left = { ...n.left!, position };
      }
    }
  }
}

/**
 * The others' changes taken on a device that may hold writes of its own to send, in one
 * transaction: those the server lists as stored leave its outbox first. `also`: what goes with
 * it or not at all (the device's mark). `refused`: a change of the outbox the server would not
 * store. That one, and any the join finds no rule for, goes aside (`device.aside`, Q-683 (a))
 * with the later ones that stand on it (`withLater`: they cannot be sent without it), and the
 * device's rows are again the server's and what is left in the outbox. Answers how many went.
 * Throws `Clash`, nothing written, when the others' changes break a rule by themselves.
 */
export async function takeUnder(
  db: Db,
  owner: Owner,
  since: { changes: Listed[]; stored: string[] },
  also: (t: Db) => Promise<void> = async () => {},
  refused?: { changeId: string; why: string },
): Promise<number> {
  const list = since.changes.map((c) => owned(owner, c.rows));
  const out = new Map(refused ? [[refused.changeId, refused.why]] : []);
  const take = new Taking(db, owner, list, since.stored);
  // each turn sets one more aside, so it ends
  for (;;) {
    const kept: string[] = [];
    try {
      return await take.run(out, also, kept);
    } catch (e) {
      const why = refusal(e);
      if (!why || !kept.length) throw e;
      out.set(...(await take.first(out, kept, why)));
    }
  }
}

/** One answer taken, tried with some of the device's changes left out. */
class Taking {
  constructor(
    private db: Db,
    private owner: Owner,
    private list: Change[][],
    private stored: string[],
  ) {}

  /**
   * The first of `kept` that breaks the join, and why: those before it go through, with it they
   * do not (`why`: all of them together). By halves, each try put back; only a refusal, a rare
   * thing, comes here.
   */
  async first(
    out: Map<string, string>,
    kept: string[],
    why: string,
  ): Promise<[changeId: string, why: string]> {
    /** Why the first `n` do not go through; null: they do. */
    const broke = (n: number) =>
      this.run(out, async () => {}, [], new Set(kept.slice(0, n))).then(
        () => null,
        (e: unknown) => {
          if (e instanceof Tried) return null;
          const no = refusal(e);
          if (no) return no;
          throw e;
        },
      );
    const alone = await broke(0);
    if (alone) throw new Clash(alone);
    let [good, bad, no] = [0, kept.length, why];
    while (bad - good > 1) {
      const n = (good + bad) >> 1;
      const said = await broke(n);
      if (said) [bad, no] = [n, said];
      else good = n;
    }
    return [kept[bad - 1]!, no];
  }

  /**
   * The answer taken without the changes of `out`; `kept` is told those still to send. `only`: a
   * try, with these alone of them, put back at its end (`Tried`).
   */
  async run(
    out: Map<string, string>,
    also: (t: Db) => Promise<void>,
    kept: string[],
    only?: Set<string>,
  ): Promise<number> {
    const { db, owner, list, stored } = this;
    const device = sideOf(db);
    const own = and(ownedBy(changes, owner), eq(changes.device, device));
    return db.transaction(async (tx) => {
      const t = tx as unknown as Db;
      const write = (rows: Change[]) => applyRows(t, owner, rows);
      const takeBack = (mine: Nets) =>
        write(
          inOrder([...mine.values()].map((n) => ({ ...n, was: n.left, left: n.was }))),
        );
      if (stored.length)
        await t.delete(changes).where(and(own, inArray(changes.changeId, stored)));
      const pending: Unsent[] = (
        await t
          .select({ changeId: changes.changeId, rows: changes.rows })
          .from(changes)
          .where(own)
          .orderBy(asc(changes.seq))
      ).map((p) => ({ ...p, rows: owned(owner, p.rows) }));
      const off = withLater(pending, out);
      const rest = pending.filter((p) => !off.has(p.changeId));
      kept.push(...rest.map((p) => p.changeId));
      const send = only ? rest.filter((p) => only.has(p.changeId)) : rest;
      if (send.length < pending.length) {
        // the device as if the others had never been written; those left keep their ids, so a
        // send of them still on its way is stored once
        await takeBack(netOf(pending.flatMap((p) => p.rows)));
        for (const p of send) await write(p.rows);
      }
      if (list.length && send.length) {
        const mine = netOf(send.flatMap((p) => p.rows));
        const whole = await wholesOf(t, owner, mine);
        await takeBack(mine);
        for (const rows of list) await write(rows);
        const rows = inOrder(await new Merge(t, owner, mine, list, whole).run());
        await write(rows);
        if (only) throw new Tried();
        await putAside(t, owner, device, off);
        await t.delete(changes).where(own);
        // apart, never one change: refused later, one of them goes aside without the others
        for (const part of apart(rows)) await addChange(t, owner, part, { device });
      } else {
        for (const rows of list) await write(rows);
        if (only) throw new Tried();
        await putAside(t, owner, device, off);
      }
      await also(t);
      return off.size;
    });
  }
}
