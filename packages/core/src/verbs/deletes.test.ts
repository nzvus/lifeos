/**
 * Every verb whose code reaches a delete says so in `DELETES` (W-235, PAT-21), table by table: its
 * undo test then fails until a run makes that loss. Read from the source, no database: each verb of
 * `all.ts` followed through the functions of `core` its body names, to every `.drop(…)` of the
 * Writer and every raw `.delete(table)`. A value cleared by a `change` is not seen here.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { getTableName, is, Table } from "drizzle-orm";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import * as schema from "../db/schema";
import { VERBS } from "./all";
import { DELETES } from "./test-deletes";

const SRC = join(import.meta.dirname, "..");
/** The schema's tables by the name the code calls them. */
const TABLE_OF = new Map(
  Object.entries(schema).flatMap(([k, t]) =>
    is(t, Table) ? [[k, getTableName(t)] as const] : [],
  ),
);

/** A file's top-level functions and values, and where each name it imports comes from. */
type Module = {
  own: Map<string, ts.Node>;
  from: Map<string, { file: string; name: string }>;
};

function resolve(from: string, spec: string): string | null {
  const base = join(dirname(from), spec);
  return (
    [base + ".ts", base + ".tsx", join(base, "index.ts")].find((f) => existsSync(f)) ??
    null
  );
}

function parse(file: string, text: string): Module {
  const m: Module = { own: new Map(), from: new Map() };
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const names = (spec: ts.Expression, of: readonly ts.ImportOrExportSpecifier[]) => {
    const at = (spec as ts.StringLiteral).text;
    const target = at.startsWith(".") ? resolve(file, at) : null;
    for (const e of target ? of : [])
      m.from.set(e.name.text, { file: target!, name: (e.propertyName ?? e.name).text });
  };
  for (const s of source.statements) {
    if (ts.isImportDeclaration(s)) {
      const named = s.importClause?.namedBindings;
      if (named && ts.isNamedImports(named)) names(s.moduleSpecifier, named.elements);
    } else if (ts.isExportDeclaration(s)) {
      if (s.moduleSpecifier && s.exportClause && ts.isNamedExports(s.exportClause))
        names(s.moduleSpecifier, s.exportClause.elements);
    } else if (ts.isFunctionDeclaration(s) && s.name) m.own.set(s.name.text, s);
    else if (ts.isVariableStatement(s))
      for (const d of s.declarationList.declarations)
        if (ts.isIdentifier(d.name)) m.own.set(d.name.text, d);
  }
  return m;
}

const modules = new Map<string, Module>();
const moduleOf = (file: string) => {
  if (!modules.has(file)) modules.set(file, parse(file, readFileSync(file, "utf8")));
  return modules.get(file)!;
};

/** The table a delete is on: `w.drop(table, …)`, `w.dropLater`, `db.delete(table)`; null for any other call. */
function tableDeleted(n: ts.Node): string | null {
  if (!ts.isCallExpression(n) || !ts.isPropertyAccessExpression(n.expression))
    return null;
  const arg = n.arguments[0]?.getText() ?? "";
  const does = n.expression.name.text;
  if (does === "drop" || does === "dropLater") return TABLE_OF.get(arg) ?? `? ${arg}`;
  // a Map's own `delete` names no table
  return does === "delete" ? (TABLE_OF.get(arg) ?? null) : null;
}

/** The tables `name` of `file` can delete from, each with the function that does. */
function deletes(file: string, name: string, seen = new Set<string>()): string[] {
  const from = moduleOf(file).from.get(name);
  if (from) return deletes(from.file, from.name, seen);
  const start = moduleOf(file).own.get(name);
  const id = `${relative(SRC, file)} ${name}`;
  if (!start || seen.has(id)) return [];
  seen.add(id);
  const out: string[] = [];
  const walk = (n: ts.Node) => {
    if (ts.isTypeNode(n)) return;
    const table = tableDeleted(n);
    if (table) out.push(`${table} ← ${id}`);
    const key =
      (ts.isPropertyAccessExpression(n.parent) || ts.isPropertyAssignment(n.parent)) &&
      n.parent.name === n;
    if (ts.isIdentifier(n) && !key) out.push(...deletes(file, n.text, seen));
    ts.forEachChild(n, walk);
  };
  walk(start);
  return out;
}

