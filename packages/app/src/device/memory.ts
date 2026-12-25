/**
 * What the device's worker remembers between two asks (W-237 A1): a select's rows, and the pieces
 * of `core/db/kept.ts`, each until a table it read is written. The worker holds the database
 * alone, so every write passes here: the page's, and what a sync or a first load brings.
 *
 * Why a remembered answer is the one Postgres would give now — argued from: (P1) an answer is a
 * function of the statement, its values and the rows of the tables its text names: no view,
 * trigger, rule or function of ours stands between (asked of the catalogue by `look`; with one,
 * nothing is remembered), and only the functions of `STEADY` are let in, none of them a clock;
 * (P2) a write changes the tables its text names and, when it deletes, those a foreign key
 * empties or clears after it (`look`, from the catalogue); (P3) each such table is marked before
 * the write is sent and again once it is committed or undone, and an answer carries the marks
 * from before it was asked: one asked before the commit is never current after it. A write not
 * understood marks every table; one that makes or alters a table ends the remembering until
 * `look` is called again. Nothing read inside a transaction is remembered.
 *
 * An answer asked again and found equal keeps its stamp, so a piece built on it stands: a glass
 * of water writes `entries`, and what was read of his gym is asked again but not computed again.
 *
 * `kept`'s pieces: a worker has no AsyncLocalStorage to say which computation a read belongs to,
 * so a read counts for every piece being computed at that moment. A piece can only drop too
 * often, never too late. Node-free: the worker runs it.
 *
 * What some asks read can outlive the worker (`pack`, `unpack`; `answers.ts`): the answers with
 * their tables, to be given before the database is open. `before` is told each write that may
 * change one of them, before it is sent.
 */
import type { KeepTools } from "@lifeos/core/db/kept";
import { ofEntries, reaches, shapeOf, type EntryRow, type Shape } from "./reach";
import { Entries } from "./wrote";

/** The functions a remembered select may call: each a function of its arguments alone. */
const STEADY = new Set(
  (
    "abs any array array_agg array_position avg bool_and bool_or cardinality ceil coalesce concat count " +
    "date_part date_trunc dense_rank extract first_value floor greatest jsonb_agg " +
    "jsonb_array_elements jsonb_array_elements_text jsonb_array_length jsonb_build_array " +
    "jsonb_build_object jsonb_object_agg json_agg json_build_array json_build_object lag " +
    "last_value least length lower max min nullif rank round row_number string_agg substr " +
    "split_part sum to_char to_jsonb trim unnest upper " +
    // words a parenthesis may follow
    "all and as asc by case distinct else exists filter from having in interval is join lateral like limit not " +
    "numeric on or order over partition select then union values varchar when where with"
  ).split(" "),
);
const TIMED =
  /\bcurrent_\w+\b|\blocaltime(stamp)?\b|\b(information_schema|pg_\w+)\b|'(now|today|tomorrow|yesterday)'|\bfor\s+(no\s+key\s+)?(update|share|key)\b|\binto\b/i;
const WRITES = /\b(insert|update|delete|merge|truncate)\b/i;
const SHAPES = /\b(create|alter|drop)\b/i;

/** The most remembered, in values (a row's columns); the longest unused leave first. */
const MOST_VALUES = 400_000;
/** The most writes of entries kept apart; an answer older than these is asked again. */
const MOST_WRITES = 200;
/** The most text held to tell `kept`'s inputs apart, in characters. */
const MOST_TEXT = 8_000_000;

type Rows = { rows: unknown[]; fields: unknown[] };
type Marks = { table: string; mark: number }[];
/** `stamp`: another for each answer that differs. */
type Asked = {
  marks: Marks;
  /** The writes of entries it already holds: those from this place on may change it. */
  at: number;
  answer: Rows;
  size: number;
  stamp: string;
  sent: Sent;
};
/** Answers as JSON holds them, each by its key with the tables it read (`pack`). */
export type Packed = {
  tables: string[];
  under: [string, string[]][];
  answers: [key: string, reads: string[], answer: Rows][];
};
/**
 * A transaction that wrote entries, or what hangs from them, each row known (`reach.ts`): a
 * select is asked again only if one of these may change it. `rows` null: not committed yet.
 */
