// The Italian names left in code (change 2026-12-13-names-folders, task 3): every identifier in
// every tracked .ts/.tsx/.mjs/.js file (TypeScript's parser: JSX text and strings are not names),
// whose English (words.json, the renamer's rule) differs — by kind: a name, or a key (a property,
// a JSX attribute, an object's member), which pass B may have held as a word of data.
//   tsx scripts/rename/left.ts [--all] [--check]
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import ts from "typescript";
import { english } from "./rename-words";

const files = execFileSync(
  "git",
  // untracked too: a new file is checked at its first edit, before its commit (RULES_LOG 15 Dec)
  [
    "ls-files",
    "--cached",
    "--others",
    "--exclude-standard",
    "*.ts",
    "*.tsx",
    "*.mjs",
    "*.js",
    "*.cjs",
  ],
  {
    encoding: "utf8",
  },
)
  .split("\n")
  .filter((f) => f && !f.startsWith("scripts/rename/") && !f.includes(".generated."));
const by = new Map<string, { names: Set<string>; keys: Set<string> }>();
for (const f of files) {
  const kind = f.endsWith(".tsx")
    ? ts.ScriptKind.TSX
    : f.endsWith(".ts")
      ? ts.ScriptKind.TS
      : ts.ScriptKind.JSX;
  const sf = ts.createSourceFile(
    f,
    readFileSync(f, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    kind,
  );
  const visit = (n: ts.Node): void => {
    if (ts.isIdentifier(n) && english(n.text) !== n.text) {
      const p = n.parent;
      const key =
        (ts.isPropertyAccessExpression(p) && p.name === n) ||
        ((ts.isPropertyAssignment(p) ||
          ts.isPropertySignature(p) ||
          ts.isMethodDeclaration(p) ||
          ts.isPropertyDeclaration(p) ||
          ts.isMethodSignature(p) ||
          ts.isJsxAttribute(p) ||
          ts.isEnumMember(p)) &&
          p.name === n) ||
        (ts.isBindingElement(p) && p.propertyName === n) ||
        ts.isShorthandPropertyAssignment(p) ||
        (ts.isQualifiedName(p) && p.right === n);
      const e = by.get(f) ?? { names: new Set(), keys: new Set() };
      (key ? e.keys : e.names).add(n.text);
      by.set(f, e);
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
}
// a code file's own name is a name too (a folder under shells/web/src/app is an address: it stays Italian;
// `open-meteo` is the weather service's own name)
const KEPT_FILES = new Set(["open-meteo"]);
const badFiles = files.filter((f) => {
  const stem = f
    .split("/")
    .at(-1)!
    .replace(/\.[^]*$/, "");
  const en = stem
    .split(/([-_.])/)
    .map((w) => (/^[A-Za-zà-ÿ]+$/.test(w) ? english(w) : w))
    .join("");
  return en !== stem && !KEPT_FILES.has(stem);
});
for (const f of badFiles) console.log(`an Italian file name: ${f}`);
let names = badFiles.length;
// A held key counts once for the repo (Q-621 (a), 20 Dec): a file that only repeats a key
// another file already holds (a test quoting an old body) adds no Italian word.
const heldKeys = new Set<string>();
const all = process.argv.includes("--all");
for (const [f, e] of [...by].sort((a, b) => b[1].names.size - a[1].names.size)) {
  names += e.names.size;
  for (const k of e.keys) heldKeys.add(k);
  if (e.names.size || all)
    console.log(
      `${e.names.size} names, ${e.keys.size} keys  ${f}${all || e.names.size ? ": " + [...e.names].join(" ") : ""}`,
    );
}
const keys = heldKeys.size;
console.log(`${names} names and ${keys} distinct keys left in ${by.size} files`);
// --check (npm run lint): no Italian name, and the held keys (words of data, pass B) only shrink
if (process.argv.includes("--check")) {
  const BASE = "scripts/rename/left-baseline.json";
  const base = JSON.parse(readFileSync(BASE, "utf8")) as { keys: number };
  if (names > 0 || keys > base.keys) {
    console.error(
      `left: ${names} Italian names (0 allowed) and ${keys} held keys (baseline ${base.keys}) — the code's words are English (Q-523 (b)); a word of data stays only as a key`,
    );
    process.exit(1);
  }
  if (keys < base.keys) writeFileSync(BASE, JSON.stringify({ keys }, null, 1) + "\n");
}
