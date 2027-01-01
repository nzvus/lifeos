/**
 * What the add offers on Today, read with the page (Q-265 (a), his W-57: «veloce, istantaneo,
 * senza attese»; before it the add read its rows on open, `add-view.ts`): every thing he can
 * add — his foods, intakes, meals saved, routes and the kinds logged by themselves —
 * with its uses in the 28 days before today, for «Adesso» ranked on the phone (`rankNow`), and
 * its closed box's line with what one tap logs (MOD-51, PAT-107). His routines and exercises too
 * (Q-296 (a), his W-61): each the Library's row, ranked with the rest; a tap starts the session.
 * Read by the server's page and by the device (`day-load.ts`, ADR-0070): no `server-only`, no clock of
 * its own but for a caller that hands none.
 */
import type { Rack } from "@lifeos/core/engines/training";
import { F } from "@lifeos/kit";
import type { Db } from "@lifeos/core/db/db";
import { kept, remembers } from "@lifeos/core/db/kept";
import { DOCK_STEPS, DOCK_WATER } from "@lifeos/core/account/dock-row";
import { addDays, localParts, logicalDay, type IsoDate } from "@lifeos/core/engines/time";
import { readRecipeChoices } from "@lifeos/core/food/catalog";
import {
  disusedIds,
  markedBy,
  preferredIds,
  thingMark,
} from "@lifeos/core/catalog/disused";
import { disusedFood, preferredFood } from "@lifeos/core/food/disused";
import { everyWay, usualWay } from "@lifeos/core/food/ways";
import { common } from "@/i18n/common";
import {
  isOffered,
  usualQty,
  weighed,
  type FoodChoice,
  type RecipeChoice,
} from "@lifeos/core/food/choices";
import type { Owner } from "@lifeos/core/identity/owner";
import { readRoutes } from "@lifeos/core/movement/routes";
import {
  disusedTraining,
  readExercises,
  readRoutines,
  readTrainingHistory,
} from "@lifeos/core/training";
import {
  buildThings,
  foodTap,
  type Use,
  itemKey,
  kindKey,
  lastNumbers,
  readUses,
} from "@lifeos/core/things";
import { lineTotals } from "@lifeos/core/food/totals";
import { kindRegistry, type Kind, type UserKindRow } from "@lifeos/core/kinds";
import { readClock, readUserKinds } from "@lifeos/core/day";
import { offered } from "@lifeos/core/entries";
import { saidThen } from "@lifeos/core/plans/repeat-kind";
import { tapField } from "@lifeos/core/things/uses";
import { kindRows } from "@/features/day/entry-form";
import { doseWords } from "@/features/day/intake-words";
import { MODE_WORDS } from "@/features/movement-words";
import type { AddThing } from "@/features/add/things-view";
import { foodScore } from "@/features/day/score";
import { exerciseEntry } from "@/features/library/exercise-rows";
import { readExerciseJudged } from "@/features/training/session-score";
import {
  dishScore,
  dishStrip,
  estimatesOf,
  linesStrip,
  type MealRefs,
} from "./elenco/meal-box";
import { waysSaid } from "./add-ways";

/** The clock row as `readClock` answers it. */
export type Known = Awaited<ReturnType<typeof readClock>>;
type AddCtx = Pick<Known, "clock" | "use" | "rack"> & { kinds: Kind[]; today: IsoDate };

/** The kinds the add offers him, as `aggiungi/kinds.ts` `addContext` (its server-only twin). */
function offeredKinds(rows: readonly UserKindRow[]): Kind[] {
  const archived = new Set(rows.filter((r) => r.archivedAt).map((r) => r.key));
  return kindRegistry(rows).all.filter((k) => offered(k) && !archived.has(k.key));
}

/** The window «Adesso» reads (the replay of 3 Dec, proposal §12). */
const USE_DAYS = 28;