type Wrote = { tables: Set<string>; rows: EntryRow[] | null };
/** What a select is: its text and its values, and its text read (null: not read). */
type Sent = { shape: Shape | null; params: unknown[]; tables: string[] };
/** What a statement does: a select and what it reads (null: never remembered), or a write. */
type Said = { reads: string[] | null } | { writes: string[] | "all" | "shape" };
type Piece = Parameters<KeepTools["seen"]["run"]>[0];
type SeenRead = Piece["reads"] extends Map<string, infer R> ? R : never;
type Query = (text: string, params?: unknown[], options?: object) => Promise<Rows>;
type Client = { query: Query; exec: (...a: unknown[]) => Promise<unknown> };

function freeze<T>(v: T): T {
  if (v !== null && typeof v === "object" && !Object.isFrozen(v)) {
    if (ArrayBuffer.isView(v)) return v;
    Object.freeze(v);
    for (const x of Object.values(v)) freeze(x);
  }
  return v;
}

/** The same answer: rows of texts, numbers and what JSON holds. */
function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || !a || !b) return false;
  const proto = Object.getPrototypeOf(a) as unknown;
  if (proto !== Object.getPrototypeOf(b)) return false;
  if (Array.isArray(a)) {
    const other = b as unknown[];
    return a.length === other.length && a.every((x, i) => same(x, other[i]));
  }
  // a Date, bytes: never said equal
  if (proto !== Object.prototype) return false;
  const [x, y] = [a as Record<string, unknown>, b as Record<string, unknown>];
  const keys = Object.keys(x);
  const others = Object.keys(y);
  // in their order too: a caller may list them
  return (
    keys.length === others.length &&
    keys.every((k, i) => k === others[i] && same(x[k], y[k]))
  );
}

/** A value JSON gives back equal: no Date, no bytes, no number it cannot write. */
function plain(v: unknown): boolean {
  if (typeof v === "number") return Number.isFinite(v) && !Object.is(v, -0);
  if (v === null || typeof v === "string" || typeof v === "boolean") return true;
  if (typeof v !== "object") return false;
  if (Array.isArray(v)) return v.every(plain);
  return Object.getPrototypeOf(v) === Object.prototype && Object.values(v).every(plain);
}

export class Memory {
  /** Counts for a measure: selects answered from memory, sent, sent and not to be remembered. */
  readonly counts = { given: 0, asked: 0, passed: 0 };
  /** Every table's name as one search; null: nothing is remembered (`look` not run, or refused). */
  private names: RegExp | null = null;
  private tables: string[] = [];
  /** The tables a delete in one empties or clears, and theirs. */
  private under = new Map<string, string[]>();
  private marks = new Map<string, number>();
  private said = new Map<string, Said>();
  private asked = new Map<string, Asked>();
  private held = 0;
  private stampId = 0;
  /** The asks on their way, for a second one at the same moment. */
  private flying = new Map<string, { marks: Marks; at: number; got: Promise<Asked> }>();
  private wrote: Wrote[] = [];
  /** The place of the first of `wrote`: how many were let go before it. */
  private gone = 0;
  private shapes = new Map<string, Shape | null>();
  private texts = new Map<string, string>();
  private textHeld = 0;
  private textId = 0;
  /** The pieces being computed now. */
  private open = new Set<Piece>();
  /** The writes and transactions under way. */
  private writing = 0;
  /** Where `usedBy` notes the answers asked for. */
  private used: Set<string> | null = null;
  /** The tables the answers last packed, or unpacked, were read from. */
  private packed = new Set<string>();
  /** An answer asked again came out another, since `doubt`. */
  private differed = false;
  /** Told before a write that may change a packed answer is sent. */
  before: () => void = () => {};
  private readonly send: Query;

