/**
 * Whether a write of some entries can change a select's answer (W-237 A1), told from the select's
 * own text: a glass of water writes one entry of kind «water», and a select that keeps only
 * sessions, or only days before, answers as it did. `memory.ts` asks it; never sure means «yes».
 *
 * The entries written, T, are given as they were and as they are, with every entry under them
 * (their children, and theirs). Why a «no» holds — argued from: (P1) a select's answer is made of
 * the rows each table it names gives it; those not written give the same. (P2) A row of `entries`
 * for which the conditions its SELECT must meet are false, whatever the other rows say, gives
 * nothing: they are read in three values (true, false, not known), so one «not known» is never
 * taken for false. The conditions a row must meet: its WHERE and its inner joins' ON; for a
 * table joined on the left, its own ON alone. (P3) A row of a table that hangs from an entry
 * (its values, lines, sets) is met only beside that entry when the conditions say so
 * (`entry_id = entries.id`): if the entry gives nothing, neither does it. (P4) A parent looked up
 * by `p.id = x.parent_id` is one of T only for an x under it, which is of T too: if x gives
 * nothing, neither does it. So, with every such row giving nothing before and after, the answer
 * is the same. Any word, join or shape not read here answers «yes».
 */

/** The tables whose rows belong to an entry, with the column that says whose. */
export const HANGS: Record<string, { by: string; on: string }> = {
  entry_values: { by: "entry_id", on: "entries" },
  entry_lines: { by: "entry_id", on: "entries" },
  training_sets: { by: "entry_id", on: "entries" },
  entry_line_values: { by: "line_id", on: "entry_lines" },
};
/** An entry's columns a condition is read on. */
export const COLUMNS = [
  "id",
  "kind",
  "day",
  "status",
  "parent_id",
  "item_id",
  "block_id",
  "deleted_at",
] as const;
export type EntryRow = Record<(typeof COLUMNS)[number], string | null>;

/** `entries`, or a table that hangs from it. */
export const ofEntries = (t: string) => t === "entries" || t in HANGS;

type Token = { is: "name" | "word" | "param" | "text" | "sign"; v: string };
type Group = { group: Node[] };
type Node = Token | Group;
type Ref = {
  table: string;
  scope: Scope;
  /** Joined on the left: only its own ON must hold for a row of it to be met. */
  left: boolean;
  on: Node[] | null;
};
type Scope = { outer: Scope | null; refs: Map<string, Ref>; must: Node[][] };
/** A select read: the family's tables it names, each with its conditions. */
export type Shape = Ref[];

const TOKEN =
  /\s+|"([^"]+)"|\$(\d+)|'((?:[^']|'')*)'|([A-Za-z_]\w*)|(\d+(?:\.\d+)?|::|<=|>=|<>|!=|->>?|\|\||[-+*/%=<>.,()[\]:])/y;

function tokens(text: string): Token[] | null {
  const out: Token[] = [];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < text.length) {
    const m = TOKEN.exec(text);
    if (!m) return null;
    if (m[1] !== undefined) out.push({ is: "name", v: m[1] });
    else if (m[2] !== undefined) out.push({ is: "param", v: m[2] });
    else if (m[3] !== undefined) out.push({ is: "text", v: m[3] });
    else if (m[4] !== undefined) out.push({ is: "word", v: m[4].toLowerCase() });
    else if (m[5] !== undefined) out.push({ is: "sign", v: m[5] });
  }
  return out;
}

function nest(list: Token[]): Node[] | null {
  const top: Node[] = [];
  const stack = [top];
  for (const t of list) {
    if (t.is === "sign" && t.v === "(") {
      const group: Node[] = [];
      stack.at(-1)!.push({ group });
      stack.push(group);
    } else if (t.is === "sign" && t.v === ")") {
      if (stack.length === 1) return null;
      stack.pop();
    } else stack.at(-1)!.push(t);
  }
  return stack.length === 1 ? top : null;
}

const word = (n: Node | undefined, ...v: string[]) =>
  !!n && "is" in n && n.is === "word" && v.includes(n.v);
const sign = (n: Node | undefined, v: string) =>
  !!n && "is" in n && n.is === "sign" && n.v === v;
const nameOf = (n: Node | undefined) =>
  n && "is" in n && (n.is === "name" || n.is === "word") ? n.v : null;

/** The words that end a FROM or a WHERE. */
const ENDS = ["group", "having", "order", "limit", "offset", "window", "for", "fetch"];
const REFUSED = ["union", "intersect", "except", "with", "lateral", "right", "full"];
REFUSED.push("cross", "natural", "using", "tablesample", "only", "values", "table");

class Unread extends Error {}

