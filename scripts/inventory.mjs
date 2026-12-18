#!/usr/bin/env node
// The cleanup's table per piece (W-122, Q-386 (a)): every code file of the app and the kit, one
// row, marked by five techniques, so «half the code, same behaviour» is measured at each slice:
//  (a) the import graph — who imports it (kit names resolved through the kit's index);
//  (c) the allowlist — only Today, Come judge, the Library and the gym session are current (rule 12): what
//      their pages reach is «current»; a page a chain of links from them opens is a «door»
//      (with its fewest taps); a page no chain reaches is «old»;
//  (d) dead and twin code — no importer, only tests or scripts import it, jscpd's copies;
//  (e) the old looks — classes a newer one replaced (`k-btn`), counted per file;
//  plus `scripts/replaced.json`'s pieces. (b), the DOM crawl, is `inventory-crawl.mjs` in the
//  round's folder: it needs the dev server.
// usage: node scripts/inventory.mjs [out.json]   (prints the totals; writes every row to out.json)
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import ts from "typescript";

const ROOT = path.resolve(import.meta.dirname, "..");
const SRC = path.join(ROOT, "shells/web/src");
const CORE = path.join(ROOT, "packages/core/src");
const KIT = path.join(ROOT, "packages/kit/src");
const rel = (f) => path.relative(ROOT, f).replaceAll(path.sep, "/");
const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const f = path.join(dir, e.name);
    return e.isDirectory() ? (e.name === "node_modules" ? [] : walk(f)) : [f];
  });
const isTs = (f) => /\.(ts|tsx|mts)$/.test(f) && !f.endsWith(".d.ts");
const isTest = (f) => /\.test\.(ts|tsx)$|\/e2e\//.test(f);
const all = [...walk(SRC), ...walk(CORE), ...walk(KIT)].filter(isTs);
const code = all.filter((f) => !isTest(f) && !f.endsWith(".generated.ts"));
const tests = [...all.filter(isTest), ...walk(path.join(ROOT, "e2e")).filter(isTs)];
const scripts = walk(path.join(ROOT, "scripts")).filter(isTs);

