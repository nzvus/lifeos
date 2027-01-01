/**
 * The catalogs' rows, read once for Today · Library (every shelf, one search) and
 * for an area's Library (its shelves only, map D): foods scored per 100 kcal
 * against today's targets only when their list is shown. Server only.
 */
import type { Rack } from "@lifeos/core/engines/training";
import { COMPOUND_FIELDS } from "@lifeos/core/food/compounds";
import { doubts, kindDoubts } from "@lifeos/core/food/plausible";
import { ownEstimates } from "@lifeos/core/food/kinds";
import { overFood, typedKindsOf } from "@lifeos/core/food/typed-kinds";
import { readPreSessionUses } from "@lifeos/core/food/moment-read";
import { energyStrip, F } from "@lifeos/kit";
import type { requireOwner } from "@/app/_server/owner";
import type { getDb } from "@/app/_server/runtime";
import { addDays, type IsoDate } from "@lifeos/core/engines/time";
import {
  readFoodChoices,
  readEstimateSources,
  readFoodEstimates,
  OVER_BRANDS,
  readRecipeChoices,
  readPacks,
  type Pack,
} from "@lifeos/core/food/catalog";
import { readMicroTargets, type Body, type readClock } from "@lifeos/core/day";
import { readTargetsFor } from "@lifeos/core/energy";
import { foodScore } from "@/features/day/score";
import { foodPerEuro, valueRefOn } from "@lifeos/core/food/value-ref";
import {
  againstBest,
  dishBox,
  estimatesOf,
  linesData,
  mealBox,
  withWhy,
  type MealDrawn,
  type MealRefs,
} from "./meal-box";
import { brandScores, lineJudge, picksByFood } from "../brand-scores";
import { foodPreps, hasPreps } from "../day-brands";
import { eatenLine } from "@lifeos/core/food/choices";
import { saidByAll, titledWays, waysMean } from "@lifeos/core/food/ways";
import { originWord } from "@/i18n/food";
import { foodsCents, heldAndOwn, holdersOf } from "@/features/library/held";
import {
  hasFood,
  SNAPSHOT_FIELDS,
  weighed,
  type FoodChoice,
  type RecipeChoice,
} from "@lifeos/core/food/choices";
import {
  markedBy,
  preferredIds,
  USE_RULE,
  type UseRule,
} from "@lifeos/core/catalog/disused";
import { disusedFood, preferredFood } from "@lifeos/core/food/disused";
import { readArchived } from "@lifeos/core/catalog/archived";
import { asWeighed } from "@lifeos/core/food/edible";
import { readCooked } from "@lifeos/core/food/cook";
import { holdCooked } from "@lifeos/core/food/cooked-circle";
import type { MealFood } from "@/features/library/library";
import { areaSlug, inLibrary, typeAtSlug } from "@lifeos/core/kinds/catalog";
import { pageVerbs } from "@/features/objects/present";
import { NEW_FORMS } from "../../[area]/[type]/[id]/new-forms";
import { EQUIPMENT_WORDS, PATTERN_WORDS } from "@/i18n/training";
import { MUSCLE_WORDS } from "@/features/training/present";
import { readExerciseScores } from "@/features/training/session-score";
import { boxNutrients, mealKinds } from "@/features/food/composer";
import {
  readExerciseLog,
  disusedTraining,
  readExercises,
  readRoutines,
  type ExerciseChoice,
  type ExerciseSession,
} from "@lifeos/core/training";
import {
  LIBRARY_USE_DAYS,
  exerciseRows,
  foodRows,
  recipeRows,
  type FoodView,
  type LibraryRow,
  type MealInBox,
  type LibraryView,
} from "@/features/library/library";
import { archivedRow, withGone } from "./archived-rows";
import { heldAside, ownSources, readLabelSources, readMealSources } from "./own-sources";

