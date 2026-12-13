/**
 * The words' rename (change 2026-12-13-names-folders, task 3; Q-523 (b)): every identifier holding
 * an Italian word of `words.json` gets its English one, by TypeScript's own rename — by symbol, so a
 * string, a comment or another symbol with the same letters is never touched. A property kept in
 * `keep` (a key stored in his data) is not renamed; a variable shorthand into it keeps the key
 * (`{ stati: preps }`). Pass A (default): names only — variables, functions, types, parameters,
 * imports; pass B (`--props`): keys. Prints each rename; `--write` applies them.
 *
 *   npx tsx scripts/rename/rename.ts [--props] [--write]
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

const root = path.resolve(new URL("../..", import.meta.url).pathname);
const map = JSON.parse(
  readFileSync(path.join(root, "scripts/rename/words.json"), "utf8"),
) as {
  keep: string[];
  words: Record<string, string>;
  alt?: Record<string, string>;
};
const keep = new Set(map.keep);

/** One identifier's English: its pieces (camel, snake, CONSTANT) each mapped, case kept. */
export function english(name: string): string {
  return name.replace(/[A-Z]{2,}(?![a-z])|[A-Z]?[a-zà-ÿ]+/g, (piece) => {
    const to = Object.hasOwn(map.words, piece.toLowerCase())
      ? map.words[piece.toLowerCase()]
      : undefined;
    if (!to) return piece;
    if (piece.length > 1 && piece === piece.toUpperCase())
      return to.replace(/([a-z])([A-Z])/g, "$1_$2").toUpperCase();
    if (piece[0] === piece[0]!.toUpperCase()) return to[0]!.toUpperCase() + to.slice(1);
    return to;
  });
}

const cfg = ts.getParsedCommandLineOfConfigFile(
  path.join(root, "tsconfig.json"),
  {},
  {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic: (d) => {
      throw new Error(String(d.messageText));
    },
  },
)!;
const kitFiles = ts.sys
  .readDirectory(path.join(root, "packages/kit/src"), [".ts", ".tsx"])
  .filter((f) => !f.includes("node_modules"));
const files = [
  ...new Set([...cfg.fileNames.filter((f) => !f.includes("/.next/")), ...kitFiles]),
];
const text = new Map(files.map((f) => [f, readFileSync(f, "utf8")]));
/**
 * Pass B's guard: a key read from a string at run time — a page address (`?mese=`), a form field
 * (`name="cibo"`), a prefix (`"cibo:"`), his export's key names — is never renamed: no type sees
 * those reads. The words met that way, gathered from every string of the code and from the export
 * named by `--export` (every key at any depth).
 */
