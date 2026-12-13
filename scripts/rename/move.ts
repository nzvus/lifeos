// Moves files to their English names (change 2026-12-13-names-folders, task 3): each line of
// files.tsv (`old<TAB>new`), one at a time — TypeScript's getEditsForFileRename rewrites every
// import of it (relative, `@/`, the kit's), then `git mv`. Ledgers holding paths as text
// (baselines, floors, criteria) are not here: an exact-text replace after.
//   tsx scripts/rename/move.ts [--write]
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

const root = path.resolve(new URL("../..", import.meta.url).pathname);
const write = process.argv.includes("--write");
const moves = readFileSync(path.join(root, "scripts/rename/files.tsv"), "utf8")
  .split("\n")
  .filter(Boolean)
  .map((l) => l.split("\t").map((p) => path.join(root, p)) as [string, string]);

const cfg = ts.getParsedCommandLineOfConfigFile(
  path.join(root, "tsconfig.json"),
  {},
  {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic: () => {},
  },
)!;
const kitFiles = execFileSync("git", ["ls-files", "packages/kit/src"], {
  cwd: root,
  encoding: "utf8",
})
  .split("\n")
  .filter((f) => /\.tsx?$/.test(f))
  .map((f) => path.join(root, f));
let files = [
  ...new Set([...cfg.fileNames.filter((f) => !f.includes("/.next/")), ...kitFiles]),
];
const text = new Map(files.map((f) => [f, readFileSync(f, "utf8")]));
const version = new Map<string, number>();
const host: ts.LanguageServiceHost = {
  getScriptFileNames: () => files,
  getScriptVersion: (f) => String(version.get(f) ?? 0),
  getScriptSnapshot: (f) => {
    const t = text.get(f) ?? (ts.sys.fileExists(f) ? ts.sys.readFile(f) : undefined);
    return t === undefined ? undefined : ts.ScriptSnapshot.fromString(t);
  },
  getCurrentDirectory: () => root,
  // `Glyph.tsx` and `glyph.ts` are two files: without this TypeScript folds case and joins them
  useCaseSensitiveFileNames: () => true,
  getCompilationSettings: () => ({
    ...cfg.options,
    paths: { ...cfg.options.paths, "@lifeos/kit": ["./packages/kit/src/index.ts"] },
  }),
  getDefaultLibFileName: ts.getDefaultLibFilePath,
  fileExists: (f) => text.has(f) || ts.sys.fileExists(f),
  readFile: (f) => text.get(f) ?? ts.sys.readFile(f),
  readDirectory: ts.sys.readDirectory,
  directoryExists: ts.sys.directoryExists,
  getDirectories: ts.sys.getDirectories,
};
const ls = ts.createLanguageService(host);
const changed = new Set<string>();
let edits = 0;
for (const [from, to] of moves) {
  for (const fc of ls.getEditsForFileRename(from, to, {}, {})) {
    const list = [...fc.textChanges].sort((a, b) => b.span.start - a.span.start);
    let t = text.get(fc.fileName)!;
    for (const c of list)
      t = t.slice(0, c.span.start) + c.newText + t.slice(c.span.start + c.span.length);
    text.set(fc.fileName, t);
    version.set(fc.fileName, (version.get(fc.fileName) ?? 0) + 1);
    changed.add(fc.fileName);
    edits += list.length;
  }
  // the file itself now lives at `to`
  text.set(to, text.get(from)!);
  text.delete(from);
  files = files.map((f) => (f === from ? to : f));
  if (changed.delete(from)) changed.add(to);
  console.log(`${path.relative(root, from)} -> ${path.relative(root, to)}`);
}
if (write) {
  for (const [from, to] of moves) execFileSync("git", ["mv", from, to], { cwd: root });
  for (const f of changed) writeFileSync(f, text.get(f)!);
}
console.log(
  `${moves.length} files, ${edits} import edits in ${changed.size} files${write ? " — written" : " (dry run)"}`,
);