type Db = Awaited<ReturnType<typeof getDb>>;
type Known = Awaited<ReturnType<typeof readClock>>;
type Owner = Awaited<ReturnType<typeof requireOwner>>;

export async function readLibrary(
  db: Db,
  owner: Owner,
  today: IsoDate,
  clock: Parameters<typeof readTargetsFor>[4],
  weights: Parameters<typeof foodScore>[5],
  scoreFoods: boolean,
  /** «Pasti salvati» shown: each row carries its box, to open in place (PAT-43). */
  openMeals = false,
  /** «Esercizi» shown: each row carries its score by session (A5; his 27 Nov). */
  scoreExercises = false,
  /**
   * An area's Library shows one list (his W-10, «molto lento»): only it is read and sent — the
   * meals also take the foods (their «Aggiungi un ingrediente»), the foods the meals («Usato in»).
   */
  only?: LibraryView,
  /**
   * One food's open box, read when it opens (`foodView`, W-10): its nutrients, «Usato in» and
   * doubts, and each brand's box; the list itself sends only what a shut row draws.
   */
  open?: string,
  /** His numbers of «preferito» and «disusato» (Q-315 (a)); unset, the defaults. */
  use: UseRule = USE_RULE,
  /** His gym's dumbbells (Q-361 (a)), for the exercises's scores; unset, the usual rack. */
  rack: Rack | null = null,
  /**
   * What the page already read (read-door 5e, Q-614 (a)): the clock row (its clock and his body
   * not read again), his foods and his exercises as this read reads them (the shelf's doubles
   * counted from the same rows).
   */
  given: {
    known?: Pick<Known, "clock" | "roleBounds" | "body">;
    foods?: FoodChoice[];
    exercises?: ExerciseChoice[];
  } = {},
) {
  const needFoods = only !== "exercises";
  const needExercises = !only || only === "exercises";
  const foods = needFoods
    ? (given.foods ??
      (await readFoodChoices(db, owner, today, LIBRARY_USE_DAYS, given.known)))
    : [];
  const [recipes, exercises, log, packs, preSession] = await Promise.all([
    needFoods
      ? // one with no food left too: in the list to be filled again or binned (W-244)
        readRecipeChoices(db, owner, today, foods, LIBRARY_USE_DAYS, true)
      : Promise.resolve([] as RecipeChoice[]),
    needExercises
      ? (given.exercises ?? readExercises(db, owner, today))
      : Promise.resolve([]),
    needExercises
      ? readExerciseLog(db, owner)
      : Promise.resolve(new Map<string, ExerciseSession[]>()),
    scoreFoods || openMeals
      ? readPacks(db, owner, today)
      : Promise.resolve(new Map<string, Pack[]>()),
    // each meal's uses before a session: its score in that moment beside its own (FD-51)
    openMeals
      ? readPreSessionUses(db, owner)
      : Promise.resolve(new Map<string, number>()),
  ]);
  // every ricetta its own meal (MOD-21): what holds a food, what a line holds
  const meals = titledWays(recipes);
  // each pack by its id: its name for a meal's line, its price per 100 for its cost (Q-53 (a))
  const packById = new Map([...packs.values()].flat().map((p) => [p.id, p]));
  // Read once for whichever list is judged: the foods per 100 kcal, the meals per porzione.
  const refs =
    scoreFoods || openMeals
      ? await readJudgeRefs(
          db,
          owner,
          today,
          clock,
          weights,
          foods,
          packById,
          scoreFoods,
          given.known?.body,
        )
      : null;
  // each saved stima's origins, as a food's (W-56): read only when he has one
  const mealEstimates = meals.flatMap((r) => (r.estimate ? [r.recipeId] : []));
  if (refs && openMeals && mealEstimates.length > 0)
    for (const [id, from] of await readMealSources(db, owner, mealEstimates))
      refs.sources.set(id, from);
  // the open food's label, and its brands' (MOD-12): one read more, on that box alone
  const ownRead =
    refs && open !== undefined
      ? { all: refs.sources, labels: await readLabelSources(db, owner, foods, open) }
      : undefined;
  const by = new Map(foods.map((f) => [f.key, f]));
  // each pack's «Valore per euro», 0–100, from its own price (his Q-55 (a))
  const valued = (key: string, ps: readonly Pack[]) => {
    const f = by.get(key);
    return ps.map((k) => {
      if (!f || !refs?.valueRef || !k.cents || !k.size) return k;
      // per 100 g as bought, the price's grams (FD-09)
      const x = foodPerEuro(
        { ...weighed(f), cents: ((k.cents * 100) / k.size).toFixed(2) },
        estimatesOf(f, refs),
        refs.targets,
        refs.micros,
      );
      return x === undefined
        ? k
        : { ...k, value: Math.round(100 * Math.min(1, x / refs.valueRef)) };
    });
  };
  // a brand's price per 100 from its cheapest priced pack, else its own (his Q-55 (a))
  const cheapest = (values: Record<string, number>, productId?: string) => {
    const per100 = (packs.get(productId ?? "") ?? []).flatMap((k) =>
      k.cents && k.size ? [(k.cents * 100) / k.size] : [],
    );
    return per100.length ? { ...values, cents: Math.min(...per100) } : values;
  };
  // One thing judged and drawn per 100 g: a food, or one of its brands (PAT-30, §130).
  // a number's origin in his words: a brand's own over its food's (his §224)
  const originsOf = (
    foodId: string | undefined,
    productId?: string,
    /** A confezione's own numbers: their origin is not its brand's. */
    over: Record<string, number> = {},
  ) => {
    if (!refs || !foodId) return undefined;
    const raw = {
      ...refs.sources.get(foodId),
      ...(productId ? refs.sources.get(productId) : {}),
    };
    return Object.fromEntries(
      Object.entries(raw).flatMap(([f, s]) => (f in over ? [] : [[f, originWord(s)]])),
    );
  };
  // a meal's line: its food's (or brand's) own score, as the day's rows show it (Q-184 (a); his
  // 1 Dec «quella cosa dei voti in ingredienti anche nell'elenco, al posto delle icone»)
  const lineScore = (food: FoodChoice | undefined) => {
    // the same judge as the food's own row (one truth), read here even where the foods list is not
    const sc = refs ? lineJudge(food, refs) : undefined;
    return sc ? withWhy(sc) : undefined;
  };
  // its score alone: what a shut row and the brand picked first need (§130, W-10)
  const scoreOf = (
    key: string,
    values: Record<string, number>,
    id: string | undefined,
    group?: string,
    /** What its estimates are read from (a confezione's own are over its brand's). */
    from = refs,
  ) => {
    const choice = by.get(key);
    return scoreFoods && refs && id
      ? foodScore(
          // judged as he weighs it, its price's grams (FD-09); drawn per 100 g eaten
          asWeighed(
            Object.fromEntries(Object.entries(values).map(([k, v]) => [k, String(v)])),
            choice?.edible,
          ),
          choice ? estimatesOf(choice, from!) : refs.estimates.get(id),
          refs.targets,
          refs.micros,
          group,
          weights,
          refs.valueRef,
        )
      : undefined;
  };
  const judge = (
    key: string,
    values: Record<string, number>,
    id: string | undefined,
    group?: string,
    /** A confezione's own label values over its brand's (FD-01, Q-153 (a)): drawn and judged. */
    over?: Record<string, number>,
  ) => {
    const choice = by.get(key);
    const label = Object.fromEntries(
      Object.entries(over ?? {}).map(([k, v]) => [k, String(v)]),
    );
    // its kinds and micros are read from the estimates, not from the label's values beside them
    const est = ownEstimates(label);
    const brandId = choice?.productId;
    const from =
      refs && est && brandId
        ? {
            ...refs,
            estimates: new Map(refs.estimates).set(
              brandId,
              overFood(refs.estimates.get(brandId), est),
            ),
          }
        : refs;
    const sc = scoreOf(key, values, id, group, from);
    // per 100 g eaten, as its label says and its tiles edit (FD-09): no share on it here
    const own = choice && { ...choice };
    if (own) delete own.edible;
    const drawn =
      own && (over || choice?.edible)
        ? new Map(by).set(key, {
            ...own,
            per100: { ...own.per100, ...label },
            ...(est ? { estimates: overFood(own.estimates, est) } : {}),
          })
        : by;
    return {
      ...(sc ? { score: withWhy(sc) } : {}),
      // all a meal's box shows, per 100 g: micros and limits too (his §217–§218)
      data: refs
        ? {
            ...linesData(
              [{ key, quantity: "100" }],
              drawn,
              from!,
              originsOf(id, choice?.productId ?? undefined, over),
              true,
            ),
            ...ownSources(ownRead, choice?.productId ?? id, over),
          }
        : boxNutrients(values, mealKinds([{ key, quantity: "100" }], drawn)),
      ...(values["nova"] ? { nova: values["nova"] } : {}),
    };
  };
  // «Usato in» (his §217, §200): each meal with this food or one of its brands, and how much
  const usedIn = (foodKey: string) =>
    meals.flatMap((rc) => {
      const q = rc.parts
        .filter((p) => p.key === foodKey || p.key.startsWith(foodKey + ":"))
        .reduce((n, p) => n + Number(p.quantity), 0);
      return q > 0
        ? [
            {
              key: rc.key,
              name: rc.name,
              quantity: q,
              href: inLibrary("pasti", rc.recipeId),
            },
          ]
        : [];
    });
  const idOf = (r: LibraryRow) => r.href?.split("/").at(-1);
  // the open food's whole box (W-10): its own and each brand's, as the list used to send them
  const boxOf = (r: LibraryRow) => {
    const id = idOf(r);
    const own = judge(r.key, r.values, id, r.of?.["group"]);
    const used = usedIn(r.key);
    // its values that cannot sit together, label and estimates (FD-08, his §227 (2))
    const choice = by.get(r.key);
    // its preps, as a line's on the day (one builder, Q-336 (a))
    const preps = choice && refs ? foodPreps(choice, refs) : null;
    const numbers = (c: FoodChoice | undefined) =>
      Object.fromEntries(
        Object.entries({ ...c?.per100, ...c?.estimates })
          .map(([k, x]) => [k, Number(x)] as const)
          .filter(([, x]) => Number.isFinite(x)),
      );
    const brands = r.products ?? [];
    const odd = [
      ...doubts(numbers(choice), brands.length ? [] : typedKindsOf(choice?.estimates)),
      // with brands a kind typed is a marca's, over that marca's macro: said by its name among more
      ...brands.flatMap((p) => {
        const c = by.get(p.key);
        return kindDoubts(numbers(c), typedKindsOf(c?.estimates)).map((d) =>
          brands.length > 1 ? { ...d, of: p.name } : d,
        );
      }),
    ];
    // with brands, its kcal and label values are their mean, and each estimate one of them holds
    // (ADR-0068): read-only on the food
    const held =
      refs && r.products?.length
        ? [
            ...new Set([
              ...SNAPSHOT_FIELDS,
              ...r.products.flatMap((p) =>
                Object.keys(refs.estimates.get(p.id ?? "") ?? {}).filter((f) =>
                  OVER_BRANDS.has(f),
                ),
              ),
            ]),
          ]
        : null;
    return {
      food: {
        data: heldAside(own.data, held),
        ...(held ? { held } : {}),
        ...(own.nova ? { nova: own.nova } : {}),
        ...(used.length ? { usedIn: used } : {}),
        ...(odd.length ? { doubts: odd } : {}),
        ...(preps ? { stati: preps } : {}),
        ...(choice?.intake
          ? {
              intake: {
                doseName: choice.intake.doseName,
                per100: Object.fromEntries(
                  COMPOUND_FIELDS.flatMap((f) => {
                    const v = refs?.estimates.get(id ?? "")?.[f];
                    return v === undefined ? [] : [[f, Number(v)]];
                  }),
                ),
              },
            }
          : {}),
      },
      // its score's «valore» from its cheapest priced pack (his Q-55 (a)); each brand read
      // against the best of the others (VIS-113, the W-41 study: «another marca»)
      products: againstBest(
        (r.products ?? []).map((p) => {
          // a confezione with its own label values is its own box when picked (Q-153 (a))
          const own = (packs.get(p.id ?? "") ?? []).filter((k) => k.values);
          return {
            key: p.key,
            name: p.name,
            ...judge(p.key, cheapest(p.values, p.id), id, r.of?.["group"]),
            ...(own.length
              ? {
                  packs: Object.fromEntries(
                    own.map((k) => {
                      const j = judge(
                        p.key,
                        {
                          ...p.values,
                          ...k.values,
                          ...(k.cents && k.size
                            ? { cents: (k.cents * 100) / k.size }
                            : {}),
                        },
                        id,
                        r.of?.["group"],
                        k.values,
                      );
                      return [
                        k.id,
                        { data: j.data, ...(j.score ? { score: j.score } : {}) },
                      ];
                    }),
                  ),
                }
              : {}),
          };
        }),
      ),
    } satisfies FoodView;
  };
  const picks = picksByFood(
    meals.flatMap((rc) =>
      rc.parts.map((p) => ({ food: p.key.split(":")[0]!, stati: p.stati })),
    ),
  );
  const listRow = (r: LibraryRow) => {
    const id = idOf(r);
    // not judged here (the meals's shelf): its brands still carry their packs (Q-53 (a))
    // and, for a food on some line, the score each would give that line (W-214, Q-646 (a))
    if (!scoreFoods) {
      const mine = refs && r.foodId ? picks.get(r.foodId) : undefined;
      return r.products
        ? {
            ...r,
            products: r.products.map((p) => ({
              ...p,
              ...(p.id && packs.get(p.id) ? { packs: packs.get(p.id)! } : {}),
              ...(mine ? { scores: brandScores(p.key, by, refs!, mine) } : {}),
            })),
          }
        : r;
    }
    const own = judge(r.key, r.values, id, r.of?.["group"]);
    // A food opens in place (PAT-30 level 1, Deliver ③); each brand redraws it when picked (§130).
    // Shut it draws its score and strip; the rest is read on open (`boxOf`, W-10).
    return {
      ...r,
      ...(own.score ? { score: own.score } : {}),
      food: { strip: energyStrip(own.data) },
      ...(refs && by.has(r.key) && hasPreps(by.get(r.key)!)
        ? { prepped: true as const }
        : {}),
      ...(r.products
        ? {
            products: r.products.map((p) => {
              const sc = scoreOf(p.key, cheapest(p.values, p.id), id, r.of?.["group"]);
              return {
                ...p,
                ...(p.id && packs.get(p.id)
                  ? { packs: valued(p.key, packs.get(p.id)!) }
                  : {}),
                ...(sc && sc.value !== null ? { voto: sc.value } : {}),
              };
            }),
          }
        : {}),
    };
  };
  if (open !== undefined) {
    const r = foodRows(foods).find((x) => x.foodId === open);
    const none: LibraryRow[] = [];
    return {
      lists: { foods: none, meals: none, exercises: none },
      opened: r && scoreFoods ? boxOf(r) : null,
      // its shut row too, as the list draws it: a barcode's preview draws the box from both (Q-464)
      row: r ? listRow(r) : null,
    };
  }
  // the foods that are a cooked dish, each with its ricetta: read only when he has one (Q-693 (a))
  const cooked = await readCooked(db, owner, today, foods);
  const food = foodRows(foods).map((f): LibraryRow => {
    const c = cooked.get(f.foodId ?? "");
    const r = listRow(f);
    return c
      ? {
          ...r,
          cooked: {
            name: c.name,
            grams: c.grams,
            ...(c.live ? { href: inLibrary("pasti", c.recipeId) } : {}),
            ...(c.changed ? { changed: true } : {}),
          },
        }
      : r;
  });
  // one way of a meal, whole: its box, its lines
  const mealOf = (
    recipe: RecipeChoice,
    box: MealDrawn,
  ): Pick<LibraryRow, "score" | "unscored"> & { meal: MealInBox } => {
    const lines =
      recipe.estimate === undefined
        ? ingredientsOf(
            recipe,
            meals,
            by,
            packById,
            // each line's score after its preset preps, as its day's line (Q-410 (a))
            (line) => lineScore(eatenLine(line, by)),
          )
        : null;
    return {
      ...(box.score ? { score: box.score } : {}),
      ...(box.unscored ? { unscored: box.unscored } : {}),
      meal: {
        id: recipe.recipeId,
        estimate: recipe.estimate !== undefined,
        data: box.data,
        details: box.details,
        parts: box.parts,
        ...(lines
          ? {
              ingredients: lines,
              heldIn: [
                ...holdersOf(recipe.recipeId, meals),
                ...holdCooked(recipe.recipeId, meals, cooked),
              ],
            }
          : { usedIn: holding(recipe.recipeId) }),
      },
    };
  };
  // «Usato in» of a stima, as a food's: each pasto whose line it is, and its × k (W-56)
  const holding = (id: string) =>
    meals.flatMap((m) =>
      (m.parents ?? []).flatMap((p) =>
        p.id === id
          ? [
              {
                key: m.key,
                name: m.name,
                quantity: p.k,
                href: inLibrary("pasti", m.recipeId),
              },
            ]
          : [],
      ),
    );
  const heldNames = (m: { meal: MealInBox }) =>
    (m.meal.ingredients?.held ?? []).map((h) => h.name);
  const meal = (only && only !== "meals" ? [] : recipeRows(recipes, foods)).map(
    (r, i): LibraryRow => {
      const recipe = recipes[i]!;
      const found = (names: string[]) =>
        names.length ? { also: [r.also, ...names].filter(Boolean).join(" ") } : {};
      if (!recipe.ways) {
        if (!openMeals || !refs) return r;
        const own = mealOf(recipe, mealBox(recipe, by, { ...refs, preSession }));
        return { ...r, ...found(heldNames(own)), ...own };
      }
      // a dish: its numbers its ricette's mean, by use (Q-567 (a)); each found by its name
      const ways = recipe.ways;
      const values = recipeRows(ways, foods).map((w) => w.values);
      const weighed = (of: (i: number) => Record<string, number>) =>
        waysMean(ways.map((w, k) => ({ weigh: w.weigh, values: of(k) })));
      const row = {
        ...r,
        values: saidByAll(
          values,
          weighed((k) => values[k]!),
        ),
      };
      const names = ways.map((w) => w.name);
      if (!openMeals || !refs) return { ...row, ...found(names) };
      const box = dishBox(recipe, by, { ...refs, preSession });
      const own = ways.map((w, k) => ({
        name: w.name,
        values: values[k]!,
        ...mealOf(w, box.ways![k]!),
      }));
      const { cents } = weighed((k) => {
        const g = own[k]!.meal.ingredients;
        const c = g ? foodsCents([...g.held.flatMap((h) => h.foods), ...g.own]) : 0;
        return c > 0 ? { cents: c } : ({} as Record<string, number>);
      });
      return {
        ...row,
        ...found([...names, ...own.flatMap(heldNames)]),
        ...(box.score ? { score: box.score } : {}),
        ...(box.unscored ? { unscored: box.unscored } : {}),
        meal: {
          id: recipe.recipeId,
          estimate: false,
          data: box.data,
          details: box.details,
          parts: box.parts,
          ways: own,
          ...(cents ? { cents } : {}),
        },
      };
    },
  );
  // the routines each exercise is in (REL-22), for its box — and what keeps it in the list
  const routines = needExercises ? await readRoutines(db, owner, today, exercises) : [];
  const exercise = exerciseRows(
    // its muscles in words for its tiles (ATT-44), each with its key for its «cos'è» (Q-375)
    exercises.map((x) => ({
      ...x,
      muscles: x.muscles.map((m) => ({ key: m, word: MUSCLE_WORDS[m] ?? m })),
    })),
    log,
    (d) => F.Day(d),
    (x) => [
      ...(x.pattern ? [PATTERN_WORDS[x.pattern] ?? x.pattern] : []),
      ...(x.equipment ? [EQUIPMENT_WORDS[x.equipment] ?? x.equipment] : []),
    ],
    routines,
    // «Più usati»: its sessions in the last 30 days, as the foods (§241 (k))
    addDays(today, -LIBRARY_USE_DAYS),
  );
  // its score shut = its last session's; open, the picked session's, read on open (`exerciseView`,
  // one truth for both; W-10: each session's score with its «Perché?» was 61 % of the list)
  const scores =
    scoreExercises && weights
      ? await readExerciseScores(db, owner, exercises, today, weights, rack)
      : null;
  const judged = scores
    ? exercise.map((r) => {
        const v = scores.get(r.key) ?? [];
        return v.length && r.exercise ? { ...r, score: v[0]!.score } : r;
      })
    : exercise;
  // what he hardly uses, set apart under «Disusati» (MOD-20, Q-300 (a)); nothing written
  // — the gym's types too (his W-78), each by its own life
  const away = new Set([
    ...disusedFood(foods, recipes, today, [], use),
    ...disusedTraining(exercises, routines, today, [], use),
  ]);
  // — and his preferiti by use, the five of each type (Q-313 (a)): a star on the row
  const marked = markedBy(
    away,
    new Set([
      // the add's own stars: a pasto with no food is not offered there (W-244)
      ...preferredFood(foods, recipes.filter(hasFood), today, use),
      ...preferredIds(exercises, today, use),
    ]),
  );
  const apart = <R extends LibraryRow>(rows: R[]) =>
    rows.map((r) => ({ ...r, ...marked(r.key) }));
  // the archived, under the same chip with the bin (Q-465 (D1)): read apart, never in the add
  // — and those of a live thing, in its box: only where its list is shown
  const shelved = await readArchived(db, owner, [
    ...(needFoods ? ["food", "recipe"] : []),
    ...(!only || only === "foods" ? ["product", "format"] : []),
    ...(!only || only === "meals" ? ["recipe_way"] : []),
    ...(needExercises ? ["exercise"] : []),
  ]);
  const binned = (catalog: string) =>
    shelved.filter((a) => a.catalog === catalog).map(archivedRow);
  return {
    lists: {
      foods: withGone(withObjects(apart(food)), shelved).concat(binned("food")),
      meals: withGone(withObjects(apart(meal)), shelved).concat(binned("recipe")),
      exercises: withObjects(apart(judged)).concat(binned("exercise")),
    } satisfies Record<LibraryView, unknown>,
    opened: null as FoodView | null,
    row: null as LibraryRow | null,
  };
}

