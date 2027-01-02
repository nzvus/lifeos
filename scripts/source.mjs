// The code read as files, for the scripts that measure it: the files under a folder, a path from the
// root, a file parsed, an import's own file, a page's address, the copies. Written once (PRD-53).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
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

/** The code's folders, by the name an import gives them. */
export const FOLDERS = {
  "@": "shells/web/src",
  "@lifeos/core": "packages/core/src",
  "@lifeos/app": "packages/app/src",
  "@lifeos/kit": "packages/kit/src",
};
/** The file an import names, from the file that writes it; null for a package, and for a folder not
 *  among `names`. */
export const resolver =
  (root, names = Object.keys(FOLDERS)) =>
  (from, spec) => {
    const name = names.find((n) => spec === n || spec.startsWith(n + "/"));
    const base = name
      ? path.join(root, FOLDERS[name], spec.slice(name.length))
      : spec.startsWith(".")
        ? path.resolve(path.dirname(from), spec)
        : null;
    if (!base) return null;
    return (
      [base, base + ".ts", base + ".tsx", base + "/index.ts", base + "/index.tsx"].find(
        (c) => fs.existsSync(c) && fs.statSync(c).isFile(),
      ) ?? null
    );
  };

/** The address of a page or a route, from its file. */
export const routeOf = (f) =>
  "/" +
  f
    .replace(/^(.*\/)?shells\/web\/src\/app\//, "")
    .replace(/(page\.tsx|route\.ts)$/, "")
    .split("/")
    .filter((p) => p && !/^(\(.*\)|@.*)$/.test(p))
    .join("/");

/** The pages kept (rule 12; PRD-55): Today, Come judge, the Library — under /oggi and /[area] —
 *  and the gym session since Q-551 (a), 15 Dec (its save page stays old). */
export const CURRENT = [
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

/** jscpd's report on the app, the core and the kit: each copy and the totals (PRD-53). */
export function copies(root) {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "cpd-"));
  execFileSync(
    path.join(root, "node_modules/.bin/jscpd"),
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
      out,
      "--silent",
    ],
    { cwd: root, stdio: ["ignore", "ignore", "inherit"] },
  );
  const report = JSON.parse(fs.readFileSync(path.join(out, "jscpd-report.json"), "utf8"));
  fs.rmSync(out, { recursive: true, force: true });
  return report;
}
