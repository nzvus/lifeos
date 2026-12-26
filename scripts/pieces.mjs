#!/usr/bin/env node
// «Which piece does this job today?» (W-220, W-207): the index of what the app already has, read from
// the code at each call, so it is never stale: the kit's pieces, the components of the screens, what
// `core` exports. Each with its job (the first sentence written over it), what a finger does on it,
// how many files use it, and what replaced it. Asked in English or Italian.
// usage: node scripts/pieces.mjs <words of the job> [--all] [--n 12]
//        --kind Thing|Fact|Choice|Key|Add|Time|Frame|hook   only that kind, what leaves apart: twice as sure
//        node scripts/pieces.mjs --name <Name>        one piece, whole: its text, props, users
//        node scripts/pieces.mjs --json               every row
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";
import { parse, relTo, walk } from "./source.mjs";

const HERE = path.resolve(import.meta.dirname, "..");
/** The map's table of kinds, while its change is open and once it is archived. */
const MAPS = ["", "archive/"].map(
  (d) => `docs/spec/changes/${d}2026-12-26-front-map/pieces.tsv`,
);
const AREAS = [
  ["kit", "packages/kit/src"],
  ["screen", "shells/web/src/features"],
  ["core", "packages/core/src"],
  // before 13 Dec the app was at the root: an old commit is asked too
  ["screen", "src/features"],
  ["core", "src/core"],
];

/** The user's words and the code's, one idea a line; a word asked brings its line. */
const SAME = [
  "tap tocca toccare tocchi tapped touch press premi",
  "hold held long tieni tenere premuto pressione",
  "swipe slide sideways scorri scorrere fila row riga righe",
  "open opens grow grows expand unfold apre aprire estende espande allarga ingrandisce",
  "shut close closed fold chiude chiudere chiuso",
  "add plus new make create aggiungi aggiungere piu nuova nuovo crea creare",
  "search find cerca cercare trova ricerca",
  "choice choose pick option options scelta scegli scegliere scelte",
  "edit change typed type modifica modificare cambia cambiare scrivi",
  "delete remove bin togli elimina eliminare cancella cestino",
  "undo annulla back",
  "done tick confirm fatto conferma spunta",
  "advice advise hint explain explained explains why information info text consiglio consigli perche spiega spiegazione informativa nota note",
  "source origin origine provenienza fonte from where",
  "score verdict judged voto punteggio",
  "number value amount quantity numero valore quantita dato fact",
  "weight grams peso grammi",
  "chart graph line trend history grafico andamento storico",
  "calendar days week month date calendario giorni settimana mese",
  "hour time clock ora orario orologio",
  "food ingredient ingredients cibo cibi ingrediente ingredienti alimento",
  "meal recipe recipes pasto pasti ricetta ricette",
  "brand pack product marca marche confezione prodotto",
  "routine workout scheda schede programma",
  "exercise esercizio esercizi",
  "session gym training sessione palestra allenamento",
  "micro micros vitamin vitamins mineral minerals nutrient nutrients vitamina vitamine minerali nutriente",
  "macro macros protein carbs fat proteine carboidrati grassi",
  "water drink hydration acqua bere idratazione",
  "price cost money prezzo costo soldi spesa",
  "message toast messaggio avviso",
  "library list lista elenco",
  "tile tiles card box tessera casella scheda",
  "planned plan repeat previsto previsti piano ripeti pianifica pianificazione",
  "goal target obiettivo obiettivi",
  "sleep sonno night",
  "favourite preferito preferiti",
  "unknown missing empty vuoto manca",
  "estimate rough stima stime",
  "image picture drawing icon disegno icona",
];
const STOP = new Set(
  "a an and are as at be by for from in into is it its of on one or same that the this to when with where which what every each any his her he not no un una uno il lo la le gli i di del della dei delle da dal in con su per che e o si non come cosa quando dove".split(
    " ",
  ),
);
export const fold = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
const stem = (w) => (w.length > 4 ? w.replace(/(ing|ed|es|s)$/, "") : w);
/** A text's words: «AddTile» is «add tile», small words out, plurals as one. */
export const wordsOf = (s) =>
  fold(s.replace(/([a-z0-9])([A-Z])/g, "$1 $2"))
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map(stem);
const kin = new Map();
for (const line of SAME) {
  const ws = line.split(" ").map(stem);
  for (const w of ws) kin.set(w, new Set([...(kin.get(w) ?? []), ...ws]));
}

