#!/usr/bin/env node
// The wall: a page and a feature write no drawing (PAT-90). In every file of
// shells/web/src/{app,features}, tests and the /kit gallery out, comments out, it counts
//   className  the attribute        k-word  a class of the kit's stylesheet, named
//   style      an inline style      colour  a hex colour or a colour function
//   token      a `var(--…)`         px      a size in a string
// A file not in scripts/wall-baseline.json holds none; one that is may only shrink; under CLEAN
// nothing is ever forgiven. A piece of the kit draws it instead (`Page`, `Section`, `Say`…).
// usage: node scripts/wall.mjs [--save] [root]
//   --save  writes the counts that shrank, drops the files at 0; never adds, never raises
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Folders with no baseline, ever: what is drawn anew starts clean. */
const CLEAN = ["shells/web/src/app/(magi)/"];

const args = process.argv.slice(2);
const save = args.includes("--save");
const ROOT = path.resolve(
  args.find((a) => !a.startsWith("--")) ??
    path.join(path.dirname(fileURLToPath(import.meta.url)), ".."),
);
const LIST = path.join(ROOT, "scripts/wall-baseline.json");
const MARKS = {
  className: /\bclassName\b/g,
  "k-word": /(?<![\w-])k-[a-z][\w-]*/g,
  style: /\bstyle\s*=\s*\{/g,
  colour: /#[0-9a-fA-F]{3,8}\b(?=["'`; )])|\b(?:oklch|oklab|rgba?|hsla?|color-mix)\(/g,
  token: /var\(--/g,
  px: /["'`][^"'`\n]*\b\d+px/g,
};

const walk = (dir) =>
  fs.existsSync(dir)
    ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const f = path.join(dir, e.name);
        return e.isDirectory() ? walk(f) : [f];
      })
    : [];
const rel = (f) => path.relative(ROOT, f).replaceAll(path.sep, "/");
const counted = (f) =>
  /\.tsx?$/.test(f) &&
  !/\.test\.tsx?$|\/testing\//.test(f) &&
  !f.startsWith("shells/web/src/app/(app)/kit/");

const now = {};
let files = 0;
for (const dir of ["app", "features"])
  for (const f of walk(path.join(ROOT, "shells/web/src", dir))
    .map(rel)
    .filter(counted)) {
    files++;
    const text = fs
      .readFileSync(path.join(ROOT, f), "utf8")
      .replace(/\/\*[\s\S]*?\*\/|(?<![:"'`\w])\/\/[^\n]*/g, "");
    const n = Object.entries(MARKS).flatMap(([k, rx]) => {
      const hits = text.match(rx)?.length ?? 0;
      return hits ? [[k, hits]] : [];
    });
    if (n.length) now[f] = Object.fromEntries(n);
  }

const base = fs.existsSync(LIST) ? JSON.parse(fs.readFileSync(LIST, "utf8")) : {};
const clean = (f) => CLEAN.some((d) => f.startsWith(d));
const bad = [];
for (const [f, n] of Object.entries(now))
  for (const [k, hits] of Object.entries(n)) {
    const may = clean(f) ? 0 : (base[f]?.[k] ?? 0);
    if (hits > may) bad.push(`${f}: ${k} ${hits}, it may hold ${may}`);
  }
for (const f of Object.keys(base).filter(clean))
  bad.push(`${f}: in the baseline, under CLEAN`);

const sum = (o) =>
  Object.values(o)
    .flatMap(Object.values)
    .reduce((a, b) => a + b, 0);
if (save) {
  const kept = {};
  for (const [f, was] of Object.entries(base)) {
    const n = Object.entries(was).flatMap(([k, may]) => {
      const hits = Math.min(may, now[f]?.[k] ?? 0);
      return hits ? [[k, hits]] : [];
    });
    if (n.length && !clean(f)) kept[f] = Object.fromEntries(n);
  }
  fs.writeFileSync(LIST, JSON.stringify(kept, null, 2) + "\n");
  console.log(
    `wall: baseline saved, ${sum(kept)} marks in ${Object.keys(kept).length} files`,
  );
}
if (bad.length) {
  for (const b of bad) console.error("wall: " + b);
  console.error(
    "wall: a page writes no class, style, colour or size: use a piece of @lifeos/kit",
  );
  process.exit(1);
}
const less = sum(base) - sum(now);
console.log(
  `wall: ${sum(now)} marks in ${Object.keys(now).length} of ${files} files` +
    (less > 0 && !save ? `, ${less} fewer than the baseline: run with --save` : ""),
);