  /** `client`'s own `query`, `exec` and `transaction` are replaced: give it to Drizzle after. */
  constructor(client: object) {
    const c = client as unknown as Client & {
      transaction: (f: (tx: Client) => Promise<unknown>) => Promise<unknown>;
      sql: unknown;
    };
    this.send = c.query.bind(client);
    const exec = c.exec.bind(client);
    const transaction = c.transaction.bind(client);
    c.query = (text, params, options) => this.query(text, params ?? [], options);
    c.exec = (...a) => this.around(this.writeOf(String(a[0])), () => exec(...a));
    // no caller of ours; refused, or a write by it would go unseen
    c.sql = () => {
      throw new Error(
        "the device's database is written through query, exec and transaction",
      );
    };
    c.transaction = (f) => this.inside(transaction, f);
  }

  /** The tables and their foreign keys, from the catalogue: after the migrations, before the asks. */
  async look(): Promise<void> {
    const one = async (text: string) =>
      (await this.send(text)).rows as { a: string; b: string }[];
    const own = `n.nspname not in ('pg_catalog', 'information_schema', 'pg_toast')`;
    const tables = await one(
      `select c.relname as a, c.relkind::text as b from pg_class c
         join pg_namespace n on n.oid = c.relnamespace
         where ${own} and c.relkind in ('r', 'p', 'v', 'm', 'f')`,
    );
    const odd = await one(
      `select tgname as a, '' as b from pg_trigger where not tgisinternal
       union all select p.proname, '' from pg_proc p join pg_namespace n on n.oid = p.pronamespace where ${own}
       union all select r.rulename, '' from pg_rewrite r join pg_class c on c.oid = r.ev_class
         join pg_namespace n on n.oid = c.relnamespace where ${own}`,
    );
    const keys = await one(
      `select p.relname as a, c.relname as b from pg_constraint k
         join pg_class p on p.oid = k.confrelid join pg_class c on c.oid = k.conrelid
         where k.contype = 'f' and k.confdeltype in ('c', 'n', 'd')`,
    );
    const renames = await one(
      `select conname as a, '' as b from pg_constraint where contype = 'f' and confupdtype in ('c', 'n', 'd')`,
    );
    this.forgetAll();
    this.said.clear();
    this.shapes.clear();
    this.names = null;
    if (odd.length || renames.length || tables.some((t) => t.b !== "r")) return;
    const all = [...new Set(tables.map((t) => t.a))];
    this.know(
      all,
      all.map((t) => {
        const all = new Set<string>();
        const add = (p: string) => {
          for (const k of keys)
            if (k.a === p && !all.has(k.b)) {
              all.add(k.b);
              add(k.b);
            }
        };
        add(t);
        return [t, [...all]];
      }),
    );
  }
  private know(tables: string[], under: [string, string[]][]): void {
    this.tables = tables;
    this.under = new Map(under);
    this.names = new RegExp(`\\b(${tables.join("|")})\\b`, "g");
  }

  /** What `run` asks for, noted in `keys`; what others ask meanwhile too, which harms nothing. */
  async usedBy(keys: Set<string>, run: () => Promise<unknown>): Promise<void> {
    this.used = keys;
    try {
      await run();
    } finally {
      this.used = null;
    }
  }

  /**
   * These answers, to outlive the worker; null when one of them is no longer the database's, or a
   * write is under way. From here on `before` is told of each write that may change one. One that
   * JSON would not give back equal is left out: it is asked again.
   */
  pack(keys: Iterable<string>): Packed | null {
    if (!this.names || this.writing) return null;
    const answers: Packed["answers"] = [];
    // in one order, so equal answers are an equal text
    for (const key of [...keys].sort()) {
      const had = this.asked.get(key);
      if (!had || !this.stands(had.sent, had)) return null;
      const { rows, fields } = had.answer;
      if (plain(rows)) answers.push([key, had.sent.tables, { rows, fields }]);
    }
    this.packed = new Set(answers.flatMap(([, reads]) => reads));
    return { tables: this.tables, under: [...this.under], answers };
  }