/** His dock pins (PAT-99) as thing keys: his preferiti, first in «Adesso» (PAT-42). */
const pinKey = (pin: string) =>
  (pin === DOCK_STEPS || pin === DOCK_WATER ? kindKey : itemKey)(pin);

export async function readAddThings(
  db: Db,
  owner: Owner,
  day: IsoDate,
  choices: readonly FoodChoice[],
  pins: readonly string[],
  /** What the day page read to judge its lines: each food and meal judged as in the Library
   *  (Q-291 (a), round: no read of its own). */
  judge?: MealRefs,
  /** What the page read already (read-door 5e), not read again: his kinds, the clock row; and
   *  its moment. Missing (the Library's «+ ingrediente»): read here. */
  had: { kinds?: readonly UserKindRow[] | undefined; known?: Known; now?: Date } = {},
): Promise<{ things: AddThing[]; pins: string[]; rankAt: number }> {
  const now = had.now ?? new Date();
  const [known, rows] = await Promise.all([
    had.known ?? readClock(db, owner),
    had.kinds ?? readUserKinds(db, owner),
  ]);
  const ctx = {
    kinds: offeredKinds(rows),
    clock: known.clock,
    today: logicalDay(now, known.clock),
    use: known.use,
    rack: known.rack,
  };
  // not computed again while nothing it reads was written (DT-63): every input that is not
  // a read is named here — the day and today, his foods, the judge's refs, his pins and
  // settings; «Adesso»'s minute is the phone's (`rankAt`), outside
  const { kinds, clock, today, use, rack } = ctx;
  const { things, usual } = await kept(
    db,
    owner,
    "addThings",
    { day, choices, judge, pins, kinds, clock, today, use, rack },
    () => readThingsOf(db, owner, { day, choices, judge, pins }, ctx),
  );
  return {
    things,
    // a dish pinned is its row, whatever way a tap on it logs
    pins: pins.map((p) => pinKey(usual[p] ?? p)),
    rankAt: localParts(now, ctx.clock.timeZone).minute,
  };
}

