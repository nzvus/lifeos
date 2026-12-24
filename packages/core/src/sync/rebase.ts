/**
 * core/sync/rebase.ts — what others changed, taken on a device that has writes of its own to send
 * (DT-66; ADR-0070; W-237, Q-647 (a): «the changed pasto stays: nothing you wrote is lost… When
 * both devices add an ingredient, both stay»).
 *
 * The server stores a batch only from a device that has seen every change before it
 * (`batch.ts` `sync`, `behind`), so each merge is made here, once, with both sides known: the
 * device's unsent writes are taken back, the others' rows written in their order, and the writes
 * put again on top as one change, whose rows are what the server will hold. The device is then
 * the server's rows and its outbox, always. What meets:
 * - **One row changed on both:** what this device changed of it wins, the rest is the others'
 *   (`joined`: an entry, a line, the settings, a decision by field; any other row whole).
 * - **Taken away here, changed there** (the bin, an «Annulla» of an add, a line removed): it stays.
 * - **Taken away there, changed here:** it comes back whole, with what was changed.
 * - **A line added on both:** both stay, this device's after the others'.
 * - **A pasto put in the Elenco on both under one name:** the one already there is kept for both.
 * What no rule joins (a cibo of one name made on both, two entries of one blocco) throws `Clash`,
 * and nothing is written: the device stops, its outbox whole (Q-594 (a)). Node-free.
 * shortcut: the writes put again are one change, sent whole; upgrade when a device's unsent
 * writes pass a body's 4,5 MB (about 3.000 glasses).
 */
import { and, asc, eq, getTableColumns, inArray, or } from "drizzle-orm";
import { getTableConfig, type PgColumn, type PgTable } from "drizzle-orm/pg-core";
import { liveTwin } from "../catalog/live";
import type { Db } from "../db/db";
import { changes } from "../db/schema/changes";
import { ownedBy, type Owner } from "../identity/owner";
import { typeOfItem } from "../kinds";
import {
  byKey,
  keyOf,
  keyText,
  PARENTS_FIRST,
  TABLES,
  type Change,
} from "../verbs/writer";
import { applyRows, brokenRule, owned, type Listed } from "./batch";
import { addChange, sideOf } from "./list";

type Row = Record<string, unknown>;
/** A row as it was and as it is left; null: no row. */
type Net = { table: string; was: Row | null; left: Row | null };
type Nets = Map<string, Net>;
const BIN = "deletedAt";

/** The device's writes and the others' cannot both stand by the schema's rules. */
export class Clash extends Error {
  constructor(
    readonly detail: string,
    /** The first unsent change that touches the table refused. */
    readonly changeId?: string,
  ) {
    super(detail);
  }
}

const same = (a: Row | null, b: Row | null) => JSON.stringify(a) === JSON.stringify(b);
const placeOf = (table: string, r: Row) => table + keyText(keyOf(TABLES.get(table)!), r);
const names = PARENTS_FIRST.map((t) => getTableConfig(t).name);
const isCatalog = (table: string) => /^(catalog_|price_)/.test(table);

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

/** The columns that say what a row belongs to: with it, it stays or goes. */
const BELONGS = ["entryId", "lineId", "parentId", "fromId", "toId", "movementId"];
const idIn = (r: Row, k: string) => (typeof r[k] === "string" ? [r[k]] : []);
const above = (table: string, r: Row) => [
  ...BELONGS.flatMap((k) => idIn(r, k)),
  ...(isCatalog(table) ? idIn(r, "itemId") : []),
];
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
/** Every thing a row names, itself too. */
const named = (r: Row) =>
  Object.entries(r).flatMap(([k, v]) =>
    k !== "userId" && typeof v === "string" && UUID.test(v) ? [v] : [],
  );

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
  /** A saved pasto of this device whose name another holds there: that one. */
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
   * own from an entry (a pasto put in the Elenco): what it is made of is in the entry's lines. So
   * too one that comes back (`comeBack`) after its name was taken there.
   */
  private async twins() {
    const all = [...this.mine.values()];
    const saved = new Set(
      all.flatMap((n) => (n.table === "entries" && n.left ? idIn(n.left, "itemId") : [])),
    );
    for (const { table, was, left } of all) {
      const id = String(left?.["id"]);
      if (table === "catalog_items" && !was && saved.has(id)) await this.twinOf(left!);
    }
    const back = [...this.out.values()];
    for (const { table, was, left } of back)
      if (table === "catalog_items" && !was && left) await this.twinOf(left);
    if (!this.twin.size) return;
    for (const { table, left } of back)
      if (left)
        this.put(table, this.dropped(table, left) ? null : this.renamed(left), left);
  }

  /** The live thing there of this saved one's name, kept for both; none: it stays its own. */
  private async twinOf(left: Row) {
    const id = String(left["id"]);
    const { catalog, name, parentId } = left as Record<string, string | null>;
    // saved from an entry's lines, by its type; two cibi of one name are a clash
    if (left[BIN] || typeOfItem(catalog!)?.savedFrom?.parts !== "lines") return;
    const there = await liveTwin(this.t, this.owner, catalog!, name!, parentId, id);
    // one this device takes away leaves its name to the new one
    if (there && !this.gone.has(there)) this.twin.set(id, there);
  }

  private dropped = (table: string, r: Row) => meets(this.family.of(table, r), this.twin);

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
      if (meets(of, this.kept) || this.away(of) || meets(of, this.twin)) continue;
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
 * it or not at all (the device's mark). Throws `Clash`, nothing written, when no rule joins them.
 */
export async function takeUnder(
  db: Db,
  owner: Owner,
  since: { changes: Listed[]; stored: string[] },
  also: (t: Db) => Promise<void> = async () => {},
): Promise<void> {
  const device = sideOf(db);
  const list = since.changes.map((c) => owned(owner, c.rows));
  const own = and(ownedBy(changes, owner), eq(changes.device, device));
  let pending: { changeId: string; rows: Change[] }[] = [];
  let at = "";
  /** One change's rows, the table it is on kept for a refusal. */
  const write = async (t: Db, rows: Change[]) => {
    for (const c of rows) {
      at = c.table;
      await applyRows(t, owner, [c]);
    }
  };
  try {
    await db.transaction(async (tx) => {
      const t = tx as unknown as Db;
      if (since.stored.length)
        await t.delete(changes).where(and(own, inArray(changes.changeId, since.stored)));
      pending = (
        await t
          .select({ changeId: changes.changeId, rows: changes.rows })
          .from(changes)
          .where(own)
          .orderBy(asc(changes.seq))
      ).map((p) => ({ ...p, rows: owned(owner, p.rows) }));
      if (list.length && pending.length) {
        const mine = netOf(pending.flatMap((p) => p.rows));
        const whole = await wholesOf(t, owner, mine);
        await write(
          t,
          inOrder([...mine.values()].map((n) => ({ ...n, was: n.left, left: n.was }))),
        );
        for (const rows of list) await write(t, rows);
        const rows = inOrder(await new Merge(t, owner, mine, list, whole).run());
        await write(t, rows);
        await t.delete(changes).where(own);
        await addChange(t, owner, rows, { device });
      } else for (const rows of list) await write(t, rows);
      await also(t);
    });
  } catch (e) {
    const broke = pending.length ? brokenRule(e) : null;
    if (!broke) throw e;
    throw new Clash(
      broke,
      pending.find((p) => p.rows.some((c) => c.table === at))?.changeId,
    );
  }
}