  /** Answers packed by a worker before this one, given from now on; in place of `look`. */
  unpack(from: Packed): void {
    this.forgetAll();
    this.know(from.tables, from.under);
    this.packed = new Set(from.answers.flatMap(([, reads]) => reads));
    for (const [key, reads, answer] of from.answers) {
      const size = answer.rows.length * answer.fields.length + 1;
      this.asked.set(key, {
        marks: reads.map((table) => ({ table, mark: this.markOf(table) })),
        at: this.place(),
        answer: freeze(answer),
        size,
        stamp: String((this.stampId += 1)),
        sent: { shape: null, params: [], tables: reads },
      });
      this.held += size;
    }
  }

  /** Every answer is asked again at its next use; one found equal stands, with what was built on it. */
  doubt(): void {
    this.differed = false;
    for (const t of this.tables) this.marks.set(t, this.markOf(t) + 1);
  }
  /** Whether an answer asked since `doubt` came out another than the one held. */
  wasWrong = () => this.differed;

  /** What `kept` needs of this database (`keepFor`): an answer's stamp stands for its md5. */
  tools(): KeepTools {
    const reads = {
      stamp: async (text: string, params: unknown[], options: unknown) => {
        const does = this.meaning(text);
        if (!("reads" in does) || !does.reads || !this.names) return null;
        return (await this.current(text, params, options as object, does.reads)).stamp;
      },
      home: this,
      verify: false,
    };
    return {
      md5: (text) => this.textKey(text),
      same: () => true,
      readsOf: () => (this.names ? reads : null),
      seen: {
        // what a kept piece read counts for every piece open now, as any read
        getStore: () => this.everyPiece(),
        run: (piece, f) => {
          this.open.add(piece);
          const done = () => void this.open.delete(piece);
          let got: ReturnType<typeof f>;
          try {
            got = f();
          } catch (e) {
            done();
            throw e;
          }
          if (got instanceof Promise) return got.finally(done) as typeof got;
          done();
          return got;
        },
      },
    };
  }

  private everyPiece() {
    const open = this.open;
    const reads = new Map<string, SeenRead>();
    reads.set = (_, r) => {
      this.count(r, open);
      return reads;
    };
    return {
      reads,
      set opaque(v: boolean) {
        if (v) for (const p of open) p.opaque = true;
      },
      get opaque() {
        return false;
      },
    };
  }

  /** A read counted for these pieces; answered in two ways to one piece, it is not kept. */
  private count(read: SeenRead, pieces: Iterable<Piece>): void {
    const key = `${read.text}|${JSON.stringify(read.params)}`;
    for (const p of pieces) {
      const had = p.reads.get(key);
      if (!had) p.reads.set(key, read);
      else if (had.stamp !== read.stamp) p.opaque = true;
    }
  }
  private unkept(): void {
    for (const p of this.open) p.opaque = true;
  }

  /** The same text, the same key: the texts themselves are compared, so two never share one. */
  private textKey(text: string): string {
    let id = this.texts.get(text);
    if (id === undefined) {
      id = String((this.textId += 1));
      this.textHeld += text.length;
    } else this.texts.delete(text);
    this.texts.set(text, id);
    for (const t of this.texts.keys()) {
      if (this.textHeld <= MOST_TEXT) break;
      this.texts.delete(t);
      this.textHeld -= t.length;
    }
    return id;
  }

  private markOf = (table: string) => this.marks.get(table) ?? 0;
  private mark(what: string[] | "all" | "shape"): void {
    if (what === "shape") {
      this.names = null;
      this.said.clear();
    }
    if (typeof what === "string") this.forgetAll();
    for (const t of typeof what === "string" ? this.tables : what)
      this.marks.set(t, this.markOf(t) + 1);
  }
  private forgetAll(): void {
    this.asked.clear();
    this.held = 0;
  }