async function readThingsOf(
  db: Db,
  owner: Owner,
  at: {
    day: IsoDate;
    choices: readonly FoodChoice[];
    judge?: MealRefs | undefined;
    /** His preferiti, as item ids: never disusati (MOD-20). */
    pins?: readonly string[];
  },
  { kinds, clock, today, use, rack }: AddCtx,
): Promise<{ things: AddThing[]; usual: Record<string, string> }> {
  // read to today: today's entries give a kind's newest number, never «Adesso»'s days (the replay)
  // the two costly halves are kept apart from the uses (DT-63, task 5b): an entry added today
  // (a water tap) changes `readUses`' answer alone, so neither is computed again
  const [food, routes, read, train] = await Promise.all([
    kept(db, owner, "addFood", { today, choices: at.choices, judge: at.judge }, () =>
      readFoodEntries(db, owner, today, at.choices, at.judge),
    ),
    readRoutes(db, owner, addDays(today, -90), today),
    readUses(db, owner, addDays(today, -USE_DAYS), today, clock),
    kept(db, owner, "addTraining", { today, weights: at.judge?.weights, rack }, () =>
      readTraining(db, owner, today, at.judge?.weights, rack),
    ),
  ]);
  const { recipes } = food;
  // a routine's uses are its sessions (`readUses`); an exercise's, the sessions it was done in
  // a dish's, its ricette's all (MOD-21): its row is its usual way's, what a tap logs
  const rowOf = new Map(
    recipes.flatMap((r) =>
      (r.ways ?? []).map((w) => [itemKey(w.recipeId), itemKey(usualWay(r).recipeId)]),
    ),
  );
  const uses = [...read, ...exerciseUses(train.history, today, clock.timeZone)]
    .filter((u) => u.day < today)
    .flatMap((u) => {
      const dish = rowOf.get(u.key);
      return dish && dish !== u.key ? [u, { ...u, key: dish }] : [u];
    });
  // a food itself, not one of its brands
  const foods = at.choices.filter((c) => c.foodId && c.key === c.foodId && isOffered(c));
  // a day to come (Q-440 (a)): a count read now (steps) is not offered, and a routine or an
  // exercise is saved planned by the pick, the gym not started
  const toCome = at.day > today;
  const alone = kinds.filter(
    (k) => !k.composite && !k.child && !(toCome && k.fields.some((f) => f.running)),
  );
  const entries = new Map<string, AddThing["entry"]>(food.entries);
  const entryParts = new Map<string, NonNullable<AddThing["voce"]>>(food.voci);
  for (const r of routes)
    entries.set("item:" + r.id, {
      fam: "train",
      of: { kind: "trip", sub: r.mode },
      title: r.name,
      value:
        r.durationMin !== null ? F.num(r.durationMin, "min") : (MODE_WORDS[r.mode] ?? ""),
    });
  // the Library's rows (`Routines`, the exercises's `row`): a routine says what a tap starts, an
  // exercise only its score, its last session's (his 27 Nov: no number of its own)
  for (const r of train.routines)
    entries.set("item:" + r.id, {
      fam: "train",
      of: { kind: "session" },
      title: r.name,
      value: F.plural(r.exercises.length, "esercizio", "esercizi"),
    });
  for (const x of train.exercises)
    entries.set("item:" + x.id, exerciseEntry(x, train.voti?.get(x.id)?.[0]?.score));
  // what he hardly uses, set apart under «Disusati» (MOD-20, Q-300 (a)); nothing written
  // — every type of the Library, the gym's and his routes too (his W-78)
  const away = new Set([
    ...disusedFood(at.choices, recipes, today, at.pins, use),
    ...disusedTraining(train.exercises, train.routines, today, at.pins, use),
    ...disusedIds(routes, today, new Set(at.pins), use),
  ]);
  // — and his preferiti by use, the five of each type (Q-313 (a)): a star on the row
  const gone = markedBy(
    away,
    new Set([
      ...preferredFood(at.choices, recipes, today, use),
      ...preferredIds(train.exercises, today, use),
      ...preferredIds(train.routines, today, use),
      ...preferredIds(routes, today, use),
    ]),
  );
  const tap = lastNumbers(read);
  const aliasesOf = new Map(alone.map((k) => ["kind:" + k.key, k.aliases ?? []]));
  // the same on every day, held across a move (DT-62, task 6); a refused tap opens no page
  // (Q-510 (a)): the toast says it
  for (const k of kindRows(alone, (key) => key)) {
    const n = tap.get("kind:" + k.key);
    const kind = alone.find((x) => x.key === k.key)!;
    const unit = kind.fields.find((f) => f.key === tapField(kind))?.unit;
    // what one tap logs again (`logThing`), as every other row says its amount (PAT-107); planned,
    // a measure is still to be taken: no number on a day to come, nor on the rail (W-283)
    const asks = saidThen(kind);
    const entry =
      n === undefined || (asks && toCome)
        ? k.entry
        : { ...k.entry, value: F.num(n, unit) };
    entries.set("kind:" + k.key, entry);
    if (asks && entry.value) entryParts.set("kind:" + k.key, { ...entry, asks: true });
  }
  const things = buildThings({
    items: [
      ...foods.map((c) => ({
        id: c.foodId!,
        name: c.name,
        type: c.intake ? ("intake" as const) : ("food" as const),
        ...gone(c.key),
      })),
      ...recipes.flatMap((r) => [
        {
          id: usualWay(r).recipeId,
          name: r.name,
          type: "recipe" as const,
          ...gone(r.key),
        },
        // its other ricette set apart: one is logged from here by searching its name
        ...otherWays(r).map((w) => ({
          id: w.recipeId,
          name: rowName(r, w),
          type: "recipe" as const,
          disused: true as const,
        })),
      ]),
      ...routes.map((r) => ({
        id: r.id,
        name: r.name,
        type: "route" as const,
        ...gone(r.id),
      })),
      ...train.routines.map((r) => ({
        id: r.id,
        name: r.name,
        type: "routine" as const,
        ...gone(r.id),
      })),
      ...train.exercises.map((x) => ({
        id: x.id,
        name: x.name,
        type: "exercise" as const,
        ...gone(x.id),
      })),
    ],
    kinds: alone.map((k) => ({ key: k.key, name: entries.get("kind:" + k.key)!.title })),
    uses,
  });
  const starts = new Set(
    [...train.routines, ...train.exercises].map((x) => itemKey(x.id)),
  );
  const usual = Object.fromEntries(
    recipes.flatMap((r) => (r.ways ? [[r.recipeId, usualWay(r).recipeId]] : [])),
  );
  for (const r of recipes)
    if (r.ways) aliasesOf.set(itemKey(usualWay(r).recipeId), [usualWay(r).name]);
  const ways = waysSaid(recipes, at.choices);
  // its dish's other ricette by their short name, as its chips say them (Q-695 (a)); searched by theirs
  const dishOf = new Map(
    recipes.flatMap((r) => otherWays(r).map((w) => [itemKey(w.recipeId), r.name])),
  );
  const titled = (key: string) =>
    dishOf.has(key) && ways.has(key)
      ? { title: rowName({ name: dishOf.get(key)! }, { name: ways.get(key)!.label }) }
      : {};
  const out = things.map((t) => ({
    ...t,
    ...(ways.has(t.key) ? { way: ways.get(t.key)! } : {}),
    // a preferito's star, a disusato's dimmed row, as in the Library (Q-314 (a))
    entry: {
      ...entries.get(t.key)!,
      ...titled(t.key),
      ...thingMark(t, common.list.mark),
    },
    ...(entryParts.has(t.key) ? { voce: entryParts.get(t.key)! } : {}),
    // a kind's other words, searched with its name (Q-271 (a))
    ...((aliasesOf.get(t.key)?.length ?? 0) > 0
      ? { aliases: aliasesOf.get(t.key)! }
      : {}),
    // a routine or an exercise starts its session: nothing drawn on the rail before
    ...(starts.has(t.key) && !toCome ? { starts: true as const } : {}),
    ahead:
      !starts.has(t.key) &&
      (t.type !== "kind" || (tap.has(t.key) && t.key !== kindKey(DOCK_WATER))),
  }));
  return { things: out, usual };
}