/** A comment's own words: stars and slashes out, one line. */
const plain = (c) =>
  c
    .replace(/^\/\*\*?|\*\/$/g, "")
    .split("\n")
    .map((l) => l.replace(/^\s*(\*|\/\/)\s?/, ""))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
/** The job: the first sentence, without the ids and dates in brackets. */
const jobOf = (doc) =>
  doc
    .replace(/\((?:[^()]|\([^()]*\))*\)/g, "")
    .replace(/\s+/g, " ")
    .replace(/\s+([:;,.])/g, "$1")
    .split(/(?<=[.;])\s/)[0]
    .slice(0, 170);

const HAND = [
  ["tap", /\bon(Click|Tap|Pick|Open|Choose|Select)\b/],
  ["hold", /\b(onHold|useHold\w*|holdHandlers|hold)\b/],
  ["swipe", /\b(useSwipe\w*|useSlide|SwipeRow|onSwipe)\b/],
  ["edit", /\b(onSave|MeasureNumber|useValueEdit|editable|onEdit|onChange)\b/],
  ["grows", /\b(useOpenMove|aria-expanded|setOpen|useLevel\w*)\b/],
];

/** Each drawing file's kind and what becomes of it: the map's table (2026-12-26-front-map). */
function kindsOf(root) {
  const f = MAPS.map((m) => path.join(root, m)).find((m) => fs.existsSync(m));
  const rows = f ? fs.readFileSync(f, "utf8").split("\n").slice(1) : [];
  return new Map(
    rows
      .map((l) => l.split("\t"))
      .map(([file, kind, fate]) => [
        path.basename(file),
        { kind, leaves: fate === "goes" },
      ]),
  );
}

/** Every named thing of the code with its job. `root`: a checkout. */
export function index(root = HERE) {
  const rel = relTo(root);
  const rows = [];
  const uses = new Map();
  const kinds = kindsOf(root);
  const list = path.join(root, "scripts/replaced.json");
  const replaced = new Map(
    (fs.existsSync(list) ? JSON.parse(fs.readFileSync(list, "utf8")).pieces : []).map(
      (p) => [p.file, p.by],
    ),
  );
  for (const [area, dir] of AREAS)
    for (const f of walk(path.join(root, dir))) {
      if (!/\.tsx?$/.test(f) || /\.(test|d)\.tsx?$|\.generated\./.test(f)) continue;
      const text = fs.readFileSync(f, "utf8");
      for (const w of new Set(text.match(/\b[A-Za-z]\w{2,}\b/g)))
        uses.set(w, (uses.get(w) ?? 0) + 1);
      const sf = parse(f);
      const head = /^\s*(?:"use \w+";\s*)?\/\*\*?[\s\S]*?\*\//.exec(text)?.[0] ?? "";
      const headDoc = plain(head.replace(/^\s*"use \w+";\s*/, ""));
      let first = true;
      for (const s of sf.statements) {
        if (!s.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) continue;
        const names = ts.isFunctionDeclaration(s)
          ? [s.name?.text]
          : ts.isVariableStatement(s)
            ? s.declarationList.declarations.map((d) => d.name.getText(sf))
            : [];
        for (const name of names.filter(Boolean)) {
          const piece = /^[A-Z][a-z]/.test(name) && f.endsWith("x");
          if (area !== "core" && !piece && !/^use[A-Z]/.test(name)) continue;
          if (
            area === "core" &&
            !ts.isFunctionDeclaration(s) &&
            !/=>/.test(s.getText(sf).slice(0, 400))
          )
            continue;
          const own = (ts.getLeadingCommentRanges(text, s.getFullStart()) ?? [])
            .map((r) => text.slice(r.pos, r.end))
            .filter((c) => c !== head.trim())
            .map(plain)
            .join(" ");
          const doc = own || (first || path.basename(f).startsWith(name) ? headDoc : "");
          first = false;
          const body = s.getText(sf);
          rows.push({
            name,
            area,
            piece,
            file: rel(f),
            line: sf.getLineAndCharacterOfPosition(s.getStart(sf)).line + 1,
            job: jobOf(doc),
            doc: own ? own + " " + headDoc : doc,
            hand: HAND.filter(([, re]) => re.test(body)).map(([w]) => w),
            ...(/^use[A-Z]/.test(name) ? { kind: "hook" } : kinds.get(path.basename(f))),
            gone: replaced.get(rel(f)) ?? null,
          });
        }
      }
    }
  for (const r of rows) r.uses = Math.max(0, (uses.get(r.name) ?? 1) - 1);
  return rows;
}