const inStrings = new Set<string>();
for (const t of text.values())
  for (const m of t.matchAll(/"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'|`([^`]*)`/g)) {
    const str = m[1] ?? m[2] ?? m[3] ?? "";
    if (/^[\p{L}_$][\p{L}\p{N}_$]*$/u.test(str)) inStrings.add(str);
    for (const q of str.matchAll(/[?&]([A-Za-z_]\w*)=|\b([A-Za-z_]\w*):(?=\$\{|$)/g))
      inStrings.add(q[1] ?? q[2]!);
  }
const exportAt = process.argv.find((a) => a.startsWith("--export="))?.slice(9);
if (exportAt) {
  const keys = (o: unknown): void => {
    if (Array.isArray(o)) o.forEach(keys);
    else if (o && typeof o === "object")
      for (const [k, v] of Object.entries(o)) {
        inStrings.add(k);
        keys(v);
      }
  };
  keys(JSON.parse(readFileSync(exportAt, "utf8")));
}
const original = new Map(text);
const version = new Map<string, number>();
const host: ts.LanguageServiceHost = {
  // the kit read as the app's own source, not a library behind node_modules: its names rename too
  getCompilationSettings: () => ({
    ...cfg.options,
    paths: { ...cfg.options.paths, "@lifeos/kit": ["./packages/kit/src/index.ts"] },
  }),
  getScriptFileNames: () => files,
  getScriptVersion: (f) => String(version.get(f) ?? 0),
  getScriptSnapshot: (f) => {
    const t = text.get(f) ?? (ts.sys.fileExists(f) ? ts.sys.readFile(f) : undefined);
    return t === undefined ? undefined : ts.ScriptSnapshot.fromString(t);
  },
  getCurrentDirectory: () => root,
  getDefaultLibFileName: (o) => ts.getDefaultLibFilePath(o),
  fileExists: ts.sys.fileExists,
  readFile: ts.sys.readFile,
  readDirectory: ts.sys.readDirectory,
  directoryExists: ts.sys.directoryExists,
  getDirectories: ts.sys.getDirectories,
};
const ls = ts.createLanguageService(host);
const prefs: ts.UserPreferences = { providePrefixAndSuffixTextForRename: true };
const props = process.argv.includes("--props");

/** A symbol that is a key, not a name: a property, a method, an enum member, a JSX attribute.
 * Its letters may be read from a string at run time (a URL, his data, a generated file), which no
 * type sees — pass A leaves them, pass B (`--props`) takes them group by group, each replayed. */
const KEY =
  ts.SymbolFlags.Property |
  ts.SymbolFlags.Method |
  ts.SymbolFlags.EnumMember |
  ts.SymbolFlags.GetAccessor |
  ts.SymbolFlags.SetAccessor;
const isKey = (sym: ts.Symbol) => (sym.flags & KEY) !== 0;
const isAlias = (sym: ts.Symbol) => (sym.flags & ts.SymbolFlags.Alias) !== 0;

type Edit = { start: number; end: number; text: string };
const collided = new Set<string>();
/** Names the language already holds: a rename into one would hide it in that file. */
const GLOBALS = new Set(
  "Set Map Date Number String Object Array Promise Error Symbol Event Node Element Text Range Record Partial Required Readonly Pick Omit Exclude Extract Function Boolean Math JSON Intl URL Response Request Headers Image Audio Option Window Document File Blob Storage Location History Screen Selection Animation Comment Attr Body Touch Worker Lock Report Plugin Navigator Credential Notification Performance Crypto Cache Clipboard".split(
    " ",
  ),
);
/** A file's code without its strings and comments, where a name can be met. */
const stripped = (t: string) =>
  t
    .replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, '""')
    .replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, "");
/** The deepest node at a position. */
function nodeAt(sf: ts.SourceFile, pos: number): ts.Node {
  let n: ts.Node = sf;
  for (;;) {
    const next = n.getChildren(sf).find((c) => c.getStart(sf) <= pos && pos < c.getEnd());
    if (!next) return n;
    n = next;
  }
}
const ALL =
  ts.SymbolFlags.Value |
  ts.SymbolFlags.Type |
  ts.SymbolFlags.Namespace |
  ts.SymbolFlags.Alias;
const target = (c: ts.TypeChecker, x: ts.Symbol) =>
  x.flags & ts.SymbolFlags.Alias ? c.getAliasedSymbol(x) : x;
function meetsInScope(
  program: ts.Program,
  checker: ts.TypeChecker,
  sym: ts.Symbol,
  to: string,
  spots: { file: string; at: number }[],
): string[] {
  const mine = target(checker, sym);
  const other = (x: ts.Symbol) =>
    x.name === to && x !== sym && target(checker, x) !== mine;
  const hit = new Set<string>();
  for (const { file, at } of spots) {
    const sf = program.getSourceFile(file);
    if (!sf || hit.has(file)) continue;
    if (checker.getSymbolsInScope(nodeAt(sf, at), ALL).some(other)) hit.add(file);
  }
  for (const file of new Set(spots.map((x) => x.file))) {
    const sf = program.getSourceFile(file);
    if (!sf || hit.has(file)) continue;
    const visit = (n: ts.Node): void => {
      if (hit.has(file)) return;
      if (ts.isIdentifier(n) && n.text === to) {
        const used = checker.getSymbolAtLocation(n);
        const isKeyUse = ts.isPropertyAccessExpression(n.parent) && n.parent.name === n;
        if (
          used &&
          !isKeyUse &&
          other(used) &&
          checker
            .getSymbolsInScope(n, ALL)
            .some((x) => x === sym || target(checker, x) === mine)
        )
          hit.add(file);
      }
      ts.forEachChild(n, visit);
    };
    visit(sf);
  }
  return [...hit];
}
/** A symbol's English: the second word of `alt` where the first met a name (by its declaring file
 * and name, or its name alone), else `english`. */