/** A dish's ricette beside its usual one, each a row of its own (MOD-21). */
const otherWays = (r: RecipeChoice) => (r.ways ?? []).slice(1);
/** Such a row's name, never the dish's alone: that one is its usual way's. */
const rowName = (r: Pick<RecipeChoice, "name">, w: Pick<RecipeChoice, "name">) =>
  r.name + " · " + w.name;

/**
 * His foods and meals saved as the add's rows: each one's closed box (its score and strip as
 * the Library's, what one tap logs) and the entry a tap draws. Reads his meals; nothing of the
 * day's entries, so an entry added does not compute it again (DT-63). Each row is kept by what it
 * reads (task 5c): a food by itself and the judge, a meal by its own foods — a line's grams
 * moved changes one food's uses, and only its row and its meals's are computed again.
 */
async function readFoodEntries(
  db: Db,
  owner: Owner,
  today: IsoDate,
  choices: readonly FoodChoice[],
  j: MealRefs | undefined,
) {
  // a device gives another day the very same ones: their faces are held by them
  const read = () => readRecipeChoices(db, owner, today, choices);
  const recipes = remembers(db)
    ? await kept(db, owner, "addRecipes", { today, choices }, read)
    : await read();
  const foods = choices.filter((c) => c.foodId && c.key === c.foodId && isOffered(c));
  const by = new Map(choices.map((c) => [c.key, c]));
  // a dish's row, then each other way of it
  const rowsOf = recipes.flatMap((r) => [
    r,
    ...otherWays(r).map((w) => ({ ...w, name: rowName(r, w) })),
  ]);
  const size = foods.length + rowsOf.length;
  const rows = await Promise.all([
    ...foods.map((c) =>
      kept(db, owner, "addCibo", { c, j }, async () => foodRow(c, j), size),
    ),
    ...rowsOf.map((r) => {
      // what its row looks up: each part's choice and, for a brand, its food's (eatenLine)
      const own = [
        ...new Set(
          everyWay([r])
            .flatMap((w) => w.parts)
            .flatMap((p) => [p.key, by.get(p.key)?.foodId ?? p.key]),
        ),
      ].flatMap((k) => (by.has(k) ? [by.get(k)!] : []));
      return kept(
        db,
        owner,
        "addPasto",
        { r, own, j },
        async () => mealRow(r, own, j),
        size,
      );
    }),
  ]);
  const entries = new Map<string, AddThing["entry"]>();
  const entryParts = new Map<string, NonNullable<AddThing["voce"]>>();
  for (const [key, row] of rows) {
    entries.set(key, row.entry);
    if (row.voce) entryParts.set(key, row.voce);
  }
  return { recipes, entries: [...entries], voci: [...entryParts] };
}

