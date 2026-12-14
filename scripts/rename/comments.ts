// The words in comments, in English (change 2026-12-13-names-folders, task 3; his «tutto in
// inglese», Q-523 (b)): in every comment of every tracked .ts/.tsx/.mjs/.js (TypeScript's parser:
// a `//` in a string is not a comment), each Italian domain word of words.json becomes its
// English, «…» (his words, a screen's text) kept whole. In backticks only a name or file the
// passes renamed takes its new name. A comment holding an Italian phrase (a general word or a
// function word outside «» and backticks) is listed for a hand pass, never word-swapped; a
// word that is English too (`sale`, `piano`…) is never swapped. «a» becomes «an» where the new
// word asks; a word before `§` names a document (`stato §22`) and stays. Proof: every file with its comments taken out is byte-equal before and after.
//   tsx scripts/rename/comments.ts [--write] [--list]
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import ts from "typescript";
import { english, map } from "./rename-words";

const ENGLISH_TOO = new Set(
  "fame sale ore pane tempo studio solo sole vista piano dice dove prima crema verde ora".split(
    " ",
  ),
);
const GENERAL = new Set(
  (
    "adesso aggiungono almeno altra altre altri altro anche ancora arrivare basta cosa cose dentro " +
    "diversi dopo fino già insieme manca mangi niente nessun nessuna ogni qualcosa quali quando " +
    "quanto quello questa questi questo resta restano risponde sempre senza servono sopra sotto " +
    "stessa stesso suo tiene tieni tuo tuoi tutti tutto una uno volta volte aggiungi annulla apri " +
    "cambia chiudi conferma crea creane elimina entra finire finisci inizia modifica ordina passa " +
    "passano prendi prova registra riapri rinominare riprova salta salva scorri scrivi segna tocca " +
    "togli toglie torna comprare controllare il gli di del dello della dei degli delle " +
    "nel nello nella nei nelle con che è un allo alla agli alle dal dalla dai sul sulla " +
    "più sono ha hanno questo anzi poi cioè"
  ).split(" "),
);
const write = process.argv.includes("--write");
const list = process.argv.includes("--list");

// the code's names now, and the names the passes replaced (old -> new)
const files = execFileSync(
  "git",
  ["ls-files", "*.ts", "*.tsx", "*.mjs", "*.js", "*.cjs"],
  {
    encoding: "utf8",
  },
)
  .split("\n")
  .filter((f) => f && !f.startsWith("scripts/rename/") && !f.includes(".generated."));
const moved = new Map(
  readFileSync("scripts/rename/files.tsv", "utf8")
    .split("\n")
    .filter(Boolean)
    .map(
      (l) =>
        l.split("\t").map((p) =>
          p
            .split("/")
            .at(-1)!
            .replace(/\.[^.]*$/, ""),
        ) as [string, string],
    ),
);
const idents = new Set<string>();
for (const f of files)
  for (const m of readFileSync(f, "utf8").matchAll(/[A-Za-z_$][\w$]*/g)) idents.add(m[0]);
const alt = map.alt ?? {};
const toName = (w: string): string | undefined => {
  // a backticked name or file the passes renamed: its new name, if the new one is in the code
  // and the old one no longer is
  const stem = w.replace(/\.(tsx?|mjs|js)$/, "");
  if (moved.has(stem)) return w.replace(stem, moved.get(stem)!);
  if (!/^[A-Za-z_$][\w$]*$/.test(w) || idents.has(w)) return undefined;
  const to = alt[w] ?? english(w);
  return to !== w && idents.has(to) ? to : undefined;
};
const wordOf = (w: string): string | undefined => {
  const low = w.toLowerCase();
  if (ENGLISH_TOO.has(low) || GENERAL.has(low) || !Object.hasOwn(map.words, low))
    return undefined;
  const to = map.words[low]!;
  if (w === w.toUpperCase() && w.length > 1) return to.toUpperCase();
  return w[0] === w[0]!.toUpperCase() ? to[0]!.toUpperCase() + to.slice(1) : to;
};

