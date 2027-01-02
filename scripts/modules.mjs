// The app's modules (front-map, signs): each file's top-level names, what it imports and exports, and the
// unit a name stands for through any index. What each script measures on them stays its own. Written once.
import path from "node:path";
import ts from "typescript";
import { parse, relTo, resolver, walk } from "./source.mjs";

const ROOTS = [
  "shells/web/src",
  "packages/core/src",
  "packages/kit/src",
  "packages/app/src",
];
const isCode = (f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$|\.d\.ts$|\/e2e\//.test(f);

/** Read for one word of it, drawn by nobody there: `file name`. */
export const READ_ONLY = new Set([
  "shells/web/src/app/(app)/oggi/elenco/library-data.ts NEW_FORMS",
]);

/** `mods`: file → its units and names; `origin`; `resolve`: an import's file, when it is a module. */
export function modules(root) {
  const files = ROOTS.flatMap((d) => walk(path.join(root, d))).filter(isCode);
  const rel = relTo(root);
  const fileOf = resolver(root);
  const has = new Set(files);
  const resolve = (from, spec) => {
    const to = fileOf(from, spec);
    return has.has(to) ? to : null;
  };
  const mods = new Map();
  for (const f of files) {
    const sf = parse(f);
    const first = sf.statements[0];
    const m = {
      file: f,
      rel: rel(f),
      sf,
      units: new Map(),
      exports: new Map(),
      imports: new Map(),
      star: [],
      reads: new Set(), // the files taken whole: imported with no name between braces
      server:
        !!first &&
        ts.isExpressionStatement(first) &&
        ts.isStringLiteral(first.expression) &&
        first.expression.text === "use server",
    };
    mods.set(f, m);
    const marked = (s, kind) =>
      ts.canHaveModifiers(s) && ts.getModifiers(s)?.some((x) => x.kind === kind);
    const add = (name, node, s) => {
      m.units.set(name, node);
      if (ts.isExportAssignment(s) || marked(s, ts.SyntaxKind.DefaultKeyword))
        m.exports.set("default", { file: f, name });
      else if (marked(s, ts.SyntaxKind.ExportKeyword))
        m.exports.set(name, { file: f, name });
    };
    for (const s of sf.statements) {
      if (ts.isImportDeclaration(s)) {
        const to = resolve(f, s.moduleSpecifier.text);
        const c = s.importClause;
        if (!to || c?.isTypeOnly) continue;
        if (c?.name) m.imports.set(c.name.text, { file: to, name: "default" });
        const b = c?.namedBindings;
        if (!b) m.reads.add(to);
        else if (ts.isNamespaceImport(b))
          m.imports.set(b.name.text, { file: to, name: "*" });
        else
          for (const e of b.elements)
            if (!e.isTypeOnly)
              m.imports.set(e.name.text, {
                file: to,
                name: (e.propertyName ?? e.name).text,
              });
      } else if (ts.isExportDeclaration(s) && !s.isTypeOnly) {
        const to = s.moduleSpecifier ? resolve(f, s.moduleSpecifier.text) : f;
        if (!to) continue;
        if (!s.exportClause) m.star.push(to);
        else if (ts.isNamedExports(s.exportClause))
          for (const e of s.exportClause.elements)
            m.exports.set(e.name.text, {
              file: to,
              name: (e.propertyName ?? e.name).text,
              via: to !== f,
            });
      } else if (ts.isFunctionDeclaration(s) || ts.isClassDeclaration(s))
        add(s.name?.text ?? "default", s, s);
      else if (ts.isVariableStatement(s)) {
        for (const d of s.declarationList.declarations)
          for (const n of ts.isIdentifier(d.name)
            ? [d.name]
            : d.name.elements.map((e) => e.name))
            if (n && ts.isIdentifier(n)) add(n.text, d, s);
      } else if (ts.isExportAssignment(s)) add("default", s, s);
    }
  }
  /** The file and the unit a name of a file's stands for, through any index. */
  const origin = (file, name, seen = new Set()) => {
    const key = file + "#" + name;
    if (seen.has(key)) return null;
    seen.add(key);
    const m = mods.get(file);
    const e = m.exports.get(name);
    if (e?.via) return origin(e.file, e.name, seen);
    if (e && m.units.has(e.name)) return { file, name: e.name };
    if (e) {
      const i = m.imports.get(e.name);
      return i ? origin(i.file, i.name, seen) : null;
    }
    for (const s of m.star) {
      const o = origin(s, name, seen);
      if (o) return o;
    }
    return null;
  };
  return { mods, origin, resolve };
}