  private named(text: string): string[] {
    return this.names ? [...new Set(text.match(this.names) ?? [])] : [];
  }
  private writeOf(text: string): string[] | "all" | "shape" {
    if (SHAPES.test(text)) return "shape";
    const names = WRITES.test(text) ? this.named(text) : [];
    if (!names.length) return "all";
    if (!/\b(delete|truncate)\b/i.test(text)) return names;
    return [...new Set(names.flatMap((t) => [t, ...(this.under.get(t) ?? [])]))];
  }
  /** What a statement does, read once per text. */
  private meaning(text: string): Said {
    let said = this.said.get(text);
    if (said) return said;
    const read =
      /^\s*select\b/i.test(text) || (/^\s*with\b/i.test(text) && !WRITES.test(text));
    if (!read) said = { writes: this.writeOf(text) };
    else {
      const calls = text.replace(/"[^"]*"/g, '""').match(/\b[a-z_]\w*(?=\s*\()/gi) ?? [];
      const names = this.named(text);
      const steady =
        names.length > 0 &&
        !TIMED.test(text) &&
        calls.every((f) => STEADY.has(f.toLowerCase()));
      said = { reads: steady ? names : null };
    }
    if (this.said.size >= 2_000) this.said.clear();
    this.said.set(text, said);
    return said;
  }

  private async query(text: string, params: unknown[], options?: object): Promise<Rows> {
    const does = this.meaning(text);
    if ("writes" in does)
      return this.around(does.writes, () => this.send(text, params, options));
    // a number JSON cannot write would pass for null in the key
    const odd = params.some((p) => typeof p === "number" && !Number.isFinite(p));
    if (!does.reads || !this.names || odd) {
      this.unkept();
      this.counts.passed += 1;
      return this.send(text, params, options);
    }
    // the pieces open when it is asked: one of them is waiting for it
    const pieces = [...this.open];
    const { answer, stamp } = await this.current(text, params, options, does.reads);
    this.count({ text, params, ctx: options, stamp }, pieces);
    return answer;
  }

  private shape(text: string): Shape | null {
    let shape = this.shapes.get(text);
    if (shape === undefined) {
      if (this.shapes.size >= 2_000) this.shapes.clear();
      this.shapes.set(text, (shape = shapeOf(text)));
    }
    return shape;
  }
  /** The place an answer asked now holds: before the first write not committed yet. */
  private place(): number {
    const open = this.wrote.findIndex((w) => w.rows === null);
    return this.gone + (open < 0 ? this.wrote.length : open);
  }
  /** No write of entries from this place on may change what this select answers. */
  private untouched(sent: Sent, at: number): boolean {
    if (at < this.gone) return false;
    for (let i = at - this.gone; i < this.wrote.length; i += 1) {
      const { tables, rows } = this.wrote[i]!;
      if (!sent.tables.some((t) => tables.has(t))) continue;
      if (!rows || !sent.shape || reaches(sent.shape, sent.params, tables, rows))
        return false;
    }
    return true;
  }

  /** Nothing written since may change what this select answered then. */
  private stands = (sent: Sent, m: { marks: Marks; at: number }): boolean =>
    m.marks.every((x) => this.markOf(x.table) === x.mark) && this.untouched(sent, m.at);

  /** The answer now: remembered while no table it reads was written, else asked. */
  private async current(
    text: string,
    params: unknown[],
    options: object | undefined,
    tables: string[],
  ): Promise<Asked> {
    const array = (options as { rowMode?: string } | undefined)?.rowMode === "array";
    const key = `${array ? "a" : "o"}${JSON.stringify(params)}${text}`;
    const sent: Sent = { shape: this.shape(text), params, tables };
    const now = (m: { marks: Marks; at: number }) => this.stands(sent, m);
    this.used?.add(key);
    const had = this.asked.get(key);
    if (had && now(had)) {
      had.at = this.place();
      had.sent = sent;
      this.asked.delete(key);
      this.asked.set(key, had);
      this.counts.given += 1;
      return had;
    }
    const other = this.flying.get(key);
    if (other && now(other)) return other.got;
    this.counts.asked += 1;
    const marks = tables.map((table) => ({ table, mark: this.markOf(table) }));
    const at = this.place();
    const got = this.ask(key, sent, marks, at, () => this.send(text, params, options));
    const mine = { marks, at, got };
    this.flying.set(key, mine);
    try {
      return await got;
    } finally {
      if (this.flying.get(key) === mine) this.flying.delete(key);
    }
  }