type FoodRow = [
  string,
  { entry: AddThing["entry"]; voce?: NonNullable<AddThing["voce"]> },
];

/** What one tap writes says its kcal, as the entry will (Q-269 (a)); the box drawn at the tap
 *  is the entry's own: its kind's glyph, its role from the hour where the registry says so. */
function eaten(
  id: string,
  title: string,
  choices: readonly FoodChoice[],
  recipes: readonly RecipeChoice[],
): { value: string; voce: NonNullable<AddThing["voce"]> } | null {
  const tap = foodTap(id, choices, recipes);
  if (tap === null || typeof tap === "string") return null;
  const kcal = Number(
    lineTotals(
      tap.lines.map((l) => ({ quantity: l.quantity, values: l.per100 })),
      tap.values["servings"] || null,
    )["kcal"],
  );
  if (!(kcal > 0)) return null;
  const value = F.num(Math.round(kcal), "kcal");
  const kind = kindRegistry().get(tap.kind);
  return {
    value,
    voce: {
      fam: "food",
      of: { kind: tap.kind },
      title,
      value,
      byHour: typeof kind.subcategory === "object",
    },
  };
}

/**
 * A row less its voto, by the choice it is of: the same whatever the day's targets, so another day
 * only judges it (W-237 A1). Held on `kept`'s own ground (P3): a choice is an input of the pieces
 * it is in, not changed after one took it.
 */
const faces = new WeakMap<
  FoodChoice | RecipeChoice,
  { own: readonly FoodChoice[]; judged: boolean; row: FoodRow }
>();
function faceOf(
  c: FoodChoice | RecipeChoice,
  /** The choices it looks up beside itself. */
  own: readonly FoodChoice[],
  judged: boolean,
  make: () => FoodRow,
): FoodRow {
  const had = faces.get(c);
  if (
    had &&
    had.judged === judged &&
    had.own.length === own.length &&
    had.own.every((x, i) => x === own[i])
  )
    return had.row;
  const row = make();
  faces.set(c, { own, judged, row });
  return row;
}
/** The face with its voto. */
function judgedRow(
  [key, { entry, ...rest }]: FoodRow,
  score: AddThing["entry"]["score"] | undefined,
): FoodRow {
  if (!score) return [key, { entry, ...rest }];
  const { strip, ...said } = entry;
  return [key, { entry: { ...said, score, ...(strip ? { strip } : {}) }, ...rest }];
}

/** A food's row: the Library's score per 100 kcal and its strip per 100 g eaten (Q-291 (a)). */
function foodRow(c: FoodChoice, j: MealRefs | undefined): FoodRow {
  const face = faceOf(c, [], !!j, () => foodFace(c, !!j));
  if (!j) return face;
  const est = estimatesOf(c, j);
  return judgedRow(
    face,
    foodScore(
      weighed(c),
      est,
      j.targets,
      j.micros,
      est?.["group"],
      j.weights,
      j.valueRef,
    ),
  );
}

