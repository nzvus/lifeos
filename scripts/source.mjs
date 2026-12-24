// The code read as files, for the scripts that measure it (inventory, map, replaced, wall): the files
// under a folder, a path from the root, a file parsed, an import's own file. Written once (PRD-53).
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

/** Every file under `dir`, packages installed apart; none when there is no such folder. */
export const walk = (dir) =>
  fs.existsSync(dir)
    ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const f = path.join(dir, e.name);
        return e.isDirectory() ? (e.name === "node_modules" ? [] : walk(f)) : [f];
      })
    : [];

/** A file's path from `root`, with «/». */
export const relTo = (root) => (f) => path.relative(root, f).replaceAll(path.sep, "/");

export const parse = (f) =>
  ts.createSourceFile(
    f,
    fs.readFileSync(f, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    f.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );

/** The file an import names, from the file that writes it; null for a package. */
export const resolver = (SRC, CORE) => (from, spec) => {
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
    path.join(base, "index.ts"),
    path.join(base, "index.tsx"),
  ])
    if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
  return null;
};
