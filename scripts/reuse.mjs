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
    for (const m of css.matchAll(/\.(k-[a-z][\w-]*)/g)) put("look", "." + m[1]);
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
  for (const s of sf.statements) {
    if (!s.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) continue;
    const fns = ts.isFunctionDeclaration(s)
      ? [[s.name?.text, s]]
      : ts.isVariableStatement(s)
        ? s.declarationList.declarations.map((d) => {
            let v = d.initializer;
            while (v && ts.isCallExpression(v)) v = v.arguments[0];
            return [d.name.getText(sf), v];
          })
        : [];
    for (const [name, fn] of fns) {
      if (!name || !fn || !(ts.isFunctionLike(fn) || ts.isFunctionDeclaration(fn)))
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
        if (/^\{\w+[.[][\w.[\]"]+\}$/.test(w) || /^[^{<]/.test(w)) put("word", w);
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}

/** What `head` (a ref, or null: the files as they are) has and `base` had nowhere. */
export function added(base, head = null, root = ROOT) {
  const range = head ? [base, head] : [base];
  const names = git(root, "diff", "--name-only", "--no-renames", ...range).split("\n");
  if (!head)
    names.push(...git(root, "ls-files", "--others", "--exclude-standard").split("\n"));
  const files = [...new Set(names)].filter(
    (f) => (FRONT.test(f) || /^packages\/kit\/styles\/.*\.css$/.test(f)) && !sample(f),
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
  for (const f of files) {
    const [a, b] = [at(base, f), at(head, f)];
    for (const [k, v] of thingsOf(f, a)) was.set(k, v);
    for (const [k, v] of thingsOf(f, b)) is.set(k, v);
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
    if (!old.has(p)) is.set(`package ${p}`, { kind: "package", name: p, file: p });
  const news = [...is].filter(([k]) => !was.has(k)).map(([, v]) => v);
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
const drawing = (looks, state) => looks.filter((l) => l.endsWith(state)).slice(0, 6);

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
        `${at}: «${state.slice(1)}» is drawn already by ${same.join(", ")}: one of them, used or passed over why?`,
      );
  }
  if (/^(nothing|none|no)\W*$/i.test(fields.Goes?.trim() ?? ""))
    out.push(`${at}: nothing goes, and it does not say why`);
  const qs = questions(fields.Asked ?? "");
  if (fields.Asked && !qs.length)
    out.push(`${at}: «Asked» holds no question between « »`);
  const kind =
    news.length && news.every((n) => n.kind === "hook")
      ? "hook"
      : /^\w+/.exec(fields.Kind ?? "")?.[0];
  const missed = new Map();
  for (const q of qs)
    for (const r of ask(rows, q, kind).slice(0, FIRST))
      if (!new RegExp(`(?<![\\w])${escaped(r.name)}(?![\\w])`).test(fields.Found ?? ""))
        missed.set(r.name, r);
  for (const r of missed.values())
    out.push(
      `${at}: the search answers ${r.name} (${r.file}: ${r.job || "no text over it"}); used, or passed over why?`,
    );
  for (const part of (fields.Found ?? "").split(";"))
    if (/passed over/.test(part) && !/passed over: *\S+ +\S+ +\S+/.test(part))
      out.push(`${at}: «${part.trim()}» has no reason`);
  return out;
}

/** The pieces a front-end question is answered with. */
export const front = (rows) => rows.filter((r) => r.area !== "core");

function main() {
  const args = process.argv.slice(2);
  const val = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : null);
  const drawing = val("--drawing");
  if (drawing) {
    const f = path.join(drawing, "reuse.md");
    if (!fs.existsSync(f))
      return [`${f} is not there: a drawing says what it is made of (${HOME}/README.md)`];
    const blocks = blocksOf(fs.readFileSync(f, "utf8"), f);
    if (!blocks.length) return [`${f} has no block`];
    return blocks.flatMap((b) => faultsOf(b, front(index(ROOT)), { whole: true }));
  }
  const base = git(ROOT, "merge-base", "HEAD", val("--base") ?? "origin/main").trim();
  const news = added(base);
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
    else used.set(b, [...(used.get(b) ?? []), n]);
  }
  const fresh = new Set(news.map((n) => n.name));
  const rows = front(index(ROOT)).filter((r) => !fresh.has(r.name));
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