/** What `verb` says it takes away: its own line, or its actions' (`act edit`, `toLibrary kin`). */
const said = (verb: string) =>
  Object.entries(DELETES).flatMap(([k, losses]) =>
    k === verb || k.startsWith(verb + " ") ? losses : [],
  );
/**
 * The deletes only a tick taken off makes (W-283, W-286): the walk reads names, not values, so a verb
 * that ticks «done» inside itself seems to reach them. Held by «a tick inside another verb», below.
 */
const UNTICK = [
  "training_sets ← training/run.ts runMoved",
  "entry_line_values ← catalog/keep-past.ts keepStatus",
];
/** The verbs that can take a tick off. */
const UNTICKS = ["setEntryStatus", "setEntryTime", "updateEntry"];
const unsaid = (verb: string, found: string[]) =>
  found
    .filter((f) => {
      if (UNTICK.includes(f) && !UNTICKS.includes(verb)) return false;
      const table = f.split(" ← ")[0]!;
      // `[]`: it says it takes only rows it made, and its loop holds it to that
      if (DELETES[verb]?.length === 0) return false;
      return !said(verb).some((l) => l.split(/[:. ]/)[0] === table);
    })
    .map((f) => `${verb}: ${f}`);

describe("each delete a verb's code reaches is in DELETES (W-235, PAT-21)", () => {
  const all = join(SRC, "verbs/all.ts");
  const found = new Map(
    [...VERBS.keys()].map((v) => [v, deletes(all, `${v}Verb`)] as const),
  );

  it("every verb of the door is followed, and none deletes in silence", () => {
    for (const v of VERBS.keys())
      expect(moduleOf(all).from.has(`${v}Verb`), `${v}Verb in all.ts`).toBe(true);
    expect([...found].flatMap(([v, f]) => unsaid(v, f))).toEqual([]);
    // the walk really reaches them, through a file or more
    expect([...found].filter(([, f]) => f.length).length).toBeGreaterThan(20);
  });

  it("a tick inside another verb only says «done», so it takes no run's set away", () => {
    const states: string[] = [];
    const visit = (n: ts.Node) => {
      if (ts.isCallExpression(n) && n.arguments[1]?.getText() === "setEntryStatusVerb") {
        const input = n.arguments[2];
        const its =
          input && ts.isObjectLiteralExpression(input)
            ? input.properties.find((x) => x.name?.getText() === "status")
            : undefined;
        states.push(its?.getText() ?? "not said");
      }
      ts.forEachChild(n, visit);
    };
    for (const name of readdirSync(SRC, { recursive: true, encoding: "utf8" })) {
      if (!/\.tsx?$/.test(name) || /\.test\.ts/.test(name)) continue;
      const text = readFileSync(join(SRC, name), "utf8");
      if (text.includes("within(w, setEntryStatusVerb"))
        visit(ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true));
    }
    expect(states).toEqual(['status: "done"', 'status: "done"']);
    // and the verb that can take it off says so
    expect(found.get("setEntryStatus")).toEqual(expect.arrayContaining(UNTICK));
  });

  it("every line of DELETES is a verb's", () => {
    expect(Object.keys(DELETES).filter((k) => !VERBS.has(k.split(" ")[0]!))).toEqual([]);
  });

  it("a verb not listed is found: a made-up one", () => {
    const file = join(SRC, "verbs/made-up.ts");
    modules.set(
      file,
      parse(
        file,
        `import { entryValues } from "../db/schema";
         const clear = (w) => w.drop(entryValues, at);
         export const madeUpVerb = defineVerb({ write: async (w) => { await clear(w); } });`,
      ),
    );
    expect(unsaid("madeUp", deletes(file, "madeUpVerb"))).toEqual([
      "madeUp: entry_values ← verbs/made-up.ts clear",
    ]);
  });
});