/**
 * Each row's object, read from its page's address (`/{area}/{type}/{id}`, PAT-04): its type, id
 * and the verbs its page offers, for its box's actions row (PAT-101, MOD-20).
 */
function withObjects(rows: LibraryRow[]): LibraryRow[] {
  return rows.map((r) => {
    const [, , slug, id] = (r.href ?? "").split("/");
    const t = slug ? typeAtSlug(slug) : null;
    if (!t || !id) return r;
    return {
      ...r,
      obj: {
        type: t.key,
        id,
        typeName: t.name,
        verbs: pageVerbs(t, NEW_FORMS[t.key]?.from ?? [], rows.length > 1),
        newHref: `/${areaSlug(t)}/${slug}/nuovo`,
      },
    };
  });
}

/** A meal's «Ingredienti» band (§169): each held meal's foods, then its own, with their words. */
function ingredientsOf(
  recipe: RecipeChoice,
  recipes: readonly RecipeChoice[],
  by: ReadonlyMap<string, FoodChoice>,
  packById: ReadonlyMap<string, Pack> = new Map(),
  scoreFor?: (line: { key: string; stati?: string[] }) => MealFood["score"],
) {
  const g = heldAndOwn(recipe, recipes);
  const food = (x: {
    key: string;
    quantity: number;
    format?: string;
    stati?: string[];
    gone?: string;
  }): MealFood[] => {
    const f = by.get(x.key) ?? recipe.parts.find((p) => p.key === x.key)?.mealEstimate;
    const pack = x.format ? packById.get(x.format) : undefined;
    const score = f && scoreFor?.(x);
    // its pack's own price when it names one, else FD-81's (W-40 zone 5)
    const cents =
      pack?.cents && pack.size
        ? (pack.cents / pack.size) * 100
        : f?.per100["cents"]
          ? Number(f.per100["cents"])
          : null;
    return f
      ? [
          {
            key: x.key,
            name: f.name,
            brand: f.brand,
            ...(pack ? { pack: { id: pack.id, name: pack.name } } : {}),
            quantity: x.quantity,
            unit: f.unit,
            ...(f.foodId ? { href: inLibrary("cibi", f.foodId) } : {}),
            ...(cents ? { centsPer100: cents } : {}),
            ...(score ? { score } : {}),
            ...(x.stati ? { stati: x.stati } : {}),
            ...(x.gone ? { gone: x.gone } : {}),
          },
        ]
      : [];
  };
  return {
    held: g.held.map((h) => ({ ...h, foods: h.foods.flatMap(food) })),
    own: g.own.flatMap(food),
  };
}