function toOf(checker: ts.TypeChecker, sym: ts.Symbol, name: string): string {
  const decl = target(checker, sym).declarations?.[0];
  const file = decl ? path.relative(root, decl.getSourceFile().fileName) : "";
  return map.alt?.[`${file}|${name}`] ?? map.alt?.[name] ?? english(name);
}
/** A key's clash: its own object, type, interface or class already has a member called `to`. */
function siblingNamed(sym: ts.Symbol, to: string): string[] {
  const hit: string[] = [];
  for (const d of sym.declarations ?? []) {
    const owner = d.parent;
    const members: readonly ts.Node[] = ts.isObjectLiteralExpression(owner)
      ? owner.properties
      : ts.isTypeLiteralNode(owner) ||
          ts.isInterfaceDeclaration(owner) ||
          ts.isClassLike(owner)
        ? owner.members
        : ts.isJsxAttributes(owner)
          ? owner.properties
          : [];
    if (members.some((m) => (m as { name?: ts.Node }).name?.getText() === to))
      hit.push(path.relative(root, d.getSourceFile().fileName));
  }
  return hit;
}
/** An object read by a value at run time — typed with a string index (`Record<string, …>`), or
 * held by a variable that is ever read as `table[x]` — keeps its keys: the value is data. */
const indexed = new Set<string>();
for (const t of text.values())
  for (const m of stripped(t).matchAll(/([A-Za-z_$][\w$]*)\[(?!\s*["'`\d\]])/g))
    indexed.add(m[1]!);
function lookupTable(checker: ts.TypeChecker, sym: ts.Symbol): boolean {
  return (sym.declarations ?? []).some((d) => {
    const owner = d.parent;
    if (!ts.isObjectLiteralExpression(owner)) return false;
    const ctx = checker.getContextualType(owner);
    if (ctx && checker.getIndexInfoOfType(ctx, ts.IndexKind.String)) return true;
    let up: ts.Node = owner;
    while (
      ts.isAsExpression(up.parent) ||
      ts.isSatisfiesExpression(up.parent) ||
      ts.isParenthesizedExpression(up.parent)
    )
      up = up.parent;
    const holder = up.parent;
    return (
      ts.isVariableDeclaration(holder) &&
      ts.isIdentifier(holder.name) &&
      indexed.has(holder.name.text)
    );
  });
}
const log: string[] = [];
let refused = 0;
let symbols = 0;

/**
 * One round: each symbol whose name holds an Italian word, renamed everywhere TypeScript finds
 * it. Round 1 takes the declarations only — an import becomes `English as Italiano`, still right;
 * later rounds take the aliases too. A symbol whose places meet another's (two edits on one spot)
 * waits for the next round, so no spot gets two texts.
 */
function round(n: number): number {
  const program = ls.getProgram()!;
  const checker = program.getTypeChecker();
  const claimed = new Map<string, Map<number, Edit>>();
  const seen = new Set<ts.Symbol>();
  for (const file of files) {
    const sf = program.getSourceFile(file);
    if (!sf) continue;
    const visit = (node: ts.Node): void => {
      if (ts.isIdentifier(node) || ts.isPrivateIdentifier(node)) {
        const name = node.text;
        const first = english(name);
        const sym = first !== name ? checker.getSymbolAtLocation(node) : undefined;
        const to = sym ? toOf(checker, sym, name) : first;
        const wanted =
          sym &&
          !seen.has(sym) &&
          (props ? isKey(sym) && !keep.has(name) : !isKey(sym)) &&
          (n > 1 || !isAlias(sym));
        // an alias follows its original: renamed only once the original bears the English name
        const follows =
          !sym || !isAlias(sym) || checker.getAliasedSymbol(sym).name === to;
        if (sym && wanted && props && inStrings.has(name)) {
          seen.add(sym);
          collided.add(
            `${name} -> ${to}: read from a string (an address, a form, a prefix, the export)`,
          );
        } else if (sym && wanted && follows && GLOBALS.has(to)) {
          collided.add(`${name} -> ${to}: a global name`);
        } else if (sym && wanted && follows) {
          seen.add(sym);
          const at = node.getStart(sf);
          const locs = ls.getRenameInfo(file, at, prefs).canRename
            ? ls.findRenameLocations(file, at, false, false, prefs)
            : undefined;
          if (!locs) {
            refused++;
            log.push(`refused ${path.relative(root, file)}: ${name}`);
          } else {
            const mine = locs.map((l) => ({
              file: l.fileName,
              edit: {
                start: l.textSpan.start,
                end: l.textSpan.start + l.textSpan.length,
                text: (l.prefixText ?? "") + to + (l.suffixText ?? ""),
              },
            }));
            // a generated file is rebuilt from its source: never edited here (memory
            // generated-files-edit-the-source)
            if (mine.some(({ file: f }) => /\.generated\.ts$/.test(f))) {
              collided.add(`${name} -> ${to}: a spot in a generated file`);
              return;
            }
            if (props && lookupTable(checker, sym)) {
              collided.add(`${name} -> ${to}: a key of a lookup table (read by a value)`);
              return;
            }
            const quoted = mine.some(({ file: f, edit }) =>
              /["'`]/.test((text.get(f) ?? "")[edit.start] ?? ""),
            );
            if (quoted) {
              collided.add(`${name} -> ${to}: a spot inside a string`);
              return;
            }
            const clash = mine.some(({ file: f, edit }) => {
              const other = claimed.get(f)?.get(edit.start);
              return other && other.text !== edit.text;
            });
            // two names would meet: at a renamed spot another symbol called `to` is in scope, or at a
            // use of another `to` this symbol is in scope (it would hide it). Asked of TypeScript's
            // scopes, not of the file's text: an alias of an English original meets nothing.
            const meets = props
              ? siblingNamed(sym, to)
              : meetsInScope(
                  program,
                  checker,
                  sym,
                  to,
                  mine.map((m) => ({ file: m.file, at: m.edit.start })),
                );
            if (meets.length && !clash) {
              collided.add(
                `${name} -> ${to}: ${meets.map((f) => path.relative(root, f)).join(", ")}`,
              );
            } else if (!clash) {
              for (const { file: f, edit } of mine) {
                const m = claimed.get(f) ?? new Map<number, Edit>();
                m.set(edit.start, edit);
                claimed.set(f, m);
              }
              symbols++;
              log.push(`round ${n}: ${name} -> ${to} (${locs.length})`);
            }
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }
  let places = 0;
  for (const [file, m] of claimed) {
    const list = [...m.values()].sort((a, b) => b.start - a.start);
    let t = text.get(file) ?? readFileSync(file, "utf8");
    for (const e of list) t = t.slice(0, e.start) + e.text + t.slice(e.end);
    text.set(file, t);
    version.set(file, (version.get(file) ?? 0) + 1);
    places += list.length;
  }
  return places;
}

let total = 0;
for (let n = 1; n <= 6; n++) {
  const places = round(n);
  total += places;
  if (!places && n > 1) break;
}
// an alias renamed to its own name: `{ Score }` -> `{ Score }`
let files_changed = 0;
for (const [file, t] of text) {
  const clean = t.replace(/\b(import|export)(\s+type)?\s*\{[^}]*\}/g, (braces) =>
    braces.replace(/\b([A-Za-z_$][\w$]*) as \1\b/g, "$1"),
  );
  text.set(file, clean);
  if (clean !== original.get(file)) {
    files_changed++;
    if (process.argv.includes("--write")) writeFileSync(file, clean);
  }
}
console.log(log.join("\n"));
console.log([...collided].map((c) => "collides " + c).join("\n"));
console.log(
  `${symbols} symbols, ${total} places in ${files_changed} files, ${refused} refused, ${collided.size} collide${process.argv.includes("--write") ? " — written" : " (dry run)"}`,
);