function foodFace(c: FoodChoice, judged: boolean): FoodRow {
  const usual = usualQty(c);
  // shut, the Library's strip per 100 g eaten (library-data `judge`: its label's values, no share)
  const { edible: _edible, ...own } = c;
  const strip =
    judged && !c.intake
      ? linesStrip([{ key: c.key, quantity: "100" }], new Map([[c.key, own]]))
      : [];
  const tap = c.intake ? null : eaten(c.foodId!, c.name, [c], []);
  return [
    "item:" + c.foodId,
    {
      entry: {
        fam: "food",
        of: c.drawing ?? { kind: c.intake ? "intake" : "meal" },
        title: c.name,
        ...(c.intake
          ? { value: doseWords(c.intake.dose, c.unit, c.intake.doseName) }
          : tap
            ? { value: tap.value }
            : usual
              ? { value: F.num(usual.value, c.unit) }
              : {}),
        ...(strip.length > 0 ? { strip } : {}),
      },
      ...(tap ? { voce: tap.voce } : {}),
    },
  ];
}

/** A meal's row: its MealBox's score and strip, what one tap logs — of a dish with several ricette,
 *  its usual one (MOD-21); `own` its foods alone. */
function mealRow(
  r: RecipeChoice,
  own: readonly FoodChoice[],
  j: MealRefs | undefined,
): FoodRow {
  const by = new Map(own.map((c) => [c.key, c]));
  const face = faceOf(r, own, !!j, () => mealFace(r, own, j ? dishStrip(r, by) : []));
  return j ? judgedRow(face, dishScore(r, by, j)) : face;
}

function mealFace(
  r: RecipeChoice,
  own: readonly FoodChoice[],
  strip: ReturnType<typeof dishStrip>,
): FoodRow {
  const usual = usualWay(r);
  // the voce is named as the day will: the row it is of
  const title = usual.recipeId === r.recipeId ? r.name : usual.name;
  const tap = eaten(usual.recipeId, title, own, [r]);
  return [
    "item:" + usual.recipeId,
    {
      entry: {
        fam: "food",
        of: { kind: "meal" },
        title: r.name,
        value: tap?.value ?? "× 1",
        ...(strip.length > 0 ? { strip } : {}),
      },
      ...(tap ? { voce: tap.voce } : {}),
    },
  ];
}

/**
 * His routines and exercises (Q-296 (a)): the Library's reads — the exercises, the routines with
 * their exercises, and each exercise's sessions judged (its score shut, `readExerciseJudged`).
 */
async function readTraining(
  db: Db,
  owner: Owner,
  today: IsoDate,
  weights: MealRefs["weights"],
  rack: Rack | null,
) {
  const exercises = await readExercises(db, owner, today);
  const [routines, judged] = await Promise.all([
    readRoutines(db, owner, today, exercises),
    weights
      ? readExerciseJudged(db, owner, exercises, today, weights, rack)
      : readTrainingHistory(
          db,
          owner,
          exercises.map((x) => x.id),
          null,
          addDays(today, 1),
        ).then((history) => ({ history, voti: null })),
  ]);
  return { exercises, routines, ...judged };
}

/** Each exercise's sessions as its uses (MOD-51): the day, and the minute its first set
 * began; a session with no time is counted in its days, never as «near» now (NaN). */
function exerciseUses(
  history: Awaited<ReturnType<typeof readTrainingHistory>>,
  today: IsoDate,
  timeZone: string,
): Use[] {
  const from = addDays(today, -USE_DAYS);
  return [...history.byExercise].flatMap(([id, sessions]) =>
    sessions
      .filter((s) => s.day >= from)
      .map((s) => {
        const t = s.sets.find((x) => x.startedAt !== null)?.startedAt;
        return {
          key: itemKey(id),
          day: s.day,
          minute: t ? localParts(new Date(t), timeZone).minute : NaN,
        };
      }),
  );
}
