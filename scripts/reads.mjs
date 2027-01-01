#!/usr/bin/env node
// The read door's inventory (change 2026-12-19-read-door; the rethink's step 5, MOD-56): every
// exported function named `read…` in the code (tests left out), one row each, with
//  - its file and line, and the parameters it takes (what a request to it names);
//  - the tables its body names (identifiers imported from `db/schema`) and the statements written
//    in its body (`.select(`, `.selectDistinct(`, `.execute(`, `query.x.findMany/findFirst(`) —
//    written, not run: a loop or a Promise.all is not unrolled, a statement in a helper it calls
//    is the helper's;
//  - the other `read…` it calls (a read that composes reads), and its callers: the files that
//    name it outside tests, the tests that do, and whether a current page (rule 12, the list of
//    `inventory.mjs`) reaches a calling file through the imports;
//  - its group, by hand (`GROUP` below; the script fails on a function with no row there, or a
//    row with no function), so the counts are the code's and only the reading is Claude's.
// usage: node scripts/reads.mjs [out.tsv]   (prints the counts; writes every row to out.tsv)
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const ROOT = path.resolve(import.meta.dirname, "..");
const DIRS = {
  "@/": "shells/web/src",
  "@lifeos/core/": "packages/core/src",
  "@lifeos/app/": "packages/app/src",
  "@lifeos/kit/": "packages/kit/src",
};
const SRC = Object.values(DIRS).map((d) => path.join(ROOT, d));
const rel = (f) => path.relative(ROOT, f).replaceAll(path.sep, "/");
const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const f = path.join(dir, e.name);
    return e.isDirectory() ? (e.name === "node_modules" ? [] : walk(f)) : [f];
  });
const isTs = (f) => /\.(ts|tsx|mts)$/.test(f) && !f.endsWith(".d.ts");
const isTest = (f) => /\.test\.(ts|tsx)$|\/e2e\//.test(f);
const files = SRC.flatMap(walk).filter(isTs);