/** A select's own conditions, and those of every select inside it. */
function readScope(nodes: Node[], outer: Scope | null, found: Ref[]): void {
  const scope: Scope = { outer, refs: new Map(), must: [] };
  const starts = word(nodes[0], "select");
  if (starts) {
    if (nodes.some((n) => word(n, ...REFUSED))) throw new Unread();
    // `is distinct from`, `extract(… from …)`: a FROM not of the select (the second is in a group)
    const from = nodes.findIndex((n, i) => word(n, "from") && !isDistinct(nodes, i));
    if (from >= 0) {
      const end = (at: number, ...more: string[]) => {
        const i = nodes.findIndex((n, k) => k >= at && word(n, ...ENDS, ...more));
        return i < 0 ? nodes.length : i;
      };
      const where = end(from + 1, "where");
      readFrom(nodes.slice(from + 1, where), scope, found);
      if (word(nodes[where], "where"))
        scope.must.push(nodes.slice(where + 1, end(where + 1)));
    }
  }
  // a group that is no select stands in the select around it
  for (const n of nodes)
    if ("group" in n) readScope(n.group, starts ? scope : outer, found);
}
const isDistinct = (nodes: Node[], i: number) => word(nodes[i - 1], "distinct");

function readFrom(nodes: Node[], scope: Scope, found: Ref[]): void {
  let i = 0;
  const one = (left: boolean | null) => {
    const n = nodes[i];
    const table = n && "group" in n ? "" : nameOf(n);
    if (table === null) throw new Unread();
    i += 1;
    if (sign(nodes[i], ".") || (nodes[i] && "group" in nodes[i]!)) throw new Unread();
    if (word(nodes[i], "as")) i += 1;
    let alias = table;
    if (nodes[i] && !word(nodes[i], "on", "inner", "left", "join")) {
      const given = nameOf(nodes[i]);
      if (given === null) throw new Unread();
      alias = given;
      i += 1;
    }
    const ref: Ref = { table, scope, left: left === true, on: null };
    if (left !== null) {
      if (!word(nodes[i], "on")) throw new Unread();
      const at = (i += 1);
      while (i < nodes.length && !word(nodes[i], "inner", "left", "join")) i += 1;
      const on = nodes.slice(at, i);
      if (left) ref.on = on;
      else scope.must.push(on);
    }
    if (scope.refs.has(alias)) throw new Unread();
    scope.refs.set(alias, ref);
    if (ofEntries(table)) found.push(ref);
  };
  one(null);
  while (i < nodes.length) {
    const left = word(nodes[i], "left");
    if (left || word(nodes[i], "inner")) i += 1;
    if (left && word(nodes[i], "outer")) i += 1;
    if (!word(nodes[i], "join")) throw new Unread();
    i += 1;
    one(left);
  }
}

/** The select read, or null: not read here, so any write may change it. */
export function shapeOf(text: string): Shape | null {
  const list = tokens(text);
  const nodes = list && nest(list);
  if (!nodes || !word(nodes[0], "select")) return null;
  const found: Ref[] = [];
  try {
    readScope(nodes, null, found);
  } catch (e) {
    if (e instanceof Unread) return null;
    throw e;
  }
  // each time a table of the family is named it is one read above, or a column's own table
  const named = list.filter(
    (t, i) =>
      (t.is === "name" || t.is === "word") && ofEntries(t.v) && !sign(list[i + 1], "."),
  );
  return named.length === found.length ? found : null;
}

type Side = { ref: Ref; column: string };
/** The column a run of nodes begins with, whose table it is, and how many nodes it takes. */
function columnAt(
  nodes: Node[],
  i: number,
  scope: Scope,
): (Side & { next: number }) | null {
  const first = nameOf(nodes[i]);
  if (first === null) return null;
  if (sign(nodes[i + 1], ".")) {
    const column = nameOf(nodes[i + 2]);
    let at: Scope | null = scope;
    while (at && !at.refs.has(first)) at = at.outer;
    return column && at ? { ref: at.refs.get(first)!, column, next: i + 3 } : null;
  }
  // a bare column is its select's only table's, when that table has it
  if (scope.refs.size !== 1) return null;
  const [ref] = scope.refs.values();
  const has =
    ref!.table === "entries"
      ? (COLUMNS as readonly string[]).includes(first)
      : HANGS[ref!.table]?.by === first ||
        (ref!.table === "entry_lines" && first === "id");
  return has ? { ref: ref!, column: first, next: i + 1 } : null;
}

