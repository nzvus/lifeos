#!/usr/bin/env node
// No current page opens an old form (W-42, Q-178 (a), PAT-60, PAT-100): what is made or changed is
// made in place. From each current page (PRD-55; `features/shell/current.ts`) it follows every
// import, and in each file reached it looks for
//   link  a string holding an old form's address: /aggiungi…, /voce…, …/nuovo, …/componi
//   form  an import of a file that draws one (FORMS); it is not followed further
// Comments and import paths are not read. What is left is in ALLOWED, each with why it stays; one
// no longer there must be taken off, so the list only shrinks.
// Not seen: an address put together so that neither end shows in one string.
// usage: node scripts/old-forms.mjs [root]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const WEB = "shells/web/src";
const APP = WEB + "/app/(app)";
/** The current pages, and the layout around them. */
export const PAGES = [
  APP + "/layout.tsx",
  APP + "/oggi/[[...day]]/page.tsx",
  APP + "/oggi/elenco/page.tsx",
  APP + "/[area]/elenco/page.tsx",
  APP + "/oggi/andamento/come-valutiamo/page.tsx",
  APP + "/[area]/sessione/[id]/page.tsx",
  APP + "/palestra/page.tsx",
];
const THING = APP + "/[area]/[type]/[id]";
/** The files that draw an old form, and the map from a type to its own. */
export const FORMS = [
  THING + "/new-forms.tsx",
  WEB + "/features/account/TrackerForm.tsx",
  WEB + "/features/day/EntrySheet.tsx",
  WEB + "/features/food/Composer.tsx",
  WEB + "/features/food/IntakeForm.tsx",
  WEB + "/features/library/FoodForm.tsx",
  WEB + "/features/library/RouteForm.tsx",
  WEB + "/features/objects/NewObjectForm.tsx",
  WEB + "/features/plan/BlockComposer.tsx",
  WEB + "/features/plan/CycleComposer.tsx",
  WEB + "/features/training/RoutineComposer.tsx",
];
const LIBRARY = WEB + "/features/library/Library.tsx";
const DATA = APP + "/oggi/elenco/library-data.ts";
const FROM =
  "where «Parti da…» would open its type's form: no row of the Library offers that verb";
/** What stays, by file and by the text found: why. */
export const ALLOWED = {
  [LIBRARY]: {
    "/aggiungi/assunzione":
      "an assunzione needs a dose, and no box edits its dose's name, unit or compounds: the user's choice (W-42)",
  },
  [WEB + "/features/library/RouteShelf.tsx"]: {
    "/corpo/percorso/nuovo":
      "a percorso's Maps link is typed only there, no box edits it: the user's choice (W-42)",
  },
  [APP + "/[area]/elenco/shelves.tsx"]: {
    "/corpo/scheda/nuovo":
      "a scheda is its exercises in order, put together only there (`features/training`)",
  },
  [WEB + "/features/progress/quality.ts"]: {
    "/voce/":
      "«Con quali dati» opens a voce that looks wrong; its doors wait for Andamento (decided 13 Dec)",
  },
  [DATA]: {
    "/nuovo": FROM,
    [THING + "/new-forms.tsx"]: "read for each type's `from` only; no form is drawn",
  },
};

const ADDRESS = /^\/(aggiungi|voce)(?=$|[/?#])|\/(nuovo|componi)(?=$|[/?#])/;
const isFile = (f) => fs.existsSync(f) && fs.statSync(f).isFile();

/** Every old address and old form the current pages reach: `{ file, what }`, and the files read. */
export function oldForms(root, { pages = PAGES, forms = FORMS } = {}) {
  const resolve = (from, spec) => {
    const to = spec.startsWith("@/")
      ? path.join(WEB, spec.slice(2))
      : spec.startsWith("@lifeos/core")
        ? path.join("packages/core/src", spec.slice("@lifeos/core".length))
        : spec.startsWith("@lifeos/app")
          ? path.join("packages/app/src", spec.slice("@lifeos/app".length))
          : spec.startsWith(".")
            ? path.join(path.dirname(from), spec)
            : null;
    if (to === null) return null;
    return (
      [to, to + ".ts", to + ".tsx", to + "/index.ts", to + "/index.tsx"].find((f) =>
        isFile(path.join(root, f)),
      ) ?? null
    );
  };
  const found = [];
  const seen = new Set();
  const queue = [...pages];
  while (queue.length) {
    const file = queue.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    const tree = ts.createSourceFile(
      file,
      fs.readFileSync(path.join(root, file), "utf8"),
      ts.ScriptTarget.Latest,
      false,
      file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    );
    const follow = (spec) => {
      const to = resolve(file, spec);
      if (!to) return;
      if (forms.includes(to)) found.push({ file, what: to });
      else queue.push(to);
    };
    const visit = (node) => {
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
        // a type alone draws nothing
        const typeOnly = node.importClause?.isTypeOnly || node.isTypeOnly;
        if (node.moduleSpecifier && !typeOnly) follow(node.moduleSpecifier.text);
        return;
      }
      if (
        ts.isCallExpression(node) &&
        node.expression.kind === ts.SyntaxKind.ImportKeyword &&
        ts.isStringLiteralLike(node.arguments[0])
      )
        return follow(node.arguments[0].text);
      if (
        (ts.isStringLiteralLike(node) ||
          node.kind === ts.SyntaxKind.TemplateHead ||
          node.kind === ts.SyntaxKind.TemplateMiddle ||
          node.kind === ts.SyntaxKind.TemplateTail) &&
        ADDRESS.test(node.text)
      )
        found.push({ file, what: node.text });
      ts.forEachChild(node, visit);
    };
    visit(tree);
  }
  return { found, files: seen };
}

/** What is wrong: an old form not allowed, or an allowance nothing needs any more. */
export function judge(found, allowed = ALLOWED) {
  const bad = found
    .filter((x) => !allowed[x.file]?.[x.what])
    .map((x) => `${x.file}: opens the old form ${x.what}`);
  for (const [file, whats] of Object.entries(allowed))
    for (const what of Object.keys(whats))
      if (!found.some((x) => x.file === file && x.what === what))
        bad.push(`${file}: ${what} is gone, take it off ALLOWED`);
  return [...new Set(bad)];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = path.resolve(
    process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), ".."),
  );
  const { found, files } = oldForms(root);
  const bad = judge(found);
  for (const b of bad) console.error("old-forms: " + b);
  console.log(
    `old-forms: ${files.size} files from ${PAGES.length} pages, ${found.length} found, ${bad.length} wrong`,
  );
  process.exit(bad.length ? 1 : 0);
}