/** The rows that answer, best first: a word of the name counts most, then the job, then the rest. */
export function ask(rows, question, kind = null) {
  // a piece newer than the map has no kind yet: it answers for every kind
  const of = kind?.toLowerCase();
  if (of) rows = rows.filter((r) => !r.leaves && (!r.kind || r.kind === of));
  const asked = [...new Set(wordsOf(question))];
  const sets = rows.map((r) => ({
    r,
    name: new Set(wordsOf(r.name)),
    job: new Set(wordsOf(r.job)),
    doc: new Set(wordsOf(r.doc)),
  }));
  const has = (set, w) =>
    set.has(w) ? 1 : [...(kin.get(w) ?? [])].some((k) => set.has(k)) ? 0.7 : 0;
  const rare = new Map(
    asked.map((w) => {
      const n = sets.filter((s) => has(s.doc, w) || has(s.name, w)).length;
      return [w, Math.log(1 + rows.length / (1 + n))];
    }),
  );
  return sets
    .map(({ r, name, job, doc }) => {
      let hits = 0;
      let score = 0;
      for (const w of asked) {
        const v = Math.max(3 * has(name, w), 2 * has(job, w), has(doc, w));
        if (v) hits++;
        score += v * rare.get(w);
      }
      const near = r.area === "kit" ? 1.3 : r.piece ? 1.1 : 0.8;
      return {
        ...r,
        hits,
        score: score * near * (0.5 + hits / (2 * asked.length)) * (r.gone ? 0.6 : 1),
      };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || (a.name < b.name ? -1 : 1));
}

const line = (r) =>
  `${r.name}  [${r.area}${r.kind ? ", " + r.kind : ""}${r.leaves ? ", leaves" : ""}] ${r.file}:${r.line} · ${r.uses} files${r.hand.length ? " · " + r.hand.join(" ") : ""}` +
  `${r.gone ? ` · REPLACED by ${r.gone}` : ""}\n    ${r.job || "(nothing written over it)"}`;

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const args = process.argv.slice(2);
  const take = (n) => {
    const i = args.indexOf(n);
    return i < 0 ? null : args.splice(i, 2)[1];
  };
  const n = Number(take("--n") ?? 12);
  const name = take("--name");
  const kind = take("--kind");
  const all = args.includes("--all");
  const rows = index();
  if (args.includes("--json")) console.log(JSON.stringify(rows));
  else if (name)
    for (const r of rows.filter((x) => fold(x.name) === fold(name)))
      console.log(line(r) + "\n    " + r.doc + "\n");
  else {
    const q = args.filter((a) => !a.startsWith("--")).join(" ");
    if (!q) {
      console.error("usage: node scripts/pieces.mjs <words of the job>");
      process.exit(2);
    }
    const found = ask(rows, q, kind).filter((r) => all || r.area !== "core");
    const core = ask(rows, q).filter((r) => r.area === "core");
    for (const r of found.slice(0, n)) console.log(line(r));
    if (!all && !kind && core.length) {
      console.log("— in core:");
      for (const r of core.slice(0, 4)) console.log(line(r));
    }
  }
}