/** Runs of nodes parted by a word at this level (`between … and …` and `case … end` whole). */
function parted(nodes: Node[], by: "and" | "or"): Node[][] {
  const out: Node[][] = [[]];
  let [between, cases] = [0, 0];
  for (const n of nodes) {
    if (word(n, "case")) cases += 1;
    if (word(n, "end")) cases -= 1;
    if (cases === 0 && word(n, "between")) between += 1;
    if (cases === 0 && word(n, by)) {
      if (by === "and" && between > 0) between -= 1;
      else {
        out.push([]);
        continue;
      }
    }
    out.at(-1)!.push(n);
  }
  return out;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
/** Two values Postgres would compare as these texts do: a day, an id, a word of ours. */
const alike = (column: string, v: unknown): v is string =>
  typeof v === "string" &&
  (column === "day"
    ? DAY.test(v)
    : column === "kind" || column === "status"
      ? /^\w+$/.test(v)
      : column !== "deleted_at" && ID.test(v));

/** A condition for one row of `ref`: true, false, or null when this row alone does not say. */
function holds(
  nodes: Node[],
  scope: Scope,
  ref: Ref,
  row: EntryRow,
  params: readonly unknown[],
): boolean | null {
  const ors = parted(nodes, "or");
  if (ors.length > 1) {
    const each = ors.map((x) => holds(x, scope, ref, row, params));
    return each.includes(true) ? true : each.includes(null) ? null : false;
  }
  const ands = parted(nodes, "and");
  if (ands.length > 1) {
    const each = ands.map((x) => holds(x, scope, ref, row, params));
    return each.includes(false) ? false : each.includes(null) ? null : true;
  }
  if (word(nodes[0], "not")) {
    const not = holds(nodes.slice(1), scope, ref, row, params);
    return not === null ? null : !not;
  }
  const only = nodes[0];
  if (nodes.length === 1 && only && "group" in only)
    return word(only.group[0], "select")
      ? null
      : holds(only.group, scope, ref, row, params);
  const c = columnAt(nodes, 0, scope);
  if (!c || c.ref !== ref || !(COLUMNS as readonly string[]).includes(c.column))
    return null;
  const is = row[c.column as keyof EntryRow];
  const rest = nodes.slice(c.next);
  if (word(rest[0], "is")) {
    if (rest.length === 2 && word(rest[1], "null")) return is === null;
    if (rest.length === 3 && word(rest[1], "not") && word(rest[2], "null"))
      return is !== null;
    return null;
  }
  if (!alike(c.column, is)) return null;
  const given = (n: Node | undefined) => {
    const v = n && "is" in n && n.is === "param" ? params[Number(n.v) - 1] : undefined;
    return alike(c.column, v) ? v : null;
  };
  const list = rest[1];
  if (rest.length === 2 && word(rest[0], "in") && list && "group" in list) {
    const values = list.group.filter((n) => !sign(n, ",")).map(given);
    return values.includes(null) ? null : values.includes(is);
  }
  const v = given(rest[1]);
  const op = rest[0];
  if (rest.length !== 2 || v === null || !op || !("is" in op) || op.is !== "sign")
    return null;
  if (op.v === "=") return is === v;
  if (c.column !== "day") return null;
  if (op.v === ">=") return is >= v;
  if (op.v === "<=") return is <= v;
  if (op.v === ">") return is > v;
  return op.v === "<" ? is < v : null;
}

/** The conditions a row of `ref` must meet to give anything. */
const musts = (ref: Ref) => (ref.left ? [ref.on!] : ref.scope.must);

/** `ref.column = other.column` among those conditions: the others it is tied to. */
function tied(ref: Ref, column: string): Side[] {
  const flat = (nodes: Node[]): Node[][] =>
    parted(nodes, "or").length > 1
      ? []
      : parted(nodes, "and").flatMap((n) => {
          const only = n[0];
          if (n.length !== 1 || !only || !("group" in only)) return [n];
          return word(only.group[0], "select") ? [] : flat(only.group);
        });
  return musts(ref)
    .flatMap(flat)
    .flatMap((n) => {
      const a = columnAt(n, 0, ref.scope);
      if (!a || !sign(n[a.next], "=")) return [];
      const b = columnAt(n, a.next + 1, ref.scope);
      if (!b || b.next !== n.length) return [];
      if (a.ref === ref && a.column === column) return [b];
      return b.ref === ref && b.column === column ? [a] : [];
    });
}

/**
 * Whether a write of `rows` (T above) to `tables` may change what the select answers with these
 * values. `rows` empty: nothing was written.
 */
export function reaches(
  shape: Shape,
  params: readonly unknown[],
  tables: ReadonlySet<string>,
  rows: readonly EntryRow[],
): boolean {
  const said = new Map<Ref, boolean>();
  /** No row of T (or hanging from one) met here gives anything. */
  const silent = (ref: Ref): boolean => {
    const had = said.get(ref);
    if (had !== undefined) return had;
    // while it is asked: no, so two tied to each other prove nothing
    said.set(ref, false);
    const hang = HANGS[ref.table];
    const ok = hang
      ? tied(ref, hang.by).some(
          (x) => x.ref.table === hang.on && x.column === "id" && silent(x.ref),
        )
      : rows.every((row) =>
          musts(ref).some((m) => holds(m, ref.scope, ref, row, params) === false),
        ) ||
        tied(ref, "id").some(
          (x) => x.ref.table === "entries" && x.column === "parent_id" && silent(x.ref),
        );
    said.set(ref, ok);
    return ok;
  };
  return shape.some((ref) => tables.has(ref.table) && !silent(ref));
}