  private async ask(
    key: string,
    sent: Sent,
    marks: Marks,
    at: number,
    send: () => Promise<Rows>,
  ): Promise<Asked> {
    const answer = await send();
    const was = this.asked.get(key);
    const equal = was && same(was.answer.rows, answer.rows);
    if (was && !equal) this.differed = true;
    const next: Asked = equal
      ? { ...was, marks, at, sent }
      : {
          marks,
          at,
          answer: freeze(answer),
          size: answer.rows.length * answer.fields.length + 1,
          stamp: String((this.stampId += 1)),
          sent,
        };
    if (was) this.held -= was.size;
    this.asked.delete(key);
    this.asked.set(key, next);
    this.held += next.size;
    for (const [k, e] of this.asked) {
      if (this.held <= MOST_VALUES) break;
      this.asked.delete(k);
      this.held -= e.size;
    }
    return next;
  }

  /** A write about to be sent: told when it may change a packed answer. */
  private sending(what: string[] | "all" | "shape"): void {
    if (typeof what === "string" || what.some((t) => this.packed.has(t))) this.before();
  }

  /** A write: its tables marked before it is sent and once it is done, whatever its end. */
  private async around<T>(
    what: string[] | "all" | "shape",
    run: () => Promise<T>,
  ): Promise<T> {
    this.unkept();
    this.sending(what);
    this.mark(what);
    this.writing += 1;
    try {
      return await run();
    } finally {
      this.mark(what);
      this.writing -= 1;
    }
  }

  private async inside(
    transaction: (f: (tx: Client) => Promise<unknown>) => Promise<unknown>,
    f: (tx: Client) => Promise<unknown>,
  ): Promise<unknown> {
    this.unkept();
    const wrote: (string[] | "all" | "shape")[] = [];
    const entries = new Entries();
    // its rows not known until it is committed: what reads these tables is asked again meanwhile
    const mine: Wrote = { tables: new Set(), rows: null };
    let whole = false;
    this.writing += 1;
    const note = (what: string[] | "all" | "shape") => {
      wrote.push(what);
      this.mark(what);
    };
    const all = () => {
      if (mine.tables.size) note([...mine.tables]);
      whole = true;
    };
    try {
      const done = await transaction(async (tx) => {
        const query: Query = async (text, params, options) => {
          // a savepoint writes nothing itself: what is undone was marked when it was written
          if (
            !/^\s*(savepoint|release savepoint|rollback to savepoint)\s+\w+\s*$/i.test(
              text,
            )
          ) {
            const does = this.meaning(text);
            if ("writes" in does) this.sending(does.writes);
            const table = "writes" in does ? entries.tableOf(text) : null;
            // the tables it changes, with those a delete empties: all of them an entry's own
            const all =
              "writes" in does && Array.isArray(does.writes) ? does.writes : null;
            if (table && this.names && all?.every(ofEntries)) {
              if (!mine.tables.size) this.wrote.push(mine);
              for (const t of all) mine.tables.add(t);
              // refused, or its rows not all read: the table whole, as any write
              const got = await tx.query(text, params, options).catch((e: unknown) => {
                note(all);
                throw e;
              });
              if (!entries.take(table, text, got)) note(all);
              return got;
            }
            if ("writes" in does) note(does.writes);
          }
          return tx.query(text, params, options);
        };
        const exec = (...a: unknown[]) => {
          this.sending(this.writeOf(String(a[0])));
          note(this.writeOf(String(a[0])));
          return tx.exec(...a);
        };
        const ours: Record<PropertyKey, unknown> = { query, exec, sql: undefined };
        const got = await f(
          new Proxy(tx, {
            get: (t, k) => (k in ours ? ours[k] : (Reflect.get(t, k) as unknown)),
          }),
        );
        if (mine.tables.size && !(await entries.settle(tx.query.bind(tx)))) all();
        return got;
      });
      // committed: from here on only what these rows may change is asked again
      if (!whole) mine.rows = entries.rows;
      return done;
    } finally {
      this.writing -= 1;
      // undone, or not known row by row: the tables whole
      if (mine.rows === null) all();
      mine.rows ??= [];
      for (const what of wrote) this.mark(what);
      while (this.wrote.length > MOST_WRITES && this.wrote[0]!.rows) {
        this.wrote.shift();
        this.gone += 1;
      }
    }
  }
}
