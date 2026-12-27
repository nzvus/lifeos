import { existsSync, readFileSync } from "node:fs";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/** What React gives to the browser alone: a server's module that names one breaks every page. */
const BROWSER =
  /^(useState|useReducer|useRef|useImperativeHandle|use(Layout|Insertion)?Effect|useEffectEvent|useSyncExternalStore|useTransition|useDeferredValue|useOptimistic|useActionState|createContext|Component|PureComponent)$/;
const HERE = new URL("./", import.meta.url);

/** The names a file takes from each module when it runs: its types aside. */
function taken(source: ts.SourceFile): [from: string, names: string[]][] {
  return source.statements.flatMap((s): [string, string[]][] => {
    if (!ts.isImportDeclaration(s) && !ts.isExportDeclaration(s)) return [];
    if (!s.moduleSpecifier || !ts.isStringLiteral(s.moduleSpecifier)) return [];
    const clause = ts.isImportDeclaration(s) ? s.importClause : s;
    if (clause && "isTypeOnly" in clause && clause.isTypeOnly) return [];
    const list = ts.isImportDeclaration(s)
      ? s.importClause?.namedBindings
      : s.exportClause;
    const each =
      list && (ts.isNamedImports(list) || ts.isNamedExports(list)) ? list.elements : null;
    const names = (each ?? [])
      .filter((e) => !e.isTypeOnly)
      .map((e) => (e.propertyName ?? e.name).text);
    // only types in its braces: nothing is left of it
    const only = ts.isImportDeclaration(s) ? !s.importClause?.name : true;
    return each?.length && !names.length && only ? [] : [[s.moduleSpecifier.text, names]];
  });
}

/** From the kit's index, every module the server runs, up to a «use client»; and what is wrong. */
function served() {
  const seen = new Set<string>();
  const wrong: string[] = [];
  const visit = (file: string, by: string[]) => {
    if (seen.has(file)) return;
    seen.add(file);
    const text = readFileSync(new URL(file, HERE), "utf8");
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest);
    const first = source.statements[0];
    if (
      first &&
      ts.isExpressionStatement(first) &&
      ts.isStringLiteral(first.expression) &&
      first.expression.text === "use client"
    )
      return;
    const way = [...by, file];
    for (const [from, names] of taken(source)) {
      const bad = names.filter((n) => BROWSER.test(n));
      if (/^react(-dom)?$/.test(from) && bad.length)
        wrong.push(`${way.join(" > ")}: ${bad.join(", ")}`);
      if (!from.startsWith("./")) continue;
      const to = [from + ".ts", from + ".tsx"].find((f) => existsSync(new URL(f, HERE)));
      if (!to) throw new Error(`${file}: ${from} not found`);
      visit(to, way);
    }
  };
  visit("./index.ts", []);
  return { seen, wrong };
}

describe("the kit on the server", () => {
  // 24 Dec: swipe-axis.ts took a constant of hold.ts, tsc and the tests stayed green, and every
  // page answered 500; only a build said so (W-216)
  it("no module its index reaches takes a hook of the browser without «use client»", () => {
    const { seen, wrong } = served();
    expect(seen.size).toBeGreaterThan(50);
    expect(wrong).toEqual([]);
  });
});
