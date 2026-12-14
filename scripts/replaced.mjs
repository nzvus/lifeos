#!/usr/bin/env node
// Replaced pieces (RULES_LOG 5 Dec, W-117, W-122): a piece a newer one replaced is written in
// scripts/replaced.json with the files that still import it. This check fails when one gains
// an importer, or when the file lists an importer that is gone (the baseline only shrinks).
// usage: node scripts/replaced.mjs [--save] [root]
//   --save  fills a new entry's importers, drops the gone ones; never adds to a filled entry
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const save = args.includes("--save");
const ROOT = path.resolve(args.find((a) => !a.startsWith("--")) ?? path.join(HERE, ".."));
const LIST = path.join(HERE, "replaced.json");
const KIT = "packages/kit/src";

const walk = (dir) =>
  fs.existsSync(dir)
    ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const f = path.join(dir, e.name);
        return e.isDirectory() ? walk(f) : [f];
      })
    : [];
const isCode = (f) => /\.(ts|tsx)$/.test(f) && !/\.test\.(ts|tsx)$/.test(f);
const rel = (f) => path.relative(ROOT, f).replaceAll(path.sep, "/");
const noExt = (f) => f.replace(/\.(ts|tsx)$/, "");

// Every import of every file: [file, names, specifier resolved to a repo path or left as is].
const imports = [];
const SRC = ["packages/core/src", "shells/web/src"].flatMap((d) =>
  walk(path.join(ROOT, d)),
);
for (const f of [...SRC, ...walk(path.join(ROOT, KIT))].filter(isCode)) {
  const text = fs.readFileSync(f, "utf8");
  const found = [
    ...text.matchAll(
      /(?:import|export)\s+(?:type\s+)?([^;"']*?)\s+from\s+["']([^"']+)["']/g,
    ),
    ...[...text.matchAll(/import\(\s*["']([^"']+)["']\s*\)/g)].map((m) => [
      m[0],
      "*",
      m[1],
    ]),
  ];
  for (const [, names, spec] of found) {
    const to = spec.startsWith("@/")
      ? "shells/web/src/" + spec.slice(2)
      : spec.startsWith("@lifeos/core/")
        ? "packages/core/src/" + spec.slice("@lifeos/core/".length)
        : spec.startsWith(".")
          ? rel(path.resolve(path.dirname(f), spec))
          : spec;
    imports.push({ file: rel(f), names, to });
  }
}

const has = (names, piece) => new RegExp(`(^|[^\\w$])${piece}([^\\w$]|$)`).test(names);
const importersOf = ({ piece, file }) => {
  const self = noExt(file);
  const inKit = file.startsWith(KIT + "/");
  const out = new Set();
  for (const i of imports) {
    if (i.file === file || i.file === `${KIT}/index.ts`) continue;
    if (i.to === self || (inKit && i.to === "@lifeos/kit" && has(i.names, piece)))
      out.add(i.file);
  }
  return [...out].sort();
};

const list = JSON.parse(fs.readFileSync(LIST, "utf8"));
const errors = [];
for (const entry of list.pieces) {
  const now = importersOf(entry);
  if (!fs.existsSync(path.join(ROOT, entry.file)) && now.length === 0) {
    errors.push(`${entry.piece}: ${entry.file} is deleted — remove its entry`);
    continue;
  }
  if (entry.importers === undefined) {
    if (save) entry.importers = now;
    else errors.push(`${entry.piece}: a new entry with no importers — run with --save`);
    continue;
  }
  for (const f of now.filter((f) => !entry.importers.includes(f)))
    errors.push(
      `${f} imports ${entry.piece}, replaced by ${entry.by} (${entry.where}) — use the newer piece`,
    );
  const gone = entry.importers.filter((f) => !now.includes(f));
  if (gone.length && save)
    entry.importers = entry.importers.filter((f) => now.includes(f));
  else
    for (const f of gone)
      errors.push(`${entry.piece}: ${f} no longer imports it — run with --save`);
}

// Old looks: a class a newer one replaced (W-122 slice 4, Q-475 (a)), counted by text per file;
// its users only shrink, as a piece's importers.
const code = [...SRC, ...walk(path.join(ROOT, KIT))].filter(isCode);
for (const entry of list.classes ?? []) {
  const re = new RegExp(entry.pattern);
  const now = code
    .filter((f) => re.test(fs.readFileSync(f, "utf8")))
    .map(rel)
    .sort();
  if (entry.users === undefined) {
    if (save) entry.users = now;
    else errors.push(`${entry.look}: a new entry with no users — run with --save`);
    continue;
  }
  for (const f of now.filter((f) => !entry.users.includes(f)))
    errors.push(`${f} uses ${entry.look}, replaced by ${entry.by} — use the newer look`);
  const gone = entry.users.filter((f) => !now.includes(f));
  if (gone.length && save) entry.users = entry.users.filter((f) => now.includes(f));
  else
    for (const f of gone)
      errors.push(`${entry.look}: ${f} no longer uses it — run with --save`);
}

if (save) fs.writeFileSync(LIST, JSON.stringify(list, null, 2) + "\n");
const left = list.pieces.reduce((n, e) => n + (e.importers?.length ?? 0), 0);
if (errors.length) {
  for (const e of errors) console.error("replaced: " + e);
  process.exit(1);
}
const users = (list.classes ?? []).reduce((n, e) => n + (e.users?.length ?? 0), 0);
console.log(
  `replaced: ${list.pieces.length} pieces, ${left} importers left; ${list.classes?.length ?? 0} looks, ${users} files left`,
);