let trigger = "";
/** One comment's new text, or null when it holds an Italian phrase (left for a hand pass). */
function englishComment(c: string): string | null {
  // the parts outside «…» and `…`
  // a quote that runs over two comment lines: the text before a lone «»» and after a lone «««
  // is his too; so is a phrase in "double quotes"
  const parts = c.split(/(^[^«»]*»|«[^»]*$|«[^»]*»|`[^`\n]*`|"[^"\n]*")/);
  for (let i = 0; i < parts.length; i += 2)
    for (const w of parts[i]!.match(/[A-Za-zà-ÿ]+/g) ?? [])
      // a word in capitals is a name (CREA, the institute), never a phrase
      if (
        GENERAL.has(w.toLowerCase()) &&
        w !== w.toUpperCase() &&
        !/^(a|an|il|di|con|per|come|ma)$/i.test(w)
      ) {
        trigger = w;
        return null;
      }
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i]!;
    if (i % 2 === 1) {
      if (p.startsWith("`")) {
        const inner = p.slice(1, -1);
        const to = toName(inner);
        if (to) parts[i] = "`" + to + "`";
      }
      continue;
    }
    // a word the pass puts in is marked, so «a» / «an» is fixed only before it
    parts[i] = p.replace(/(?<![\w$`.\/-])([A-Za-zà-ÿ]+)(?![\w$`\/(-]|\.\w| §)/g, (w) => {
      const to = wordOf(w);
      return to ? "\u0001" + to : w;
    });
  }
  // «a» / «an» before a word the pass put in, by its first sound (a «u» read «you» is a consonant)
  const vowel = (w: string) =>
    /^[aeio]/i.test(w) || (/^u/i.test(w) && !/^u(s|ni|ti|ri|ro|ra)/i.test(w));
  return parts
    .join("")
    .replace(
      /\b([Aa])n? \u0001(\S+)/g,
      (_, a, w) => `${a}${vowel(w) ? "n" : ""} \u0001${w}`,
    )
    .replace(/\u0001/g, "");
}

/** Every comment of a file, by the parser: the trivia before and after each token (JSX text is
 * not trivia). */
function commentsOf(f: string, src: string): { start: number; end: number }[] {
  const kind = f.endsWith(".tsx")
    ? ts.ScriptKind.TSX
    : f.endsWith(".ts")
      ? ts.ScriptKind.TS
      : ts.ScriptKind.JS;
  const sf = ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true, kind);
  const at = new Map<number, number>();
  const take = (r: ts.CommentRange[] | undefined) =>
    r?.forEach((c) => at.set(c.pos, c.end));
  const visit = (n: ts.Node): void => {
    if (n.kind !== ts.SyntaxKind.JsxText) {
      take(ts.getLeadingCommentRanges(src, n.pos));
      take(ts.getTrailingCommentRanges(src, n.end));
    }
    n.getChildren(sf).forEach(visit);
  };
  visit(sf);
  return [...at]
    .map(([start, end]) => ({ start, end }))
    .sort((a, b) => a.start - b.start);
}
let comments = 0;
let changedComments = 0;
let held = 0;
const heldList: string[] = [];
let changedFiles = 0;
for (const f of files) {
  const src = readFileSync(f, "utf8");
  const spans = commentsOf(f, src);
  let out = src;
  for (const s of [...spans].reverse()) {
    const c = src.slice(s.start, s.end);
    comments++;
    const to = englishComment(c);
    if (to === null) {
      held++;
      heldList.push(
        `[${trigger}] ${f}:${src.slice(0, s.start).split("\n").length}: ${c.replace(/\s+/g, " ").slice(0, 160)}`,
      );
    } else if (to !== c) {
      changedComments++;
      out = out.slice(0, s.start) + to + out.slice(s.end);
    }
  }
  if (out !== src) {
    changedFiles++;
    // the proof: the code with its comments taken out is byte-equal
    const bare = (t: string) => {
      let r = "";
      let from = 0;
      for (const c of commentsOf(f, t)) {
        r += t.slice(from, c.start);
        from = c.end;
      }
      return r + t.slice(from);
    };
    if (bare(out) !== bare(src)) throw new Error(`${f}: a change outside comments`);
    if (write) writeFileSync(f, out);
  }
}
// --proof: every file the working tree changed, against HEAD, its comments taken out: byte-equal
if (process.argv.includes("--proof")) {
  const changedNow = execFileSync("git", ["diff", "--name-only"], { encoding: "utf8" })
    .split("\n")
    .filter((f) => /\.(tsx?|mjs|js|cjs)$/.test(f) && !f.startsWith("scripts/rename/"));
  const strip = (f: string, t: string) => {
    let r = "";
    let from = 0;
    for (const c of commentsOf(f, t)) {
      r += t.slice(from, c.start);
      from = c.end;
    }
    return r + t.slice(from);
  };
  const bad = changedNow.filter(
    (f) =>
      strip(f, execFileSync("git", ["show", "HEAD:" + f], { encoding: "utf8" })) !==
      strip(f, readFileSync(f, "utf8")),
  );
  console.log(
    `proof: ${changedNow.length} files changed against HEAD, ${bad.length} with a change outside comments ${bad.join(" ")}`,
  );
  if (bad.length) process.exit(1);
}
if (list) console.log(heldList.join("\n"));
console.log(
  `${comments} comments: ${changedComments} changed in ${changedFiles} files, ${held} held (an Italian phrase)${write ? " — written" : " (dry run)"}; code outside comments byte-equal`,
);
