#!/usr/bin/env node
// The front end's map (change 2026-12-26-front-map; W-207): every page, every act that writes and
// every touch of the app, read from the code, each with the pages that reach it; and the check that
// the map holds them all, so that a need found while building goes back to it.
// usage: node scripts/front-map.mjs [--check] | --sync (drops what is gone) | --raw <out.json>
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { parse, relTo, walk } from "./source.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const DIRS = {
  "@/": "shells/web/src",
  "@lifeos/core/": "packages/core/src",
  "@lifeos/app/": "packages/app/src",
  "@lifeos/kit/": "packages/kit/src",
};
const rel = relTo(ROOT);
const isCode = (f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$|\.d\.ts$|\/e2e\//.test(f);
const files = Object.values(DIRS)
  .flatMap((d) => walk(path.join(ROOT, d)))
  .filter(isCode)
  .sort();
const has = new Set(files);

const resolve = (from, spec) => {
  let base = null;
  if (spec === "@lifeos/kit") base = path.join(ROOT, DIRS["@lifeos/kit/"], "index");
  else if (spec.startsWith(".")) base = path.resolve(path.dirname(from), spec);
  else
    for (const [p, d] of Object.entries(DIRS))
      if (spec.startsWith(p)) base = path.join(ROOT, d, spec.slice(p.length));
  if (!base) return null;
  return (
    [base, base + ".ts", base + ".tsx", base + "/index.ts", base + "/index.tsx"].find(
      (c) => has.has(c),
    ) ?? null
  );
};

// ---- the units: every top-level name of a file, its lines, what it names, what a finger may touch
const TOUCH =
  /^(onClick|onPointerDown|onPointerUp|onTouchStart|onTouchEnd|onContextMenu|onDoubleClick|onChange|onInput|onSubmit|onKeyDown|onWheel|onScroll|href|action|formAction)$/;
const GIVEN = /^(on[A-Z]\w*|href|save|act|run|edit|does)$/;
const HOOK =
  /^(use(Hold|HoldAway|ValueEdit|DateSwipe|Swipe|Drag|SwipeRow|Slide)\w*|holdHandlers|followPress|holdAway)$/;
const mods = new Map(); // file -> { units, exports, imports, server }
for (const f of files) {
  const sf = parse(f);
  const m = {
    sf,
    units: new Map(),
    exports: new Map(),
    imports: new Map(),
    star: [],
    server: false,
  };
  const first = sf.statements[0];
  m.server =
    !!first &&
    ts.isExpressionStatement(first) &&
    ts.isStringLiteral(first.expression) &&
    first.expression.text === "use server";
  mods.set(f, m);
  const exported = (s) =>
    (ts.getCombinedModifierFlags(s) & ts.ModifierFlags.Export) !== 0 ||
    ts.getModifiers?.(s)?.some((x) => x.kind === ts.SyntaxKind.ExportKeyword);
  const isDef = (s) =>
    ts.canHaveModifiers(s) &&
    ts.getModifiers(s)?.some((x) => x.kind === ts.SyntaxKind.DefaultKeyword);
  const add = (name, node, out, def) => {
    m.units.set(name, node);
    if (out) m.exports.set(def ? "default" : name, { file: f, name });
  };
  for (const s of sf.statements) {
    if (ts.isImportDeclaration(s) && ts.isStringLiteral(s.moduleSpecifier)) {
      const to = resolve(f, s.moduleSpecifier.text);
      const c = s.importClause;
      if (!to || !c || c.isTypeOnly) continue;
      if (c.name) m.imports.set(c.name.text, { file: to, name: "default" });
      const b = c.namedBindings;
      if (b && ts.isNamespaceImport(b))
        m.imports.set(b.name.text, { file: to, name: "*" });
      if (b && ts.isNamedImports(b))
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
      add(s.name?.text ?? "default", s, exported(s), isDef(s));
    else if (ts.isVariableStatement(s)) {
      for (const d of s.declarationList.declarations) {
        if (ts.isIdentifier(d.name)) add(d.name.text, d, exported(s));
        else
          for (const e of d.name.elements)
            if (e.name && ts.isIdentifier(e.name)) add(e.name.text, d, exported(s));
      }
    } else if (ts.isExportAssignment(s)) add("default", s, true, true);
  }
}
/** The file and the name an export stands for, through any index. */
const origin = (file, name, seen = new Set()) => {
  const key = file + "#" + name;
  if (seen.has(key)) return null;
  seen.add(key);
  const m = mods.get(file);
  const e = m.exports.get(name);
  if (e && !e.via)
    return m.units.has(e.name)
      ? { file, name: e.name }
      : m.imports.has(e.name)
        ? origin(m.imports.get(e.name).file, m.imports.get(e.name).name, seen)
        : null;
  if (e) return origin(e.file, e.name, seen);
  for (const s of m.star) {
    const o = origin(s, name, seen);
    if (o) return o;
  }
  return null;
};

/** Read for one word of it, drawn by nobody there: `file -> name` (`old-forms.mjs` says the same). */
const READ_ONLY = new Set([
  "shells/web/src/app/(app)/oggi/elenco/library-data.ts NEW_FORMS",
]);
const units = new Map(); // id -> unit
const idOf = (o) => rel(o.file) + "#" + o.name;
for (const [f, m] of mods)
  for (const [name, node] of m.units) {
    const u = {
      id: idOf({ file: f, name }),
      file: rel(f),
      name,
      names: new Set(),
      touches: [],
      server: false,
    };
    const at = (n) => m.sf.getLineAndCharacterOfPosition(n.getStart(m.sf)).line + 1;
    u.line = at(node);
    u.lines = m.sf.getLineAndCharacterOfPosition(node.getEnd()).line + 1 - u.line + 1;
    u.server = m.server && [...m.exports.values()].some((e) => e.name === name);
    const visit = (n, tag) => {
      if (ts.isTypeNode(n)) return;
      if (
        ts.isPropertyAccessExpression(n) &&
        ts.isIdentifier(n.expression) &&
        m.imports.get(n.expression.text)?.name === "*"
      ) {
        const o = origin(m.imports.get(n.expression.text).file, n.name.text);
        if (o) u.names.add(idOf(o));
      }
      if (
        ts.isIdentifier(n) &&
        !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n) &&
        !(ts.isPropertyAssignment(n.parent) && n.parent.name === n) &&
        !(ts.isJsxAttribute(n.parent) && n.parent.name === n)
      ) {
        const i = m.imports.get(n.text);
        const o =
          i && i.name !== "*"
            ? origin(i.file, i.name)
            : m.units.has(n.text) && n.text !== name
              ? { file: f, name: n.text }
              : null;
        if (o && !READ_ONLY.has(`${u.file} ${o.name}`)) u.names.add(idOf(o));
      }
      // a touch handed as data: `{ label, onClick: … }`; the tag is the object's own word
      if (ts.isObjectLiteralExpression(n) && n.properties.length > 1) {
        const word = (p) =>
          p.name && !ts.isSpreadAssignment(p) ? p.name.getText(m.sf) : "";
        const got = n.properties.map(word).filter((w) => GIVEN.test(w));
        if (got.length) {
          const say = n.properties.find(
            (p) =>
              ["label", "key", "icon", "title"].includes(word(p)) &&
              ts.isPropertyAssignment(p),
          );
          u.touches.push({
            line: at(n),
            tag:
              "{" +
              (say
                ? say.initializer.getText(m.sf).replace(/\s+/g, " ").slice(0, 40)
                : got[0]) +
              "}",
            on: got,
            cls: "",
            plain: false,
          });
        }
      }
      // a piece loaded later: `import("./x")`, every name its file gives
      if (
        ts.isCallExpression(n) &&
        n.expression.kind === ts.SyntaxKind.ImportKeyword &&
        ts.isStringLiteral(n.arguments[0])
      ) {
        const to = resolve(f, n.arguments[0].text);
        if (to)
          for (const e of mods.get(to).exports.keys()) {
            const o = origin(to, e);
            if (o) u.names.add(idOf(o));
          }
      }
      if (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) {
        const t = n.tagName.getText(m.sf);
        const props = n.attributes.properties;
        const plain = /^[a-z]/.test(t);
        const got = props
          .filter(
            (p) =>
              ts.isJsxAttribute(p) &&
              (plain
                ? TOUCH.test(p.name.getText(m.sf))
                : /^(on[A-Z]|href$|does$|sends$|action$|save|edit)/.test(
                    p.name.getText(m.sf),
                  )),
          )
          .map((p) => p.name.getText(m.sf));
        const spread = props
          .filter((p) => ts.isJsxSpreadAttribute(p))
          .map((p) => "…" + p.expression.getText(m.sf).replace(/\s+/g, " ").slice(0, 40));
        const cls =
          props
            .find((p) => ts.isJsxAttribute(p) && p.name.getText(m.sf) === "className")
            ?.initializer?.getText(m.sf)
            .replace(/\s+/g, " ")
            .slice(0, 60) ?? "";
        const press =
          plain &&
          ["button", "a", "input", "select", "textarea", "summary", "form"].includes(t);
        if (
          got.length ||
          press ||
          (plain && spread.some((s) => /hold|press|swipe|drag|grab/i.test(s)))
        )
          u.touches.push({ line: at(n), tag: t, on: [...got, ...spread], cls, plain });
      }
      if (
        ts.isCallExpression(n) &&
        ts.isIdentifier(n.expression) &&
        HOOK.test(n.expression.text)
      )
        u.touches.push({
          line: at(n),
          tag: n.expression.text + "()",
          on: [],
          cls: "",
          plain: true,
        });
      ts.forEachChild(n, visit);
    };
    visit(node);
    // each touch by a name that a moved line does not change
    const nth = {};
    for (const t of u.touches)
      t.key = `${u.id}/${t.tag}${(nth[t.tag] = (nth[t.tag] ?? 0) + 1)}`;
    units.set(u.id, u);
  }

// ---- the pages, and what each reaches (a server action is a door: what it calls is not the page's)
const route = (f) =>
  "/" +
  f
    .replace("shells/web/src/app/", "")
    .split("/")
    .slice(0, -1)
    .filter((s) => !/^\(.*\)$/.test(s))
    .join("/");
const STOP = /^packages\/core\/src\/verbs\/(all|table)\.ts#/;
const reach = (start) => {
  const seen = new Set(start),
    todo = [...start];
  while (todo.length)
    for (const v of units.get(todo.pop())?.names ?? [])
      if (!seen.has(v) && !STOP.test(v)) {
        seen.add(v);
        if (!units.get(v)?.server) todo.push(v);
      }
  return seen;
};
const pages = [...units.values()]
  .filter(
    (u) =>
      /\/page\.tsx$/.test(u.file) &&
      [...mods.get(path.join(ROOT, u.file)).exports].some(
        ([k, e]) => k === "default" && e.name === u.name,
      ),
  )
  .map((u) => ({ route: route(u.file), file: u.file, reach: reach([u.id]) }));
// a page that only hands another's on
for (const f of files.filter((f) => f.endsWith("/page.tsx")))
  if (!pages.some((p) => p.file === rel(f))) {
    const o = origin(f, "default");
    pages.push({
      route: route(rel(f)),
      file: rel(f),
      reach: o ? reach([idOf(o)]) : new Set(),
    });
  }
const layouts = files
  .filter((f) => f.endsWith("/layout.tsx"))
  .map((f) => origin(f, "default"))
  .filter(Boolean)
  .map(idOf);
const shell = reach(layouts);

// ---- the map's own tables, and the check: nothing in the code that the map does not hold (W-207)
const HOME = path.join(ROOT, "docs/spec/changes/2026-12-26-front-map");
const table = (name) => {
  const [head, ...rows] = fs
    .readFileSync(path.join(HOME, name), "utf8")
    .trimEnd()
    .split("\n")
    .map((l) => l.split("\t"));
  return {
    name,
    head,
    rows: rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""]))),
  };
};
/** What the code holds now, by the table that names it. Samples, tests and `core` are no screen. */
const now = () => ({
  "screens.tsv": new Set(pages.map((p) => p.route)),
  "acts.tsv": new Set(
    [...units.values()]
      .filter((u) => u.server)
      .map((u) => u.id.replace("shells/web/src/", "")),
  ),
  "pieces.tsv": new Set(
    [...units.values()]
      .map((u) => u.file)
      .filter(
        (f) =>
          f.endsWith(".tsx") && !/^packages\/core|\/\(app\)\/kit\/|\/gallery\//.test(f),
      ),
  ),
});
/** Each fault of the map, in words. `rounds`: the text of rounds.md, a heading «## Round n» each. */
export const faults = (code, tables, state, rounds) => {
  const out = [];
  for (const [name, has] of Object.entries(code)) {
    const { head, rows } = tables[name];
    const known = new Set(rows.map((r) => r[head[0]]));
    for (const k of has)
      if (!known.has(k))
        out.push(`${k} is not in ${name}: a new need goes back to the map (rounds.md)`);
    for (const k of known)
      if (!has.has(k))
        out.push(`${k} is in ${name} and no longer in the code: --sync takes it off`);
    for (const r of rows) {
      if (r.kind !== undefined && !state.kinds.includes(r.kind))
        out.push(
          `${r[head[0]]}: «${r.kind}» is none of the kinds (${state.kinds.join(", ")})`,
        );
      const n = Number(r.round);
      const said = rounds.split(/^## /m).find((p) => p.startsWith(`Round ${n}`)) ?? "";
      if (!said) out.push(`${r[head[0]]}: round ${r.round} is not in rounds.md`);
      else if (
        n > 1 &&
        ["Need", "Kinds", "Touches", "Calendar", "Order"].some(
          (w) => !said.includes(`**${w}:**`),
        )
      )
        out.push(
          `Round ${n} of rounds.md does not say Need, Kinds, Touches, Calendar and Order, each`,
        );
      else if (n > 1 && !said.includes(r[head[0]]))
        out.push(`${r[head[0]]}: Round ${n} of rounds.md does not name it`);
    }
  }
  return [...new Set(out)];
};
const state = () => JSON.parse(fs.readFileSync(path.join(HOME, "state.json"), "utf8"));
const main = () => {
  const [, , how, to] = process.argv;
  if (how === "--raw") {
    fs.writeFileSync(
      to,
      JSON.stringify({
        pages: pages.map((p) => ({ ...p, reach: [...p.reach] })),
        units: [...units.values()].map((u) => ({ ...u, names: [...u.names] })),
        shell: [...shell],
      }),
    );
    return 0;
  }
  const code = now();
  const tables = Object.fromEntries(Object.keys(code).map((n) => [n, table(n)]));
  if (how === "--sync") {
    for (const [name, t] of Object.entries(tables)) {
      const keep = t.rows.filter((r) => code[name].has(r[t.head[0]]));
      fs.writeFileSync(
        path.join(HOME, name),
        [t.head, ...keep.map((r) => t.head.map((h) => r[h]))]
          .map((r) => r.join("\t"))
          .join("\n") + "\n",
      );
    }
    return 0;
  }
  const s = state();
  const found = faults(
    code,
    tables,
    s,
    fs.readFileSync(path.join(HOME, "rounds.md"), "utf8"),
  );
  const count = Object.entries(code).map(
    ([n, c]) =>
      `${n.replace(".tsv", "")} ${[...c].filter((k) => tables[n].rows.some((r) => r[tables[n].head[0]] === k)).length} of ${c.size}`,
  );
  console.log(
    `front-map: ${count.join(" · ")}; ${found.length} faults${s.approved ? "" : " (a warning only, until the user's yes: state.json)"}`,
  );
  for (const f of s.approved ? found : found.slice(0, 5)) console.log("  " + f);
  return found.length > 0 && s.approved ? 1 : 0;
};
if (process.argv[1] === import.meta.filename) process.exit(main());