const resolve = (from, spec) => {
  let base = null;
  if (spec === "@lifeos/kit") base = path.join(ROOT, DIRS["@lifeos/kit/"], "index");
  for (const [p, d] of Object.entries(DIRS))
    if (!base && spec.startsWith(p)) base = path.join(ROOT, d, spec.slice(p.length));
  if (!base && spec.startsWith(".")) base = path.resolve(path.dirname(from), spec);
  if (!base) return null;
  for (const c of [
    base,
    base + ".ts",
    base + ".tsx",
    base + "/index.ts",
    base + "/index.tsx",
  ])
    if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
  return null;
};
const parse = (f) =>
  ts.createSourceFile(
    f,
    fs.readFileSync(f, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    f.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
const src = new Map(files.map((f) => [f, parse(f)]));
const isExported = (n) =>
  (ts.getCombinedModifierFlags(n) & ts.ModifierFlags.Export) !== 0;
const READ = /^read[A-Z]/;

// 1. The functions: `export (async) function readX` and `export const readX = (…) =>`.
const fns = new Map(); // key file#name → row
const key = (f, n) => `${rel(f)}#${n}`;
for (const [f, sf] of src) {
  if (isTest(f)) continue;
  for (const s of sf.statements) {
    let name = null,
      node = null;
    if (ts.isFunctionDeclaration(s) && s.name && isExported(s) && s.body) {
      name = s.name.text;
      node = s;
    } else if (ts.isVariableStatement(s) && isExported(s))
      for (const d of s.declarationList.declarations)
        if (
          ts.isIdentifier(d.name) &&
          d.initializer &&
          (ts.isArrowFunction(d.initializer) || ts.isFunctionExpression(d.initializer))
        ) {
          name = d.name.text;
          node = d.initializer;
        }
    if (!name || !READ.test(name)) continue;
    const params = node.parameters.map((p) => p.name.getText(sf)).join(", ");
    fns.set(key(f, name), {
      name,
      file: f,
      line: sf.getLineAndCharacterOfPosition(s.getStart(sf)).line + 1,
      lines:
        sf.getLineAndCharacterOfPosition(s.getEnd()).line -
        sf.getLineAndCharacterOfPosition(s.getStart(sf)).line +
        1,
      params,
      node,
      tables: new Set(),
      statements: 0,
      composes: new Set(),
      callers: new Set(),
      tests: new Set(),
    });
  }
}

// 2. Each file's imports: local name → the function's key (re-exports through an index followed once).
const reexports = new Map(); // file → Map(name → resolved file)
for (const [f, sf] of src)
  for (const s of sf.statements)
    if (ts.isExportDeclaration(s) && s.moduleSpecifier) {
      const to = resolve(f, s.moduleSpecifier.text);
      if (!to) continue;
      const m = reexports.get(f) ?? new Map();
      if (s.exportClause && ts.isNamedExports(s.exportClause))
        for (const e of s.exportClause.elements)
          m.set(e.name.text, [to, (e.propertyName ?? e.name).text]);
      else m.set("*" + to, [to, "*"]);
      reexports.set(f, m);
    }
const owner = (file, name, depth = 0) => {
  if (fns.has(key(file, name))) return key(file, name);
  if (depth > 3) return null;
  const m = reexports.get(file);
  if (!m) return null;
  if (m.has(name)) return owner(m.get(name)[0], m.get(name)[1], depth + 1);
  for (const [k, [to]] of m)
    if (k.startsWith("*")) {
      const o = owner(to, name, depth + 1);
      if (o) return o;
    }
  return null;
};
const imports = new Map(); // file → Map(local → fn key)
const schemaNames = new Map(); // file → Set(local names from db/schema)
const deps = new Map(); // file → Set(files it imports)
for (const [f, sf] of src) {
  const m = new Map(),
    schema = new Set(),
    d = new Set();
  for (const s of sf.statements) {
    // a re-export (`export … from`) is an import too: an index reaches what it re-exports
    if (
      ts.isExportDeclaration(s) &&
      s.moduleSpecifier &&
      ts.isStringLiteral(s.moduleSpecifier)
    ) {
      const to = resolve(f, s.moduleSpecifier.text);
      if (to) d.add(to);
    }
    if (!ts.isImportDeclaration(s) || !ts.isStringLiteral(s.moduleSpecifier)) continue;
    const spec = s.moduleSpecifier.text;
    const to = resolve(f, spec);
    if (to) d.add(to);
    const named = s.importClause?.namedBindings;
    if (!named || !ts.isNamedImports(named)) continue;
    for (const e of named.elements) {
      const local = e.name.text,
        remote = (e.propertyName ?? e.name).text;
      if (/db\/schema/.test(spec)) schema.add(local);
      if (to && READ.test(remote)) {
        const o = owner(to, remote);
        if (o) m.set(local, o);
      }
    }
  }
  imports.set(f, m);
  schemaNames.set(f, schema);
  deps.set(f, d);
}

// 3. References: callers, composition, tables and statements.
const enclosingRead = (f, n) => {
  for (let p = n.parent; p; p = p.parent)
    for (const r of fns.values()) if (r.file === f && r.node === p) return r;
  return null;
};
const STMT = new Set(["select", "selectDistinct", "execute", "findMany", "findFirst"]);
for (const [f, sf] of src) {
  const m = imports.get(f);
  const local = [...fns.values()].filter((r) => r.file === f);
  const visit = (n) => {
    if (ts.isIdentifier(n) && !ts.isImportSpecifier(n.parent)) {
      const target =
        m.get(n.text) ?? (local.some((r) => r.name === n.text) ? key(f, n.text) : null);
      const decl =
        (ts.isFunctionDeclaration(n.parent) || ts.isVariableDeclaration(n.parent)) &&
        n.parent.name === n;
      if (target && !decl) {
        const r = fns.get(target);
        const inside = enclosingRead(f, n);
        if (isTest(f)) r.tests.add(rel(f));
        else {
          if (f !== r.file) r.callers.add(f);
          if (inside && inside !== r) inside.composes.add(r.name);
          if (f === r.file && !inside) r.callers.add(f);
        }
      }
      if (!isTest(f) && schemaNames.get(f).has(n.text)) {
        const inside = enclosingRead(f, n);
        if (inside) inside.tables.add(n.text);
      }
    }
    if (
      !isTest(f) &&
      ts.isCallExpression(n) &&
      ts.isPropertyAccessExpression(n.expression) &&
      STMT.has(n.expression.name.text)
    ) {
      const inside = enclosingRead(f, n);
      if (inside) inside.statements += 1;
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
}

// 4. Which pages reach a calling file (the current list of `inventory.mjs`, rule 12).
const CURRENT = [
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
const APP = path.join(ROOT, "shells/web/src/app");
const routeOf = (f) =>
  "/" +
  path
    .relative(APP, f)
    .replaceAll(path.sep, "/")
    .replace(/\/?(page\.tsx|route\.ts)$/, "")
    .split("/")
    .filter((s) => !/^\(.*\)$/.test(s))
    .join("/");
const pages = files.filter((f) => f.startsWith(APP) && /(page\.tsx|route\.ts)$/.test(f));
const closure = (start) => {
  const seen = new Set([start]);
  const todo = [start];
  while (todo.length)
    for (const d of deps.get(todo.pop()) ?? [])
      if (!seen.has(d)) {
        seen.add(d);
        todo.push(d);
      }
  return seen;
};
const reach = new Map(pages.map((p) => [p, closure(p)]));
// The device's worker is a root of its own (it is bundled apart, Q-595 (a)).
const WORKER = path.join(ROOT, "packages/app/src/device/worker.ts");
reach.set(WORKER, closure(WORKER));
const routesOf = (callers) => {
  const out = new Set();
  for (const [p, seen] of reach)
    if ([...callers].some((c) => seen.has(c)))
      out.add(p === WORKER ? "worker" : routeOf(p));
  return out;
};

// 5. The groups, by hand (Claude, 19 Dec; the proposal's «The inventory»). Each row: the group
// and what it answers as type × field × frame. Groups:
//  F  a field of a type over a frame: entries of one or more types, one or more fields, days
//     from…to — already the door's own shape (MOD-56's measure × frame);
//  O  a thing's own rows: a catalog object, a setting, an account row — the frame «own»;
//  C  composes other reads (and may add a frame of its own): a page's or a box's data;
//  N  not a read of his data: a pure helper, the browser's storage, a parser, a file.
const GROUP = {
  readFrom: ["N", "the foods a line reads its values from · pure"],
  readSettingsCounts: ["O", "account · counts of his foods, own kinds, bin · own"],
  readKindTable: [
    "F",
    "one type · every field · days from…to, or one thing (the CSV export)",
  ],
  readKindThings: ["O", "the things one type's entries are about; the CSV export's list"],
  readSetRows: ["F", "sessions · every column of their sets (the CSV export)"],
  readDock: ["O", "settings · the dock's pins · own"],
  readNotTwins: ["O", "settings · pairs marked «not twins» · own"],
  readPlace: ["O", "settings · his city · own"],
  readSettings: ["O", "settings · sex, birth year, height, zone, boundary · own"],
  readTiming: ["O", "settings · the slack and the past-planned rule · own"],
  readArchived: [
    "O",
    "catalog · archived things of some catalogs, with their uses · own",
  ],
  readCatalogNames: ["O", "catalog · every thing's name · own"],
  readDayEntries: ["F", "every type · a day's live top voci, narrow · one day (plans/)"],
  readItem: ["O", "catalog · one thing of a type, its flag true where it has one · own"],
  readFor: [
    "O",
    "catalog · one thing with all its verb looks at before it writes, one statement · own",
  ],
  readItemUses: ["F", "one type · count by thing · since a day"],
  readClosure: ["O", "decisions · the day's closure · one day"],
  readEntryBand: ["F", "one voce's type · its start or end time · 90 days to today"],
  readAsleepBand: ["F", "sleep types · spans · every night (share asleep by hour)"],
  readClock: ["O", "settings · clock, roles, weights, sex, body, city, dock · own"],
  readUserKinds: ["O", "kinds · his own types · own"],
  readDay: ["C", "readDays for one day"],
  readDays: ["C", "readDaysAnd's days, nothing beside"],
  readDaysAnd: [
    "F",
    "every type, or the types a place draws (only: his kinds read first, the voci the day shows; Q-613 (a)) · every field, line, link, set · days from…to; and some types' rows in another frame",
  ],
  readDeviceRow: ["O", "the device · its own row: name, owner, mark · own"],
  readDayTargets: [
    "C",
    "decisions + goals · the day's targets · one day (the week made first)",
  ],
  readMicroTargets: [
    "O",
    "settings (or the body the page's clock row read, 5e) · sex, birth year → EFSA's micro targets · one day",
  ],
  readLackingRefs: [
    "C",
    "decisions + goals · the targets rows with no «valore» reference · every row of the person's",
  ],
  readPast: [
    "O",
    "the eaten lines a food's write may move, and what they said · inside the write's own read",
  ],
  readRangeDecisions: [
    "C",
    "decisions + goals · targets, the days said roughly (BD-46) · each day from…to",
  ],
  readWaterWeek: [
    "C",
    "readDaysAnd (the week whole and the sleep pieces, one request) + readClock · water_day · the week to a day, widened by the caller's frames",
  ],
  readTargetsFor: [
    "C",
    "readDayTargets on a page that is not Oggi (his goal rows read once, for the week made and the day)",
  ],
  readSessions: ["F", "session · duration, children, sets · days from…to (energy)"],
  readEnergyRows: [
    "C",
    "two requests (the meals; weigh-ins, movement and sessions) + closures, profile (or the body the page's clock row read, 5e) · days from…to (energy)",
  ],
  readWeighIn: ["N", "pure: a weigh-in's clues and reliability"],
  readHourly: ["N", "pure: the weather answer's hours"],
  readGeocode: ["N", "pure: the geocoder's first place"],
  readEntry: ["C", "readEntryWithDays without its days"],
  readEntryWithDays: ["C", "one voce + loadDays for its day and the days before"],
  readTrash: ["O", "entries · removed in the last 30 days · own (the bin)"],
  readFoodChoices: [
    "O",
    "catalog · foods and products with their uses · own, uses up to today",
  ],
  readFoodFormats: ["O", "catalog · a food's formats with price · own"],
  readPacks: ["O", "catalog · every format (pack), price on a day · own"],
  readRecipeChoices: ["O", "catalog · meals with their foods and uses in 90 days · own"],
  readCooked: ["O", "catalog · the cooked foods, each with its ricetta of today · own"],
  readCookable: ["O", "catalog · what some ricette hold, whole · own, prices on a day"],
  readFoodIds: ["O", "catalog · every food's id, a device's alone · own"],
  readFoodEstimates: ["O", "catalog · estimated kinds and micros of some foods · own"],
  readFoodWater: ["O", "catalog · the water of some foods and their preps · own"],
  readEstimateSources: ["O", "catalog · the source of each estimate · own"],
  readMealSources: ["O", "catalog · the source of a typed pasto's numbers · own"],
  readLabelSources: ["O", "catalog · the source of the open food's label · own"],
  readIntakeDays: ["F", "intake · count by thing by day · since a day"],
  readCreatineDoses: ["F", "intake lines named creatine · grams · the window to a day"],
  readCreatine: [
    "C",
    "readCreatineDoses + readNumbers (weigh-in) · creatine stores · one day",
  ],
  readFoodName: ["O", "catalog · one food's name · own"],
  readFoodByBarcode: ["O", "catalog · the food of a barcode · own"],
  readRecipeName: ["O", "catalog · one meal's name · own"],
  readPreSessionUses: ["F", "meals before a session · count by thing · all time"],
  readRoleKcal: ["F", "meal · kcal by ruolo · the days before a day"],
  readUsualShares: ["C", "readRoleKcal → his usual share by ruolo"],
  readRecipeFamily: ["O", "catalog · every meal and its lines · own"],
  readRecipe: ["O", "catalog · one meal with its parts · own"],
  readPackUses: ["F", "meal and intake lines · count by pack · days to today"],
  readUsualBrand: [
    "C",
    "readFoodChoices + readPackUses + readPacks → one food's usual brand",
  ],
  readUsualMeals: ["F", "meal · time and role · days from…to"],
  readGoalRows: ["O", "goals · every row · own"],
  readGoals: ["C", "readGoalRows → the goals in force on a day"],
  readNumbers: ["F", "one type · one number field · days from…to"],
  readNumberFields: ["F", "one type · several number fields · days from…to"],
  readNumbersByKind: [
    "F",
    "several types · one number field each · days from…to, one request",
  ],
  readMinutes: ["F", "one type · minutes where a choice field is a word · days from…to"],
  readSpans: ["F", "one or more types · start and end · days from…to"],
  readUserKind: ["O", "kinds · one of his trackers · own"],
  readCategories: ["O", "catalog · money categories · own"],
  readMovements: ["F", "money movement · amount · days from…to"],
  readRoutes: ["O", "catalog · routes with their uses in 90 days · own"],
  readPantry: ["F", "tracked foods · stock (bought − used) · at now"],
  readBlocks: ["O", "catalog · every blocco (old Piano) · own"],
  readBlockWhat: ["O", "catalog · one blocco's parts (old Piano) · own"],
  readThing: [
    "O",
    "one voce · its lines, its blocco, the day's voci and lost commands, for «Ripeti», in one statement (W-280) · own",
  ],
  readRepeat: [
    "O",
    "catalog · the blocco an entry repeats by or stands for, its days and hour · own",
  ],
  readBlockOf: [
    "O",
    "catalog · one blocco as stored, by its id, and those it was moved into (W-219) · own",
  ],
  readTapped: [
    "O",
    "catalog · one thing with its dish's ricette and lines, in one statement (W-280) · own",
  ],
  readRepeatOf: ["C", "readBlockOf → its days and hour (W-219)"],
  readEntryRepeat: ["C", "readRepeat, asked by the entry's key in Oggi (PL-44)"],
  readCycles: ["O", "catalog · every ciclo (old Piano) · own"],
  readCycleBook: ["O", "catalog · cicli with steps and items (old Piano) · own"],
  readPlanInput: ["C", "readBlocks + 28 days of voci → the old Piano's input · one day"],
  readPlanDay: ["C", "readPlanInput + the day's voci with their foods · one day"],
  readPlanned: ["C", "the foods, pasti, routines and percorsi due on a day, one by one"],
  readPlannedOnce: [
    "O",
    "readPlanned in one statement, for a repeat's day; only what is due",
  ],
  readPlanDayOnce: [
    "O",
    "readPlanDay in one statement, for the day a repeat writes or skips · one day",
  ],
  readDayPlans: ["C", "readCycles + readSessionKeys → the old Piano · days from…to"],
  readThingAndDays: ["C", "readThingDays, with what the thing is (W-219)"],
  readDayKeys: ["N", "pure: a day's state → what it says, which keys (W-219)"],
  readThingDays: [
    "C",
    "one thing's uses (a pasto, a cibo, an assunzione, a scheda, an esercizio, a percorso), and what its repeats fill · its last ten uses, 7 days on, or days from…to (W-219)",
  ],
  readSessionKeys: ["F", "session · routine and exercises · since a day"],
  readQualityEntries: ["F", "one type · one field (or none) · days from…to (coverage)"],
  readQualityKinds: [
    "F",
    "several types · one field (or none) each · days from…to (coverage), one request",
  ],
  // slice 6: the backlog's reads, drawn nowhere (step 8 draws them)
  readGoalMeasure: [
    "F",
    "a goal's word → its type · field · the frame its progress reads, the door's `ask` (W-154)",
  ],
  readUsualHours: [
    "F",
    "one type · its entries by hour, cut by thing · the 90 days to a day, the door's `ask` (W-133)",
  ],
  readMicroMeans: [
    "C",
    "readDaysAnd (the eaten types) + readFoodEstimates → each micro's mean · days from…to (W-181)",
  ],
  readLoad: ["N", "the sync's snapshot of every row (DT-66), not a view's read"],
  readHeld: [
    "N",
    "the device's rows, mark and outbox for the phone-tables check (Q-600 (a)), not a view's read",
  ],
  readAside: [
    "N",
    "the changes a device set aside (Q-683 (a)), for a screen later, no view's read",
  ],
  readUses: ["F", "every main type · uses (time, thing) · days from…to"],
  readCreatineLines: ["F", "meal lines named creatine · grams · 28 days to a day"],
  readHistoryRows: ["F", "exercises · sets, loads, reps · their sessions in a frame"],
  readMuscleDays: ["F", "exercises · days by main muscle · the day −148 to the day"],
  readTrainingHistory: ["C", "readHistoryRows → historyOf, the day −120 to the day"],
  readWeekWork: ["F", "sets · working sets by exercise · the last N days"],
  readExerciseLog: ["F", "sessions · sets by exercise · all time"],
  readRoutineSession: [
    "F",
    "session · the one asked of a routine, else its last done · one id",
  ],
  readExercises: ["O", "catalog · exercises with their uses · own"],
  readRoutines: ["O", "catalog · routines with exercises and uses · own"],
  readRoutineExercises: ["O", "one id · a routine's exercise ids, in order · own"],
  readHistory: ["F", "sets · the last two sessions by exercise · all time"],
  readObject: ["O", "catalog or kinds · one thing · own"],
  readTyped: ["N", "kit: a typed number parsed"],
  readLines: ["N", "kit: a posted form's lines parsed"],
  readOrder: ["N", "kit: a posted form's order parsed"],
  readForm: ["N", "kit: a posted form parsed"],
  readLevel: ["N", "kit: a stored level parsed"],
  readRecurrence: ["N", "kit: a posted recurrence parsed"],
  readFoodsOnOpen: [
    "C",
    "readFoodChoices + readPacks + readJudgeRefs · a food box opened (Elenco)",
  ],
  readRefs: ["C", "catalog · the things each ref field may name · own"],
  readAddThings: ["C", "choices + judge → the add's things · one day"],
  readDayBrands: ["C", "one day's lines + choices → each line's brands"],
  readDayDock: [
    "C",
    "the dock from the page's clock row (5e) + readAddThings + readIntakeDays · the dock · one day",
  ],
  readLibrary: ["C", "the Elenco's whole data (11 reads)"],
  readJudgeRefs: [
    "C",
    "readTargetsFor + readMicroTargets + estimates · what a food is judged with",
  ],
  readEntryForm: ["N", "pure: a posted voce form parsed"],
  readEntryGrown: [
    "C",
    "readNumbersByKind by the day's rows (one request) → what grew · one day",
  ],
  readPricedDay: ["C", "readEnergyRows · 15 days to a day → the day's cost"],
  readPhoto: ["N", "browser: a barcode photo read"],
  readGround: ["N", "pure: a session's ground view"],
  readSessionScores: ["C", "readSessionViews → scores only"],
  readSessionViews: ["C", "sessions' history → each box's score and cube · one day"],
  readExerciseScores: ["C", "readExerciseJudged → scores by session (Elenco)"],
  readExerciseJudged: ["C", "readExercises + readTrainingHistory → judged exercises"],
};
// 5b. The reads not named read… (19 Dec, slice 3f; the paragraph «3f — the count»), by hand, each
// opened with its callers outside tests. Each row: its kind and one line, what it reads and who
// calls it. Kinds:
//  W  helper of a write: called only by write paths (a verb, the writer, a sync store);
//  O  a thing's own rows: a catalog object's rows (O's shape, outside Q-602);
//  N  not his measures: health, accounts, the export file, scripts, tests;
//  D  the door itself: `entryRows`;
//  M  a read of a measure: `lineValues`, which joins 3c.
// A kind that does not hold is said in its line («!»).
const HELPERS = {
  twinAsked: [
    "W",
    "a live twin by name; `liveTwin` (the verbs, productByBrand, recipeIdByName), `readFor`",
  ],
  onSettingsNow: [
    "W",
    "the settings as they are, for an «Annulla» that moved a part; `revert`",
  ],
  usesAsked: ["O", "what a merge moves, what a delete finds; `mergePreview`, `readFor`"],
  addChange: [
    "W",
    "the list's row of a write; door.ts:80, writer.ts:426, sync/batch.ts:154",
  ],
  updateEntry: [
    "W",
    "a voce's state and hour with the user's slack, before its page's save; entries/write.ts",
  ],
  addWithChange: ["W", "a list name added with its change; writer.ts:175"],
  asideCount: ["W", "how many changes are set aside; device.ts (Q-683 (a))"],
  roughNumbers: ["W", "two rough pasti's numbers, compared in a join; food/way-verbs.ts"],
  blockSeedOf: ["W", "a blocco's seed; saveDayToStep (plans/day-type.ts:57)"],
  changesSince: [
    "W",
    "the changes after a mark; the sync answer beside storeBatch (batch.ts:293)",
  ],
  entryKindDoubts: [
    "W",
    "a rough food's kinds over their macro, after its save; day-acts.ts",
  ],
  entryAsked: ["W", "a live entry, its row locked, asked; entries/values.ts, write.ts"],
  entryHead: [
    "W",
    "the entry a blocco is made from; blockSeedOf, repeatEntry (plans/repeat.ts)",
  ],
  writtenAsked: [
    "W",
    "the blocchi written on days from…to, the binned too; readPlanInput, plansIn, nameRepeats (plans/)",
  ],
  ownLength: ["W", "a night's blocco's length; lengthToCome, repeat.ts (W-283)"],
  liveBlockIds: [
    "O",
    "the ids of the live blocchi, inside another read; readPlanDayOnce",
  ],
  dayEntriesAsked: ["O", "a day's live top voci, asked; readDayEntries, readPlanDayOnce"],
  dayEntryIds: ["O", "their ids alone, inside another read; readPlanDayOnce"],
  pastAsked: ["O", "the 28 days before, asked; readPlanInput, readPlanDayOnce"],
  foodsAsked: [
    "W",
    "the foods of a day's voci a repeat may cover; readPlanDay, readPlanDayOnce",
  ],
  categoriesAsked: ["W", "the categories of a day's voci; readPlanDay, readPlanDayOnce"],
  addTogether: [
    "W",
    "a verb's waiting writes and its line in the list, one statement; writer.ts",
  ],
  whatMade: [
    "W",
    "the command that made an entry, for its «Annulla» asked again (W-219)",
  ],
  wroteAsked: [
    "W",
    "what a command asked again had written; rough.ts, kin.ts, repeat-day.ts",
  ],
  trashedDay: ["O", "the day of an entry in the bin; a deleted page's way out (gone.ts)"],
  checkDatabase: ["N", "`select 1`; /api/health"],
  createProductFrom: ["W", "a product made from another; food-actions.ts:229"],
  entryAsk: [
    "D",
    "the door: type × field × frame, one query, sent alone (`entryRows`) or beside others",
  ],
  together: ["D", "several selects in one statement (`db/together.ts`)"],
  exportAll: [
    "N",
    "every table of the person, the export file; profilo/esporta/route.ts:9",
  ],
  goneBrandLines: [
    "W",
    "a meal's lines whose brand is no longer offered; catalog/offered.ts (asked in one read, food/shelf.ts)",
  ],
  hasSettings: ["N", "whether a settings row exists; no caller outside tests"],
  hasTwin: ["W", "a set's twin on the other side; training/sets.ts, side.ts"],
  itemValuesAsked: ["O", "values of catalog items, asked; itemValues, foods-asked.ts"],
  estimatesAsked: ["O", "a food's estimates, asked; readFoodEstimates, cook.ts"],
  foodItemsAsked: ["O", "the choices' foods and marche; readFoodChoices, foodParts"],
  foodValuesAsked: ["O", "their values; readFoodChoices, foodParts"],
  foodUsesAsked: ["W", "their uses by marca; readFoodChoices, foodParts"],
  choicePricesAsked: ["O", "every pack's purchases; readFoodChoices, foodParts"],
  packsAsked: ["O", "the live packs; readPacks, foodParts"],
  packUsesAsked: ["W", "the uses of each pack; readPackUses, foodParts"],
  foodParts: ["O", "all of the foods a repeat's day writes, inside readPlannedOnce"],
  dishParts: ["O", "the dishes and what they hold; readRecipeChoices, readPlannedOnce"],
  keepDeviceRow: ["W", "the device row kept; device.ts:256"],
  keptNames: ["O", "names of items, trashed too; oggi/day-brands.ts:124"],
  onceById: [
    "W",
    "the entry an id already made, read only when its write failed; things/log.ts, the add's forms",
  ],
  thingOnce: [
    "W",
    "the thing an id already made, read only when its create was refused or failed; catalog/once.ts",
  ],
  lineValues: ["M", "a line's numbers by field; account/csv.ts"],
  listBlocks: ["O", "his blocchi; piano/plan-list.tsx:19"],
  listObjects: ["O", "a catalog's live objects; verbs/index.ts:233, three pages"],
  listUserKinds: ["O", "his own kinds; area-index.tsx:41"],
  liveEntry: ["W", "a live entry, under a lock; training/session.ts, sets.ts, side.ts"],
  liveItem: ["W", "a live catalog item; food/edit.ts, recipes.ts, training/write.ts"],
  lockAsked: ["W", "the owner's lock with the list's last line; `Writer.underLock`"],
  lockOwner: ["W", "the owner's lock, no row read; the sync's batch (sync/batch.ts:200)"],
  openDeviceRow: ["W", "the device row opened; device.ts:107"],
  outboxBatch: ["W", "the unsent changes; device.ts:175"],
  outboxCount: ["W", "the unsent count; device.ts:251, outbox.ts:126"],
  ownLines: ["W", "a recipe's own lines; food/preset.ts:34, recipes.ts:417, :489"],
  ownerByEmailForLocalScript: ["N", "an owner by email; five scripts/*.ts"],
  ownersForLocalScript: [
    "N",
    "every owner; scripts/merge-exercises.ts in its GitHub job",
  ],
  ownerRows: [
    "N",
    "every row of the owner, the sync's load; sync/load.ts:54, outbox.ts:127",
  ],
  ownerTables: ["N", "the owner's tables for property tests; no caller outside tests"],
  ownsItem: [
    "W",
    "is it his item; blocks.ts:299, cycles-repo.ts:319, day-changes.ts (! also readBlockWhat, blocks.ts:202, a read)",
  ],
  purchasesOf: [
    "O",
    "packs' purchases; food/catalog.ts:325, :423, :787, usual-brand.ts:154",
  ],
  readingOf: [
    "W",
    "a reading at a minute; things/log.ts:425 (not engines/view readingOf)",
  ],
  takenKindKeys: ["W", "own kinds' keys, before one is made; tracker-actions.ts:46"],
  textsAsked: [
    "O",
    "text values of items; read by listBlocks (blocks.ts:266), readCycles (cycles-repo.ts:77)",
  ],
  blockParts: ["O", "his live blocchi's rows: `readBlocks`, a thing's days"],
  planItemsAsked: ["O", "the Piano's objects by id: `readPlanInput`, a thing's days"],
  headParts: ["O", "his cicli's rows: `readCycles`, a thing's days"],
  cycleIds: ["O", "his cicli's ids, a select inside another"],
  inCycleRows: ["O", "his blocchi «nel ciclo»: `inCycleBlocks`, the cicli's days"],
  mealKindDoubts: ["W", "a typed pasto's, the same; food-actions.ts (estimateSet)"],
  there: [
    "N",
    "a side's live entries and lines, for the sync's random runs; test-cross.ts",
  ],
  userKindId: ["W", "a kind's id after one is made; tracker-actions.ts:65"],
};
const DRAFT = process.argv.includes("--draft");
if (DRAFT) for (const r of fns.values()) GROUP[r.name] ??= ["?", ""];

const rows = [...fns.values()].sort((a, b) =>
  rel(a.file) === rel(b.file) ? a.line - b.line : rel(a.file) < rel(b.file) ? -1 : 1,
);
const missing = rows.filter((r) => !GROUP[r.name]);
const extra = Object.keys(GROUP).filter(
  (n) => n !== "_about" && !rows.some((r) => r.name === n),
);
const names = rows.map((r) => r.name);
const twice = names.filter((n, i) => names.indexOf(n) !== i);
if (missing.length || extra.length || twice.length) {
  if (missing.length)
    console.error("no group for: " + missing.map((r) => r.name).join(", "));
  if (extra.length) console.error("a group with no function: " + extra.join(", "));
  if (twice.length) console.error("a name exported twice: " + twice.join(", "));
  process.exit(1);
}
// A read's routes: the pages that reach its callers, and those of every read that composes it.
const isOn = (x) => CURRENT.includes(x) || x === "worker" || x.startsWith("/api/");
const routesOfRead = new Map(rows.map((r) => [r.name, routesOf(r.callers)]));
for (let changed = true; changed;) {
  changed = false;
  for (const r of rows)
    for (const c of r.composes) {
      const mine = routesOfRead.get(c),
        theirs = routesOfRead.get(r.name);
      for (const x of theirs)
        if (!mine.has(x)) {
          mine.add(x);
          changed = true;
        }
    }
}
const composedBy = (name) => rows.filter((r) => r.composes.has(name)).map((r) => r.name);
const out = rows.map((r) => {
  const routes = routesOfRead.get(r.name);
  const cur = [...routes].filter(isOn);
  const [group, answers] = GROUP[r.name];
  return {
    name: r.name,
    file: `${rel(r.file)}:${r.line}`,
    lines: r.lines,
    params: r.params,
    group,
    answers,
    tables: [...r.tables].sort().join(" "),
    statements: r.statements,
    composes: [...r.composes].sort().join(" "),
    callers: [...r.callers].map(rel).sort().join(" "),
    composedBy: composedBy(r.name).sort().join(" "),
    tests: r.tests.size,
    current: cur.sort().join(" "),
    other: [...routes].filter((x) => !cur.includes(x)).length,
  };
});

const by = (k) => out.reduce((m, r) => m.set(r[k], (m.get(r[k]) ?? 0) + 1), new Map());
const where = (r) => (r.current !== "" ? "current" : r.other > 0 ? "old" : "none");
console.log(`${out.length} exported read… functions (tests left out)`);
for (const [g, n] of [...by("group")].sort()) {
  const of = out.filter((r) => r.group === g);
  const w = (x) => of.filter((r) => where(r) === x).length;
  console.log(
    `  ${g} ${n}: on a current page, the worker or a route ${w("current")}, only on older pages ${w("old")}, no page reaches it ${w("none")}`,
  );
}
const lines = out.reduce((a, r) => a + r.lines, 0);
console.log(
  `  lines ${lines}; statements written in their bodies ${out.reduce((a, r) => a + r.statements, 0)}`,
);
const pkg = new Map();
for (const r of out) {
  const k = r.file.split("/").slice(0, 2).join("/");
  pkg.set(k, (pkg.get(k) ?? 0) + 1);
}
console.log(
  `  composing others ${out.filter((r) => r.composes).length}; by package ` +
    [...pkg].map(([k, v]) => `${k} ${v}`).join(", "),
);
// The reads not named read…: exported functions taking `db` whose body selects and never writes
// (a door that takes only the `read…` would leave these as a second way in).
const WRITE = new Set(["insert", "update", "delete"]);
const others = [];
for (const [f, sf] of src) {
  if (isTest(f)) continue;
  for (const s of sf.statements) {
    let name = null,
      node = null;
    if (ts.isFunctionDeclaration(s) && s.name && isExported(s) && s.body) {
      name = s.name.text;
      node = s;
    } else if (ts.isVariableStatement(s) && isExported(s))
      for (const d of s.declarationList.declarations)
        if (
          ts.isIdentifier(d.name) &&
          d.initializer &&
          ts.isArrowFunction(d.initializer)
        ) {
          name = d.name.text;
          node = d.initializer;
        }
    if (
      !name ||
      READ.test(name) ||
      !node.parameters.some((p) => p.name.getText(sf) === "db")
    )
      continue;
    let selects = 0,
      writes = 0;
    const visit = (n) => {
      if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression)) {
        if (STMT.has(n.expression.name.text)) selects += 1;
        if (WRITE.has(n.expression.name.text)) writes += 1;
      }
      ts.forEachChild(n, visit);
    };
    visit(node);
    if (selects > 0 && writes === 0) others.push(`${name} (${rel(f)})`);
  }
}
const otherNames = others.map((o) => o.split(" ")[0]);
const noHelper = otherNames.filter((n) => !HELPERS[n]);
const noOther = Object.keys(HELPERS).filter((n) => !otherNames.includes(n));
if (noHelper.length || noOther.length) {
  if (noHelper.length) console.error("no kind for: " + noHelper.join(", "));
  if (noOther.length) console.error("a kind with no function: " + noOther.join(", "));
  process.exit(1);
}
const kinds = {};
for (const n of otherNames) (kinds[HELPERS[n][0]] ??= []).push(n);
console.log(
  `  reads not named read… (exported, take db, select, never write): ${others.length} — ` +
    ["W", "O", "N", "D", "M"].map((k) => `${k} ${(kinds[k] ?? []).length}`).join(", "),
);
const file = process.argv.slice(2).find((a) => !a.startsWith("--"));
if (file) {
  const cols = Object.keys(out[0]);
  fs.writeFileSync(
    file,
    [cols.join("\t"), ...out.map((r) => cols.map((c) => String(r[c])).join("\t"))].join(
      "\n",
    ) + "\n",
  );
  console.log(`  rows → ${file}`);
}
