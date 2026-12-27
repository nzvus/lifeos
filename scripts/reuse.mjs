#!/usr/bin/env node
// Nothing new without an answer (W-207, W-220; the causes: archive/2026-12-26-reuse-causes.md).
// What this branch adds to the front end against main, read from the code:
//   piece   a component of the kit or of a screen     hook  a `use…` function that hears a finger
//   package a folder of packages/                     option a prop of a kit piece
//   look    a class of kit.css, or a held, open or chosen state it did not draw
//   word    a key with a word and no icon
// Each must be in a block of a file of docs/spec/reuse/ (its form: README.md there), and the block
// is checked against the code: its question is asked again (`pieces.mjs`), and each of the first
// answers must be named, used or passed over with why. A block for a mend is four lines; a new
// piece, hook, package or drawing says all of them.
// usage: node scripts/reuse.mjs [--base <ref>] [--list]
//        node scripts/reuse.mjs --drawing <folder>    a drawing for the user: its own reuse.md
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { ask, index } from "./pieces.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const HOME = "docs/spec/reuse";
/** How many answers must be weighed. */
export const FIRST = 5;
const ANY = 3;
export const KINDS = ["Thing", "Fact", "Choice", "Key", "Add", "Time", "Frame"];
const SMALL = ["Kind", "Asked", "Found", "Goes"];
const WHOLE = ["For", "Shows", "Grows", "States", "Also", "Behind", ...SMALL];
/** The law of touch (kinds.md, the user's word of 26 Dec): a tile grows itself, or does not. */
const GROWS = /^(no\b|the same tile\b)/i;
const BIG = new Set(["piece", "package"]);
/** A hook that hears a finger or a key; one that only reads or keeps is no behaviour. */
const FINGER = /pointer|touch|onClick|"click"|keydown|onKey/i;
/** What a prop is called when it says nothing new. */
const PLAIN = /^(className|children|label|aria|id|key|title|name)$/;

const FRONT =
  /^(packages\/(?!core\/)[^/]+\/src|(shells\/web\/)?src\/(features|app))\/.*\.tsx?$/;
const isKit = (f) => /^packages\/kit\//.test(f);
const sample = (f) =>
  /\.(test|d|generated)\.|\/(page|layout)\.tsx$|\/testing\/|\/gallery\/|\/\(app\)\/kit\//.test(
    f,
  );

const git = (root, ...a) =>
  execFileSync("git", ["-C", root, ...a], {
    encoding: "utf8",
    maxBuffer: 1 << 28,
    stdio: ["ignore", "pipe", "ignore"],
  });