/**
 * What a food and a meal are judged with (Q-291 (a): one truth for the Library, the add and a
 * meal's lines): his targets and micros, each food's estimates and the brands's own (his §224),
 * each pack's price per 100 (Q-53 (a)), «Valore per euro»'s full value (Q-55 (a)), his weights.
 * `sources`: where each estimate comes from, only where it is shown (a food's box).
 */
export async function readJudgeRefs(
  db: Db,
  owner: Owner,
  today: IsoDate,
  clock: Parameters<typeof readTargetsFor>[4],
  weights: MealRefs["weights"] | undefined,
  foods: readonly FoodChoice[],
  packById: ReadonlyMap<string, Pack>,
  sources: boolean,
  /** His body as the page's clock row read it (`readClock`): no read of the settings (5e). */
  body?: Body,
) {
  const ids = foods.flatMap((f) =>
    f.productId ? [f.productId] : f.foodId ? [f.foodId] : [],
  );
  const [targets, micros, estimates, from] = await Promise.all([
    readTargetsFor(db, owner, today, today, clock, body),
    readMicroTargets(db, owner, today, body),
    readFoodEstimates(db, owner, ids, foods),
    sources ? readEstimateSources(db, owner, ids, foods) : Promise.resolve(new Map()),
  ]);
  return {
    targets,
    micros,
    estimates,
    sources: from as Map<string, Record<string, string>>,
    // «Valore per euro» full at the 80th percentile of his own priced foods (his Q-55 (a)), the
    // week's where it is stored: one yardstick a day on every screen (W-286)
    valueRef: valueRefOn(foods, estimates, targets, micros) as number | undefined,
    packCents: new Map(
      [...packById.values()].flatMap((p) =>
        p.cents && p.size ? [[p.id, ((p.cents * 100) / p.size).toFixed(2)] as const] : [],
      ),
    ),
    ...(weights ? { weights } : {}),
  };
}