const resolve = (from, spec) => {
  let base = null;
  if (spec.startsWith("@/")) base = path.join(SRC, spec.slice(2));
  else if (spec.startsWith("@lifeos/core/"))
    base = path.join(CORE, spec.slice("@lifeos/core/".length));
  else if (spec.startsWith(".")) base = path.resolve(path.dirname(from), spec);
  if (!base) return null;
  for (const c of [
    base,
    base + ".ts",
    base + ".tsx",
    base + "/index.ts",
    base + "/index.tsx",
  ])
    if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
  return null;
};
const parse = (f) =>
  ts.createSourceFile(
    f,
    fs.readFileSync(f, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    f.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );

// The kit's index: each exported name → the file that holds it.
const kitName = new Map();
const kitIdx = parse(path.join(KIT, "index.ts"));
for (const s of kitIdx.statements)
  if (
    ts.isExportDeclaration(s) &&
    s.moduleSpecifier &&
    s.exportClause &&
    ts.isNamedExports(s.exportClause)
  ) {
    const f = resolve(path.join(KIT, "index.ts"), s.moduleSpecifier.text);
    if (f) for (const e of s.exportClause.elements) kitName.set(e.name.text, f);
  }

// Each file's imports (types included: a type import still keeps the file alive), its links and
// its old looks.
const OLD_LOOKS = { "k-btn": /\bk-btn\b/g };
const ROUTE_RE = /^\/(?!\/)[a-zà-ù0-9\-/[\]$={}.?&_]*$/i;
const isPlus = (e) =>
  e && ts.isBinaryExpression(e) && e.operatorToken.kind === ts.SyntaxKind.PlusToken;
const info = new Map();
for (const f of [...code, ...tests, ...scripts]) {
  const sf = parse(f);
  const text = sf.getFullText();
  const imports = new Set();
  const links = new Set();
  const visit = (n) => {
    if (
      (ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) &&
      n.moduleSpecifier &&
      ts.isStringLiteral(n.moduleSpecifier)
    ) {
      const spec = n.moduleSpecifier.text;
      if (spec === "@lifeos/kit") {
        const b = ts.isImportDeclaration(n)
          ? n.importClause?.namedBindings
          : n.exportClause;
        if (b && (ts.isNamedImports(b) || ts.isNamedExports(b)))
          for (const e of b.elements) {
            const k = kitName.get((e.propertyName ?? e.name).text);
            if (k) imports.add(k);
          }
        else imports.add(path.join(KIT, "index.ts"));
      } else {
        const r = resolve(f, spec);
        if (r) imports.add(r);
      }
    }
    if (ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const a = n.arguments[0];
      if (a && ts.isStringLiteral(a)) {
        const r = resolve(f, a.text);
        if (r) imports.add(r);
      }
    }
    // A link: a string or a template's head that reads like a path of the app.
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
      if (n.text.length > 1 && ROUTE_RE.test(n.text)) links.add(n.text);
    } else if (ts.isTemplateExpression(n)) {
      const t = n.head.text + n.templateSpans.map((s) => "${}" + s.literal.text).join("");
      if (t.startsWith("/") && ROUTE_RE.test(t.replace(/\$\{\}/g, "x"))) links.add(t);
    } else if (isPlus(n) && !isPlus(n.parent)) {
      // `"/voce/" + id`, `AREA_HREF[area] + "/elenco/doppioni"`: literals kept, the rest `${}`.
      const flat = (e) =>
        isPlus(e)
          ? flat(e.left) + flat(e.right)
          : ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)
            ? e.text
            : "${}";
      let t = flat(n);
      if (t.startsWith("${}/")) t = "/" + t; // a leading area prefix
      if (
        t.startsWith("/") &&
        t.includes("${}") &&
        ROUTE_RE.test(t.replace(/\$\{\}/g, "x"))
      )
        links.add(t);
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  const looks = Object.fromEntries(
    Object.entries(OLD_LOOKS).map(([k, re]) => [k, (text.match(re) ?? []).length]),
  );
  info.set(f, {
    imports,
    links,
    looks,
    lines: text.split("\n").length - (text.endsWith("\n") ? 1 : 0),
  });
}
// The kit's index re-exports everything: it keeps nothing alive by itself.
info.get(path.join(KIT, "index.ts")).imports.clear();

// Routes: page.tsx and route.ts under app/, each with its address pattern.
const routeOf = (f) =>
  "/" +
  rel(f)
    .replace(/^shells\/web\/src\/app\//, "")
    .replace(/\/?(page\.tsx|route\.ts)$/, "")
    .split("/")
    .filter((p) => p && !/^\(.*\)$/.test(p))
    .join("/");
const pages = code.filter((f) =>
  /\/app\/.*\/(page\.tsx|route\.ts)$|^.*\/app\/page\.tsx$/.test(f),
);
// A link and a route compared segment by segment: a link's run-time part (`${}`, «X») is an
// area, a type or an id, so it matches a route's `[x]` or an area's name (`/oggi`), nothing else; a route's `[x]` any one, its `[...x]` one or more, its `[[...x]]` none or more.
const AREAS = ["oggi", "cibo", "corpo", "mente", "soldi"]; // features/places.ts AREA_HREF
const linkMatches = (link, route) => {
  const l = link
    .split(/[?#]/)[0]
    .replace(/\$\{\}[^/]*/g, "X")
    .split("/")
    .filter(Boolean);
  const r = route.split("/").filter(Boolean);
  const go = (i, j) => {
    if (j === r.length) return i === l.length;
    const seg = r[j];
    if (seg.startsWith("[[...")) return true;
    if (seg.startsWith("[...")) return i < l.length;
    if (i === l.length) return false;
    return (
      (seg.startsWith("[") || l[i] === seg || (l[i] === "X" && AREAS.includes(seg))) &&
      go(i + 1, j + 1)
    );
  };
  return go(0, 0);
};

// The allowlist (rule 12; PRD-55): Today, Come judge, the Library — under /oggi and /[area] —
// and the gym session since Q-551 (a), 15 Dec (its save page stays old).
const CURRENT = [
  "/oggi/[[...day]]",
  "/[area]/[[...day]]",
  "/oggi/elenco",
  "/[area]/elenco",
  "/[area]/sessione/[id]",
  "/oggi/andamento/come-valutiamo",
  "/",
  "/sign-in",
  "/sign-up",
];
// Always alive: layouts, loading, the root's files Next reads by name, route handlers.
const alwaysOn = code.filter((f) =>
  /\/(layout|loading|not-found|error|global-error)\.tsx$|\/manifest\.ts$|\/route\.ts$|\/(middleware|instrumentation)\.ts$/.test(
    f,
  ),
);

const closure = (starts) => {
  const seen = new Set(starts);
  const todo = [...starts];
  while (todo.length)
    for (const i of info.get(todo.pop())?.imports ?? [])
      if (!seen.has(i) && info.has(i)) {
        seen.add(i);
        todo.push(i);
      }
  return seen;
};
const pageFiles = pages.filter((f) => f.endsWith("page.tsx"));
const currentPages = pageFiles.filter((f) => CURRENT.includes(routeOf(f)));
const current = closure([...currentPages, ...alwaysOn]);
// Doors: pages a link inside the current code opens (one tap from a current page).
const linksIn = (set) =>
  [...set].flatMap((f) => [...info.get(f).links].map((l) => ({ f, l })));
// Next routes a path segment by segment: a static segment beats `[x]`, which beats `[...x]`.
const rank = (seg) =>
  seg.startsWith("[[") || seg.startsWith("[...") ? 2 : seg.startsWith("[") ? 1 : 0;
const bySpecific = (a, b) => {
  const x = routeOf(a).split("/"),
    y = routeOf(b).split("/");
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = rank(x[i] ?? "[[") - rank(y[i] ?? "[[");
    if (d) return d;
  }
  return 0;
};
// A link with a part known only at run time (`"/" + area + "/piano"`) may reach each page it
// matches; a written one reaches only the most specific. Where the link's segment is written,
// specificity still decides (`/${area}/andamento/${t}` is a tracker's page, not an object's).
const pagesOfLink = (l) => {
  const path_ = l.split(/[?#]/)[0];
  const xs = pageFiles.filter((p) => linkMatches(l, routeOf(p))).sort(bySpecific);
  if (!path_.includes("${}")) return xs.slice(0, 1);
  const segs = path_.split("/").filter(Boolean);
  const key = (p) =>
    routeOf(p)
      .split("/")
      .filter(Boolean)
      .map((seg, i) => (segs[i] && !segs[i].includes("${}") ? rank(seg) : 0));
  const cmp = (a, b) => {
    for (let i = 0; i < Math.max(a.length, b.length); i++)
      if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) - (b[i] ?? 0);
    return 0;
  };
  return xs.filter((p) => !xs.some((q) => cmp(key(q), key(p)) < 0));
};
// Doors at any depth (12 Dec: a page two taps away is still reached): the links of the current
// code open pages at 1 tap, theirs at 2, and so on; each door keeps its fewest taps.
const doorOf = new Map();
const tapsOf = new Map();
let wave = current;
for (let taps = 1; wave.size; taps++) {
  const next = [];
  for (const { f, l } of linksIn(wave))
    for (const p of pagesOfLink(l)) {
      if (currentPages.includes(p)) continue;
      if (!doorOf.has(p)) doorOf.set(p, new Set());
      if (!tapsOf.has(p)) {
        tapsOf.set(p, taps);
        next.push(p);
      }
      if (tapsOf.get(p) === taps) doorOf.get(p).add(`${rel(f)} → ${l}`);
    }
  wave = new Set([...closure(next)].filter((f) => !current.has(f)));
}
const doorPages = [...doorOf.keys()];
const behindDoor = closure(doorPages);
const oldPages = pageFiles.filter((p) => !currentPages.includes(p) && !doorOf.has(p));
const behindOld = closure(oldPages);
// What a non-current page takes with it when it goes: the files only it reaches.
const reachOf = new Map([...doorPages, ...oldPages].map((p) => [p, closure([p])]));
const onlyBy = (p) =>
  [...reachOf.get(p)].filter(
    (f) => !current.has(f) && ![...reachOf].some(([q, r]) => q !== p && r.has(f)),
  );

// Importers, split by who they are.
const importers = new Map(code.map((f) => [f, { code: [], tests: [], scripts: [] }]));
for (const [f, i] of info)
  for (const t of i.imports) {
    const slot = importers.get(t);
    if (!slot || t === f) continue;
    (code.includes(f) ? slot.code : tests.includes(f) ? slot.tests : slot.scripts).push(
      rel(f),
    );
  }

// jscpd: each file's duplicated lines.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "inv-"));
execFileSync(
  path.join(ROOT, "node_modules/.bin/jscpd"),
  [
    "packages/core/src",
    "shells/web/src",
    "packages/kit/src",
    "--format",
    "typescript,tsx",
    "--ignore",
    "**/*.test.ts,**/*.test.tsx,**/*.generated.ts",
    "--reporters",
    "json",
    "--output",
    tmp,
    "--silent",
  ],
  { cwd: ROOT, stdio: ["ignore", "ignore", "inherit"] },
);
const cpd = JSON.parse(fs.readFileSync(path.join(tmp, "jscpd-report.json"), "utf8"));
fs.rmSync(tmp, { recursive: true, force: true });
const twins = new Map();
for (const d of cpd.duplicates)
  for (const [a, b] of [
    [d.firstFile, d.secondFile],
    [d.secondFile, d.firstFile],
  ]) {
    const k = path.join(ROOT, a.name);
    if (!twins.has(k)) twins.set(k, { lines: 0, with: new Set() });
    twins.get(k).lines += d.lines;
    twins.get(k).with.add(b.name);
  }

const replaced = JSON.parse(
  fs.readFileSync(path.join(ROOT, "scripts/replaced.json"), "utf8"),
).pieces;
const replacedBy = new Map(replaced.map((p) => [path.join(ROOT, p.file), p.by]));

const statusOf = (f) => {
  if (current.has(f) || f === path.join(KIT, "index.ts")) return "current";
  if (behindDoor.has(f)) return "door";
  if (behindOld.has(f)) return "old";
  const im = importers.get(f);
  if (im.tests.length) return "tests only";
  if (im.scripts.length) return "scripts only";
  return "dead";
};
const zone = (f) => {
  // zones named as before step 2 moved the folders (`core/…`, `features/…`, `app`, `i18n`)
  const r = rel(f)
    .replace(/^shells\/web\/src\//, "src/")
    .replace(/^packages\/core\/src\//, "src/core/");
  if (r.startsWith("packages/kit/")) return "kit";
  const m = /^src\/(app|features|core|i18n)\/([^/]+)?/.exec(r);
  return m ? (m[1] === "features" || m[1] === "core" ? `${m[1]}/${m[2]}` : m[1]) : "src";
};
const rows = code.map((f) => {
  const im = importers.get(f);
  const page = pageFiles.includes(f);
  return {
    file: rel(f),
    zone: zone(f),
    lines: info.get(f).lines,
    status: statusOf(f),
    route: page || f.endsWith("route.ts") ? routeOf(f) : null,
    doors: page && doorOf.has(f) ? [...doorOf.get(f)] : [],
    taps: tapsOf.get(f) ?? null,
    only: reachOf.has(f) ? onlyBy(f).reduce((a, x) => a + info.get(x).lines, 0) : null,
    importers: im.code,
    tests: im.tests.length,
    scripts: im.scripts,
    replacedBy: replacedBy.get(f) ?? null,
    kbtn: info.get(f).looks["k-btn"],
    twinLines: twins.get(f)?.lines ?? 0,
    twinWith: [...(twins.get(f)?.with ?? [])],
  };
});

const sum = (xs) => xs.reduce((a, r) => a + r.lines, 0);
const total = sum(rows);
console.log(`files ${rows.length} · lines ${total} (tests apart)`);
for (const s of ["current", "door", "old", "tests only", "scripts only", "dead"]) {
  const xs = rows.filter((r) => r.status === s);
  console.log(
    `  ${s.padEnd(12)} ${String(xs.length).padStart(4)} files ${String(sum(xs)).padStart(6)} lines  ${((100 * sum(xs)) / total).toFixed(1)} %`,
  );
}
const rep = rows.filter((r) => r.replacedBy);
console.log(
  `  replaced pieces ${rep.length}, ${sum(rep)} lines · k-btn: ${rows.reduce((a, r) => a + r.kbtn, 0)} uses in ${rows.filter((r) => r.kbtn).length} files (${rows.filter((r) => r.kbtn && r.status === "current").length} current)`,
);
console.log(
  `  jscpd ${cpd.statistics.total.duplicatedLines} duplicated lines in ${cpd.statistics.total.clones} clones`,
);
console.log(
  `  door pages ${doorPages.length} · old pages (no link from a current page) ${oldPages.length}`,
);
if (process.argv[2])
  fs.writeFileSync(process.argv[2], JSON.stringify({ total, rows }, null, 1));