/** The names of a file that count, `kind name` each. */
export function thingsOf(file, text) {
  const out = new Map();
  const put = (kind, name) => out.set(`${kind} ${name}`, { kind, name, file });
  if (file.endsWith(".css")) {
    const css = text.replace(/\/\*[\s\S]*?\*\//g, "");
    // the app's own sheet holds none of the kit's names: every class of it counts
    const all = isKit(file) ? /\.(k-[a-z][\w-]*)/g : /\.([a-z][\w-]*)(?=[^;{}]*\{)/g;
    for (const m of css.matchAll(all)) put("look", "." + m[1]);
    const STATE =
      /\.(k-[a-z][\w-]*)(?:\.k-[\w-]+)*(\.(?:is-)?(?:held|holding|open|on|chosen|editing|pressed)(?![\w-])|\[aria-(?:pressed|selected|expanded|checked)[^\]]*\])/g;
    for (const m of css.matchAll(STATE)) put("look", `.${m[1]}${m[2]}`);
    return out;
  }
  const sf = ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const types = new Map();
  for (const s of sf.statements)
    if (ts.isTypeAliasDeclaration(s)) types.set(s.name.text, s.type);
    else if (ts.isInterfaceDeclaration(s)) types.set(s.name.text, s);
  const members = (t, seen = new Set()) => {
    if (!t) return [];
    if (t.members) return t.members.map((m) => m.name?.getText(sf)).filter(Boolean);
    if (ts.isIntersectionTypeNode(t) || ts.isUnionTypeNode(t))
      return t.types.flatMap((x) => members(x, seen));
    if (ts.isTypeReferenceNode(t)) {
      const n = t.typeName.getText(sf);
      if (seen.has(n)) return [];
      return [
        ...members(types.get(n), seen.add(n)),
        ...(t.typeArguments ?? []).flatMap((x) => members(x, seen)),
      ];
    }
    return [];
  };
  // `export { A }` and `export default A`
  const given = new Set(
    sf.statements.flatMap((s) =>
      ts.isExportDeclaration(s) && s.exportClause && ts.isNamedExports(s.exportClause)
        ? s.exportClause.elements.map((e) => (e.propertyName ?? e.name).getText(sf))
        : ts.isExportAssignment(s)
          ? [s.expression.getText(sf)]
          : [],
    ),
  );
  for (const s of sf.statements) {
    const out = s.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    const fns = ts.isFunctionDeclaration(s)
      ? [[s.name?.text ?? path.basename(file, ".tsx"), s]]
      : ts.isVariableStatement(s)
        ? s.declarationList.declarations.map((d) => {
            let v = d.initializer;
            while (v && ts.isCallExpression(v)) v = v.arguments[0];
            return [d.name.getText(sf), v];
          })
        : [];
    for (const [name, fn] of fns) {
      if (
        !name ||
        !(out || given.has(name)) ||
        !fn ||
        !(ts.isFunctionLike(fn) || ts.isFunctionDeclaration(fn))
      )
        continue;
      if (/^use[A-Z]/.test(name)) {
        if (FINGER.test(fn.getText(sf))) put("hook", name);
      } else if (/^[A-Z]/.test(name) && file.endsWith("x")) {
        put("piece", name);
        if (isKit(file))
          for (const p of members(fn.parameters[0]?.type))
            if (!PLAIN.test(p)) put("option", `${name}.${p}`);
      }
    }
  }
  const visit = (n) => {
    if (ts.isObjectLiteralExpression(n)) {
      const by = new Map(n.properties.map((p) => [p.name?.getText(sf), p]));
      const act = by.get("onClick") ?? by.get("onPress");
      const label = by.get("label")?.initializer;
      if (label && act && !by.has("icon") && !ts.isIdentifier(label))
        put("word", label.getText(sf));
    } else if (
      ts.isJsxElement(n) &&
      /^(Key|button)$/.test(n.openingElement.tagName.getText(sf))
    ) {
      const body = n.children.filter((c) => !ts.isJsxText(c) || c.text.trim());
      if (
        body.length === 1 &&
        !ts.isJsxElement(body[0]) &&
        !ts.isJsxSelfClosingElement(body[0])
      ) {
        const w = body[0].getText(sf).trim();
        if (/^\{\w+[.[][\w.[\]"]+\}$/.test(w) || /^([^{<]|\{["'`])/.test(w))
          put("word", w);
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}

/** What `head` (a ref, or null: the files as they are) has and `base` had nowhere; `gone`, a set, is
 *  given the names that left. */
export function added(base, head = null, root = ROOT, gone = null) {
  const range = head ? [base, head] : [base];
  const names = git(root, "diff", "--name-only", "--no-renames", ...range).split("\n");
  if (!head)
    names.push(...git(root, "ls-files", "--others", "--exclude-standard").split("\n"));
  const files = [...new Set(names)].filter(
    (f) =>
      (FRONT.test(f) || /^(packages\/kit\/styles|shells\/web\/src)\/.*\.css$/.test(f)) &&
      !sample(f),
  );
  const at = (ref, f) => {
    try {
      if (ref) return git(root, "show", `${ref}:${f}`);
      return fs.readFileSync(path.join(root, f), "utf8");
    } catch {
      return "";
    }
  };
  const was = new Map();
  const is = new Map();
  // each name with the files that hold it: a second piece of a name is new, a moved one is not
  const read = (into, f, text) => {
    for (const [k, v] of thingsOf(f, text)) into.set(k, [...(into.get(k) ?? []), v]);
  };
  for (const f of files) {
    read(was, f, at(base, f));
    read(is, f, at(head, f));
  }
  const pkgs = (ref) =>
    new Set(
      (ref
        ? git(root, "ls-tree", "--name-only", ref, "packages/")
        : fs
            .readdirSync(path.join(root, "packages"))
            .map((d) => "packages/" + d)
            .join("\n")
      )
        .split("\n")
        .filter(Boolean),
    );
  const old = pkgs(base);
  for (const p of pkgs(head))
    if (!old.has(p)) is.set(`package ${p}`, [{ kind: "package", name: p, file: p }]);
  const news = [...is].flatMap(([k, now]) => {
    const old = was.get(k) ?? [];
    if (!old.length) return now.slice(0, 1);
    if (now[0].kind !== "piece" || now.length <= old.length) return [];
    return now.filter((n) => !old.some((o) => o.file === n.file)).slice(0, 1);
  });
  for (const [k, old] of was) if (!is.has(k)) for (const o of old) gone?.add(o.name);
  // a new piece answers for its own options
  const pieces = new Set(news.filter((n) => n.kind === "piece").map((n) => n.name));
  return news.filter((n) => n.kind !== "option" || !pieces.has(n.name.split(".")[0]));
}

/** The blocks of a reuse file: `## names`, then `- Field: text` lines. */
export function blocksOf(text, file = "reuse.md") {
  return text
    .split(/^## /m)
    .slice(1)
    .map((b) => {
      const [head, ...rest] = b.split("\n");
      const fields = {};
      let at = null;
      for (const l of rest) {
        const m = /^- ([A-Z]\w+):\s*(.*)$/.exec(l);
        if (m) fields[(at = m[1])] = m[2];
        else if (at && /^\s+\S/.test(l)) fields[at] += " " + l.trim();
        else if (l.trim()) at = null;
      }
      return {
        file,
        names: head.split(",").map((n) => n.replaceAll("`", "").trim()),
        fields,
      };
    });
}

const questions = (s) => [...s.matchAll(/«([^»]+)»/g)].map((m) => m[1]);
const escaped = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The classes that draw a state today, by the state's word. */
const one = (l) => l.replace(/\.(is-)?(held|holding|pressed|editing)$/, ".held");
const drawing = (looks, state) => looks.filter((l) => one(l).endsWith(one(state)));

/** What is wrong with a block. `rows`: the index, `looks`: the states drawn, both without what
 *  the branch adds; `news`: what the block answers for. */
export function faultsOf(block, rows, { whole, news = [], looks = [] }) {
  const out = [];
  const { fields } = block;
  const at = `${block.file} «${block.names.join(", ")}»`;
  for (const f of whole ? WHOLE : SMALL)
    if (!fields[f]?.trim()) out.push(`${at}: «${f}» is not said`);
  if (fields.Kind && !KINDS.some((k) => fields.Kind.startsWith(k)))
    out.push(`${at}: «${fields.Kind}» is none of the kinds (${KINDS.join(", ")})`);
  if (whole && fields.Grows && !GROWS.test(fields.Grows))
    out.push(
      `${at}: «Grows» begins «no» or «the same tile»: nothing opens beside, nor in a window of its own (the user, 26 Dec)`,
    );
  if (
    news.some((n) => n.kind === "word") &&
    !/\bicon passed over/.test(fields.Found ?? "")
  )
    out.push(
      `${at}: a key is an icon; a word only with «icon passed over: why» in «Found»`,
    );
  for (const n of news.filter((x) => x.kind === "look")) {
    const state = /(\.(?!k-)[\w-]+|\[[^\]]+\])$/.exec(n.name)?.[1];
    const same = state ? drawing(looks, state) : [];
    if (same.length && !same.some((l) => (fields.Found ?? "").includes(l)))
      out.push(
        `${at}: «${state.slice(1)}» is drawn already by ${same.slice(0, 6).join(", ")}: one of them, used or passed over why?`,
      );
  }
  if (/^(nothing|none|no)\W*$/i.test(fields.Goes?.trim() ?? ""))
    out.push(`${at}: nothing goes, and it does not say why`);
  const qs = questions(fields.Asked ?? "");
  if (whole && qs.length === 1)
    out.push(
      `${at}: a second question: one on what it does for the user, one on how it behaves`,
    );
  if (fields.Asked && !qs.length)
    out.push(`${at}: «Asked» holds no question between « »`);
  const kind =
    news.length && news.every((n) => n.kind === "hook")
      ? "hook"
      : /^\w+/.exec(fields.Kind ?? "")?.[0];
  const missed = new Map();
  for (const q of qs) {
    const near = ask(rows, q, kind);
    const pool = rows.filter(
      (r) => !r.leaves && (!r.kind || r.kind === kind?.toLowerCase()),
    );
    if (near.length < Math.min(FIRST, pool.length) || (near[0]?.hits ?? 0) < 2)
      out.push(
        `${at}: «${q}» finds too little: ask it in other words, the job in 5 to 10 of them`,
      );
    // and the first of any kind: the kind is said by who builds, and may be the wrong one
    for (const r of [...near.slice(0, FIRST), ...ask(rows, q).slice(0, ANY)])
      if (!new RegExp(`(?<![\\w])${escaped(r.name)}(?![\\w])`).test(fields.Found ?? ""))
        missed.set(r.name, r);
  }
  for (const r of missed.values())
    out.push(
      `${at}: the search answers ${r.name} (${r.file}: ${r.job || "no text over it"}); used, or passed over why? (it may be new on main since your block)`,
    );
  for (const part of (fields.Found ?? "").split(";"))
    if (/passed over/.test(part) && !/passed over: *\S+ +\S+ +\S+/.test(part))
      out.push(`${at}: «${part.trim()}» has no reason`);
  const why = [...(fields.Found ?? "").matchAll(/passed over: *([^;]+)/g)].map((m) =>
    m[1].trim().toLowerCase(),
  );
  if (new Set(why).size < why.length)
    out.push(`${at}: one reason given to two pieces: say it of each, on what it does`);
  return out;
}

/** The pieces a front-end question is answered with. */
export const front = (rows) => rows.filter((r) => r.area !== "core");

/** The rows whose name main's code already said at `when` (ms): a finished drawing is not asked about
 *  a piece built after its note. No commit so old here: all of them. */
export function knownAt(rows, when, root = ROOT, main = "origin/main") {
  try {
    const before = `--before=@${Math.floor(when / 1000)}`;
    const then = git(root, "rev-list", "-1", "--first-parent", before, main).trim();
    if (!then) return rows;
    const code = ["packages", "shells", "src"];
    const said = git(
      root,
      "grep",
      "-howE",
      "[A-Za-z_][A-Za-z0-9_]*",
      then,
      "--",
      ...code,
    );
    const names = new Set(said.split("\n"));
    return rows.filter((r) => names.has(r.name));
  } catch {
    return rows;
  }
}

function main() {
  const args = process.argv.slice(2);
  const val = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : null);
  const drawing = val("--drawing");
  if (drawing) {
    const f = path.join(drawing, "reuse.md");
    if (!fs.existsSync(f))
      return [`${f} is not there: a drawing says what it is made of (${HOME}/README.md)`];
    const text = fs.readFileSync(f, "utf8");
    if (/^not a drawing: \S+ \S+/i.test(text)) return [];
    const blocks = blocksOf(text, f);
    if (!blocks.length) return [`${f} has no block`];
    const rows = knownAt(front(index(ROOT)), fs.statSync(f).mtimeMs);
    return blocks.flatMap((b) => faultsOf(b, rows, { whole: true }));
  }
  const main = val("--base") ?? "origin/main";
  let base;
  try {
    base = git(ROOT, "merge-base", "HEAD", main).trim();
  } catch {
    return [
      `${main} is not here, or shares no commit: git fetch --unshallow origin main`,
    ];
  }
  const gone = new Set();
  const news = added(base, null, ROOT, gone);
  if (args.includes("--list")) {
    for (const n of news) console.log(`${n.kind}\t${n.name}\t${n.file}`);
    return [];
  }
  if (!news.length) return [];
  const dir = path.join(ROOT, HOME);
  const blocks = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".md") && f !== "README.md")
    .flatMap((f) => blocksOf(fs.readFileSync(path.join(dir, f), "utf8"), `${HOME}/${f}`));
  const out = [];
  const used = new Map();
  for (const n of news) {
    const b = blocks.find((x) => x.names.includes(n.name));
    if (!b) out.push(`${n.file}: new ${n.kind} ${n.name}, with no block in ${HOME}/`);
    else if (gone.has(b.fields.Renamed?.replaceAll("`", "").trim())) continue;
    else used.set(b, [...(used.get(b) ?? []), n]);
  }
  const fresh = new Set(news.map((n) => n.name));
  const made = new Set(news.map((n) => `${n.name} ${n.file}`));
  const rows = front(index(ROOT)).filter((r) => !made.has(`${r.name} ${r.file}`));
  const css = path.join(ROOT, "packages/kit/styles/kit.css");
  const looks = [...thingsOf(css, fs.readFileSync(css, "utf8")).values()]
    .map((t) => t.name)
    .filter((n) => !fresh.has(n));
  for (const [b, its] of used)
    out.push(
      ...faultsOf(b, rows, { whole: its.some((n) => BIG.has(n.kind)), news: its, looks }),
    );
  return out;
}

if (process.argv[1] === import.meta.filename) {
  const out = main();
  if (out.length) {
    console.error(
      `reuse: ${out.length} to answer (W-220; the form: ${HOME}/README.md; ask: node scripts/pieces.mjs <job>)`,
    );
    for (const l of out) console.error("  " + l);
    process.exit(1);
  }
  console.log("reuse: nothing new without its answer");
}
