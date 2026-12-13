/**
 * What the add offers on Oggi, read with the page (Q-265 (a), his W-57: «veloce, istantaneo,
 * senza attese»; before it the add read its rows on open, `add-view.ts`): every thing he can
 * add — his cibi, assunzioni, pasti salvati, percorsi and the kinds logged by themselves —
 * with its uses in the 28 days before today, for «Adesso» ranked on the phone (`rankNow`), and
 * its closed box's line with what one tap logs (MOD-51, PAT-107). His schede and esercizi too
 * (Q-296 (a), his W-61): each the Elenco's row, ranked with the rest; a tap starts the session.
 * Server only.
 */
import type { Rack } from "@/core/engines/training";
import "server-only";
import { energyStrip, F } from "@lifeos/kit";
import type { Db } from "@/core/db/db";
import { kept } from "@/core/db/kept";
import { DOCK_STEPS, DOCK_WATER } from "@/core/account/dock-row";
import { addDays, localParts, type IsoDate } from "@/core/engines/time";
import { readRecipeChoices } from "@/core/food/catalog";
import { disusedIds, markedBy, preferredIds, thingMark } from "@/core/catalog/disused";
import { disusedFood, preferredFood } from "@/core/food/disused";
import { common } from "@/i18n/common";
import {
  usualQty,
  weighed,
  type FoodChoice,
  type RecipeChoice,
} from "@/core/food/choices";
import type { Owner } from "@/core/identity/owner";
import { readRoutes } from "@/core/movement/routes";
import {
  disusedTraining,
  readExercises,
  readRoutines,
  readTrainingHistory,
} from "@/core/training";
import {
  buildThings,
  foodTap,
  type Use,
  itemKey,
  kindKey,
  lastNumbers,
  readUses,
} from "@/core/things";
import { lineTotals } from "@/core/food/totals";
import { kindRegistry } from "@/core/kinds";
import { tapField } from "@/core/things/uses";
import { kindRows } from "@/features/day/entry-form";
import { doseWords } from "@/features/day/intake-words";
import { MODE_WORDS } from "@/features/movement-words";
import type { AddThing } from "@/features/add/things-view";
import { foodScore } from "@/features/day/score";
import { readExerciseJudged } from "@/features/training/session-score";
import { addContext } from "../aggiungi/kinds";
import { estimatesOf, linesData, mealBox, type MealRefs } from "./elenco/meal-box";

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
  /** What the day page read to judge its righe: each cibo and pasto judged as in the Elenco
   *  (Q-291 (a), round: no read of its own). */
  judge?: MealRefs,
): Promise<{ things: AddThing[]; pins: string[]; rankAt: number }> {
  const ctx = await addContext(db, owner, day);
  // not computed again while nothing it reads was written (DT-63): every input that is not
  // a read is named here — the day and today, his cibi, the judge's refs, his pins and
  // settings; «Adesso»'s minute is the phone's (`rankAt`), outside
  const { kinds, clock, today, use, rack } = ctx;
  const things = await kept(
    db,
    owner,
    "addThings",
    { day, choices, judge, pins, kinds, clock, today, use, rack },
    () => readThingsOf(db, owner, { day, choices, judge, pins }, ctx),
  );
  return {
    things,
    pins: pins.map(pinKey),
    rankAt: localParts(new Date(), ctx.clock.timeZone).minute,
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
  { kinds, clock, today, use, rack }: Awaited<ReturnType<typeof addContext>>,
): Promise<AddThing[]> {
  // read to today: today's voci give a kind's newest number, never «Adesso»'s days (the replay)
  // the two costly halves are kept apart from the uses (DT-63, task 5b): a voce added today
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
  // a scheda's uses are its sessions (`readUses`); an esercizio's, the sessions it was done in
  const uses = [...read, ...exerciseUses(train.history, today, clock.timeZone)].filter(
    (u) => u.day < today,
  );
  // a cibo itself, not one of its marche
  const foods = at.choices.filter((c) => c.foodId && c.key === c.foodId);
  // a day to come (Q-440 (a)): a count read now (passi) is not offered, and a scheda or an
  // esercizio is saved previsto by the pick, the gym not started
  const toCome = at.day > today;
  const alone = kinds.filter(
    (k) => !k.composite && !k.child && !(toCome && k.fields.some((f) => f.running)),
  );
  const entries = new Map<string, AddThing["entry"]>(food.entries);
  const hrefs = new Map<string, string>();
  const voci = new Map<string, NonNullable<AddThing["voce"]>>(food.voci);
  for (const r of routes)
    entries.set("item:" + r.id, {
      fam: "train",
      of: { kind: "trip", sub: r.mode },
      title: r.name,
      value:
        r.durationMin !== null ? F.num(r.durationMin, "min") : (MODE_WORDS[r.mode] ?? ""),
    });
  // the Elenco's rows (`Routines`, the esercizi's `row`): a scheda says what a tap starts, an
  // esercizio only its voto, its last session's (his 27 Nov: no number of its own)
  for (const r of train.routines)
    entries.set("item:" + r.id, {
      fam: "train",
      of: { kind: "session" },
      title: r.name,
      value: F.plural(r.exercises.length, "esercizio", "esercizi"),
    });
  for (const x of train.exercises) {
    const score = train.voti?.get(x.id)?.[0]?.score;
    entries.set("item:" + x.id, {
      fam: "train",
      of: {
        ...(x.pattern ? { pattern: x.pattern } : {}),
        ...(x.equipment ? { equipment: x.equipment } : {}),
      },
      title: x.name,
      ...(score ? { score } : {}),
    });
  }
  // what he hardly uses, set apart under «Disusati» (MOD-20, Q-300 (a)); nothing written
  // — every type of the Elenco, the gym's and his percorsi too (his W-78)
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
  // its form with no day: the phone adds the day shown (`formOn`), so the row is the same on
  // every day and held across a move (DT-62, task 6)
  for (const k of kindRows(alone, (key) => `/aggiungi/${key}`)) {
    const n = tap.get("kind:" + k.key);
    const kind = alone.find((x) => x.key === k.key)!;
    const unit = kind.fields.find((f) => f.key === tapField(kind))?.unit;
    // what one tap logs again (`logThing`), as every other row says its amount (PAT-107)
    entries.set(
      "kind:" + k.key,
      n === undefined ? k.entry : { ...k.entry, value: F.num(n, unit) },
    );
    hrefs.set("kind:" + k.key, k.href);
  }
  const things = buildThings({
    items: [
      ...foods.map((c) => ({
        id: c.foodId!,
        name: c.name,
        type: c.intake ? ("intake" as const) : ("food" as const),
        ...gone(c.key),
      })),
      ...recipes.map((r) => ({
        id: r.recipeId,
        name: r.name,
        type: "recipe" as const,
        ...gone(r.key),
      })),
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
  return things.map((t) => ({
    ...t,
    // a preferito's star, a disusato's dimmed row, as in the Elenco (Q-314 (a))
    entry: { ...entries.get(t.key)!, ...thingMark(t, common.list.mark) },
    ...(hrefs.has(t.key) ? { href: hrefs.get(t.key)! } : {}),
    ...(voci.has(t.key) ? { voce: voci.get(t.key)! } : {}),
    // a kind's other words, searched with its name (Q-271 (a))
    ...((aliasesOf.get(t.key)?.length ?? 0) > 0
      ? { aliases: aliasesOf.get(t.key)! }
      : {}),
    // a scheda or an esercizio starts its session: nothing drawn on the rail before
    ...(starts.has(t.key) && !toCome ? { starts: true as const } : {}),
    ahead:
      !starts.has(t.key) &&
      (t.type !== "kind" || (tap.has(t.key) && t.key !== kindKey(DOCK_WATER))),
  }));
}

/**
 * His cibi and pasti salvati as the add's rows: each one's closed box (its voto and strip as
 * the Elenco's, what one tap logs) and the voce a tap draws. Reads his pasti; nothing of the
 * day's voci, so a voce added does not compute it again (DT-63). Each row is kept by what it
 * reads (task 5c): a cibo by itself and the judge, a pasto by its own cibi — a riga's grams
 * moved changes one cibo's uses, and only its row and its pasti's are computed again.
 */
async function readFoodEntries(
  db: Db,
  owner: Owner,
  today: IsoDate,
  choices: readonly FoodChoice[],
  j: MealRefs | undefined,
) {
  const recipes = await readRecipeChoices(db, owner, today, choices);
  const foods = choices.filter((c) => c.foodId && c.key === c.foodId);
  const by = new Map(choices.map((c) => [c.key, c]));
  const size = foods.length + recipes.length;
  const rows = await Promise.all([
    ...foods.map((c) =>
      kept(db, owner, "addCibo", { c, j }, async () => ciboRow(c, j), size),
    ),
    ...recipes.map((r) => {
      // what its row looks up: each part's choice and, for a marca, its cibo's (presetChoices)
      const own = [
        ...new Set(r.parts.flatMap((p) => [p.key, by.get(p.key)?.foodId ?? p.key])),
      ].flatMap((k) => (by.has(k) ? [by.get(k)!] : []));
      return kept(
        db,
        owner,
        "addPasto",
        { r, own, j },
        async () => pastoRow(r, own, j),
        size,
      );
    }),
  ]);
  const entries = new Map<string, AddThing["entry"]>();
  const voci = new Map<string, NonNullable<AddThing["voce"]>>();
  for (const [key, row] of rows) {
    entries.set(key, row.entry);
    if (row.voce) voci.set(key, row.voce);
  }
  return { recipes, entries: [...entries], voci: [...voci] };
}

type FoodRow = [
  string,
  { entry: AddThing["entry"]; voce?: NonNullable<AddThing["voce"]> },
];

/** What one tap writes says its kcal, as the voce will (Q-269 (a)); the box drawn at the tap
 *  is the voce's own: its kind's glyph, its role from the hour where the registry says so. */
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

/** A cibo's row: the Elenco's voto per 100 kcal and its strip per 100 g eaten (Q-291 (a)). */
function ciboRow(c: FoodChoice, j: MealRefs | undefined): FoodRow {
  const usual = usualQty(c);
  const est = j && estimatesOf(c, j);
  const score = j
    ? foodScore(
        weighed(c),
        est,
        j.targets,
        j.micros,
        est?.["group"],
        j.weights,
        j.valueRef,
      )
    : undefined;
  // shut, the Elenco's strip per 100 g eaten (library-data `judge`: its label's values, no share)
  const strip = (() => {
    if (!j || c.intake) return undefined;
    const own = { ...c };
    delete own.edible;
    const s = energyStrip(
      linesData(
        [{ key: c.key, quantity: "100" }],
        new Map([[c.key, own]]),
        j,
        undefined,
        true,
      ),
    );
    return s.length > 0 ? s : undefined;
  })();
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
        ...(score ? { score } : {}),
        ...(strip ? { strip } : {}),
      },
      ...(tap ? { voce: tap.voce } : {}),
    },
  ];
}

/** A pasto's row: its MealBox's voto and strip, what one tap logs; `own` its cibi alone. */
function pastoRow(
  r: RecipeChoice,
  own: readonly FoodChoice[],
  j: MealRefs | undefined,
): FoodRow {
  const box = j ? mealBox(r, new Map(own.map((c) => [c.key, c])), j) : undefined;
  const score = box?.score;
  // shut, the pasto's strip as its MealBox draws it
  const strip = box ? energyStrip(box.data) : [];
  const tap = eaten(r.recipeId, r.name, own, [r]);
  return [
    "item:" + r.recipeId,
    {
      entry: {
        fam: "food",
        of: { kind: "meal" },
        title: r.name,
        value: tap?.value ?? "× 1",
        ...(score ? { score } : {}),
        ...(strip.length > 0 ? { strip } : {}),
      },
      ...(tap ? { voce: tap.voce } : {}),
    },
  ];
}

/**
 * His schede and esercizi (Q-296 (a)): the Elenco's reads — the esercizi, the schede with
 * their esercizi, and each esercizio's sessions judged (its voto shut, `readExerciseJudged`).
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

/** Each esercizio's sessions as its uses (MOD-51): the day, and the minute its first set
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
