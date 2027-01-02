"use client";
/**
 * A list of the Library (PAT-43): the ingredients, the meals saved or the exercises of an area's
 * Library, whose own shelves switch above it as links. One head for every list (his W-21): the
 * search with «+» beside it, then the sort band — the type's declared keys (`list.sort` of its
 * registry entry, MOD-02), each both ways (PAT-42); each row shows the sort's number. No index
 * of every catalog any more: «Tutto» is gone (W-07).
 */
import { CRITERION_SOURCES } from "@/features/food/lines-score";
import { lazy, useState, type ReactNode } from "react";
import {
  Box,
  Collection,
  F,
  ListHead,
  PlanBox,
  ShutBox,
  energyStrip,
  type CollectionPick,
  type PlanAction,
  SHUT_ROW,
  Section,
  withSource,
} from "@lifeos/kit";
import { useObjectVerbs, type VerbServer } from "@/features/objects/use-object-verbs";
import { common } from "@/i18n/common";
import { add } from "@/i18n/add";
import { food } from "@/i18n/food";
import { training } from "@/i18n/training";
import { FoodPlanBox, UsedIn } from "./boxes";
import { numberSources } from "@/features/box/number-source";
import { typedField } from "@/features/box/typed-field";
import { turnFact } from "@/features/box/turn-fact";
import { weightFact } from "@/features/box/weight-fact";
import { GRAMS_FIELD } from "@lifeos/core/food/meal-estimate";
import { useLater } from "@/features/later";
import { daysGiven } from "./days-place";
import { LibraryMealBox, mealPrice } from "./MealIngredients";
import { undoOf } from "@/features/add/things-view";
import { askField } from "@/features/day/day-toast";
import { addOnce, makeOnce } from "@/features/add/one-add";
import { useCook } from "./cook";
import { MakeInPlace } from "./MakeInPlace";
import { useGone } from "./gone";
import { joined, likeness, toldApart, useJoin } from "./way-of";
import { heldAs, heldWays, MealWays, type WayRow, type WayVerbs } from "./ways";
import { mealPlan } from "@/features/box/meal";
import { catalogType } from "@lifeos/core/kinds/catalog";
import { WAY_FIELD } from "@lifeos/core/kinds/object-types";
import { disusedFilter, thingMark } from "@lifeos/core/catalog/disused";
import {
  canLog,
  firstPick,
  headValue,
  nameOfId,
  collectionRows,
  SORTS,
  type LibraryRow,
  type MealInBox,
  type SortKey,
} from "./library";

// an esercizio's box is the Corpo's alone: no list of foods waits for its script (W-237); it comes once
// the list is drawn, so the move to the Corpo finds it, also where the network is lost on the way
const loadExercise = () => import("./exercise-box");
const ExercisePlanBox = lazy(() =>
  loadExercise().then((m) => ({ default: m.ExercisePlanBox })),
);

const w = food.meal;
const W = common.list;
/** What «+» makes in place, by list. */
const MAKES = {
  foods: "cibo",
  meals: "pasto",
  exercises: "exercise",
  intakes: "intake",
} as const satisfies Record<Tab, string>;
const NEW_WORD: Record<Tab, string> = {
  foods: food.make.cibo,
  intakes: food.make.assunzione,
  meals: food.make.pasto,
  exercises: training.exercise.make.add,
};
/** Each list's word, its catalog type (whose sort keys it reads) and where one is made. */
const TABS = {
  foods: { label: "Ingredienti", type: "food" },
  // the ingredients presa a dosi (FD-64, Q-132 (a), Q-145 (a)): the same rows and boxes
  intakes: { label: "Assunzioni", type: "intake_item" },
  meals: { label: "Pasti salvati", type: "recipe" },
  exercises: { label: "Esercizi", type: "exercise" },
} as const;
type Tab = keyof typeof TABS;
/** The drawing of a list's rows and shelf (the board: kind ingredient, recipe, exercise). */
const SHELF_OF: Record<Tab, { fam: "food" | "train"; kind: string }> = {
  foods: { fam: "food", kind: "ingredient" },
  intakes: { fam: "food", kind: "ingredient" },
  meals: { fam: "food", kind: "recipe" },
  exercises: { fam: "train", kind: "exercise" },
};

export function Library({
  foods,
  meals,
  exercises,
  view,
  server,
  find,
  way,
  stamp,
}: {
  /** The verbs' server side (server actions from the page), for each box's actions row. */
  server: VerbServer;
  /** The page's render (a save refreshes it): an open box read on open reads itself again. */
  stamp?: string;
  /** The search to start with; the row named exactly so starts open (his §210). */
  find?: string;
  /** The ricetta he came for (`?apri=`), on when its dish opens. */
  way?: string;
  foods: LibraryRow[];
  meals: LibraryRow[];
  exercises: LibraryRow[];
  /** The list shown. */
  view: Tab;
}) {
  return (
    <List
      lists={{ foods, intakes: foods.filter((f) => f.intake), meals, exercises }}
      tab={view}
      server={server}
      {...(find ? { find } : {})}
      {...(way ? { way } : {})}
      {...(stamp ? { stamp } : {})}
    />
  );
}

/**
 * A row's entry: a row that opens in place keeps its page for the icon beside its doors. `sub`
 * false when its open box lists what the line only counts (a food's brands, §129).
 */
function row(tab: Tab, r: LibraryRow, value: string | null, sub = true) {
  return {
    ...SHELF_OF[tab],
    of: tab === "meals" ? { kind: "meal" } : (r.of ?? {}),
    title: r.name,
    ...(sub && r.sub ? { meta: r.sub } : {}),
    ...(value === null ? {} : { value }),
    ...(r.href ? { href: r.href } : {}),
    ...(r.score ? { score: r.score } : {}),
    ...(r.unscored ? { unscored: r.unscored } : {}),
    // a preferito's star, a disusato's dimmed row (Q-314 (a))
    ...thingMark(r, common.list.mark),
  };
}

/** An entry with no page link (a row picked, not followed). */
function withoutHref<T extends { href?: string }>(e: T): Omit<T, "href"> {
  const { href: _href, ...rest } = e;
  return rest;
}

/** One shelf's list: its search, its sort, the sort's number on each row. */
function List({
  lists,
  tab,
  server,
  find,
  way,
  stamp,
}: {
  lists: Record<Tab, LibraryRow[]>;
  tab: Tab;
  server: VerbServer;
  find?: string;
  way?: string;
  stamp?: string;
}) {
  const verbs = useObjectVerbs(server);
  const join = useJoin(server, verbs.say);
  const cook = useCook(server, verbs);
  useLater(loadExercise, { wanted: true });
  /** The meal drawn in this one, picked and not joined yet. */
  const pickedMeal = (r: LibraryRow) => {
    const other = r.meal && join.pickedIn(r.meal.id);
    return other && lists.meals.find((x) => x.meal?.id === other.id);
  };
  const gone = useGone();
  const [query, setQuery] = useState(find ?? "");
  // the row he came for, open at once (his §210); the one just made in place too (K2)
  const [openName, setOpenName] = useState(find);
  // the ricetta he came for, on when its dish opens (MOD-21): by its address, or from a line
  const [cameFor, setCameFor] = useState(way);
  const opened = (r: LibraryRow) => ({
    ...(openName && r.name.toLowerCase() === openName.toLowerCase()
      ? { startOpen: true }
      : {}),
    // a long press on its title renames it (his §241 (e))
    ...(r.obj && verbs.rename
      ? { onRename: (name: string) => verbs.rename!(r.obj!.type, r.obj!.id, name) }
      : {}),
  });
  // «+» at the head of a list (VIS-110, his §233): made, its own box opens
  const made = (name: string) => {
    setOpenName(name);
    setQuery(name);
  };
  // the type's declared keys (MOD-66); the pick held here: each row's number says the key on
  const keys = catalogType(TABS[tab].type)!.list.sort;
  const makes = MAKES[tab];
  const [pick, setPick] = useState<CollectionPick>(() => firstPick(keys));
  const sort = pick.sort as SortKey;
  // each food's brands, for a meal line's brand held (his §311, Q-51 (a))
  const brandsOf = new Map(
    lists.foods.flatMap((f) =>
      f.foodId && f.products?.length
        ? [
            [
              f.foodId,
              {
                marche: f.products.flatMap((p) =>
                  p.id
                    ? [
                        {
                          id: p.id,
                          name: p.name,
                          values: p.values,
                          ...(p.scores ? { scores: p.scores } : {}),
                          packs: (p.packs ?? []).map((k) => ({
                            id: k.id,
                            name: k.name,
                            ...(k.cents ? { cents: k.cents } : {}),
                            ...(k.size ? { size: k.size } : {}),
                          })),
                        },
                      ]
                    : [],
                ),
              },
            ] as const,
          ]
        : [],
    ),
  );
  const value = (r: LibraryRow): string | null => headValue(r, sort, tab);
  // a thing as the list draws it shut, inside another's box (PAT-110; Q-381 (a), Q-630 (a)): no
  // page link, the place takes the tap (it picks, or goes to it)
  const shut = (x: LibraryRow, number = value(x)) => (
    <ShutBox
      entry={{
        ...withoutHref(row(tab, x, number, false)),
        ...(x.food
          ? { strip: x.food.strip }
          : x.meal
            ? { strip: energyStrip(x.meal.data) }
            : {}),
      }}
    />
  );
  const logAction = (id: string, name: string): PlanAction => ({
    key: "log",
    label: w.log,
    icon: "log",
    onClick: async () => {
      const { now, revert } = server.log!;
      const key = "item:" + id;
      const why = await askField(
        async () => {
          // tapped again after a lost answer, it is the same one (ADR-0070)
          const p = await addOnce(["now", key], (made) => now(key, { id: made }));
          return p && "id" in p ? p : null;
        },
        (p) => verbs.say(name + " · " + add.inPlace.logged, undoOf(revert, p)),
      );
      if (why !== null) verbs.say(why);
    },
  });
  // Each box's actions row (PAT-101): its object's verbs (MOD-20), «Altro» gone.
  // a dish's ricette, as it will be with the one picked to join in it (PA-06)
  const waysCount = (id: string) => {
    const dish = lists.meals.find((x) => x.meal?.id === id);
    const its = dish && pickedMeal(dish);
    return (its ? joined(dish, its).row : dish)?.meal?.ways?.length ?? 1;
  };
  // each its closed box, as the list draws it shut (Q-381 (a), PAT-109), the most used first
  const othersOf = (r: LibraryRow) => {
    const names = lists[tab].map((x) => x.name);
    return (
      [...lists[tab]]
        // a meal's: the ones most like it first (its foods they share), then the most used
        .sort((a, b) => likeness(r, b) - likeness(r, a) || b.uses - a.uses)
        .flatMap((x) =>
          x.obj && x.key !== r.key
            ? [
                {
                  id: x.obj.id,
                  name: x.name,
                  // a meal's: no number, and cut where two alike differ, not at the end
                  node: r.meal
                    ? shut({ ...x, name: toldApart(x.name, names) }, null)
                    : shut(x, value(x)),
                  ...(x.archived ? { archived: true as const } : {}),
                },
              ]
            : [],
        )
    );
  };
  const acts = (r: LibraryRow): PlanAction[] => {
    const o = r.obj;
    if (!o) return [];
    const others = othersOf(r);
    const mine =
      r.meal && !r.archived
        ? join.actions({ id: o.id, title: r.name, ways: waysCount(o.id) }, others)
        : [];
    // one drawn in it: only «do it» and «leave it»
    if (mine.length === 2) return mine;
    return gone.beside(r, (x) => nodeOf(x), [
      ...mine,
      ...verbs.actions(
        { ...o, title: r.name, others, ...(r.archived ? { archived: true } : {}) },
        r.meal ? o.verbs.filter((v) => v !== "merge") : o.verbs,
      ),
    ]);
  };
  const addWay = server.meal?.way;
  const wayVerbs: WayVerbs | undefined = addWay &&
    verbs.rename &&
    verbs.editValue && {
      add: async (dish, name, from) => {
        const made = makeOnce(["way", dish, name], (id) => addWay(dish, name, from, id));
        const no = await verbs.saved(made);
        const a = no === null ? await made : null;
        return a?.ok && a.made ? { made: a.made } : { refused: no ?? "" };
      },
      rename: (id, name, first) =>
        first
          ? verbs.editValue!("recipe", id, WAY_FIELD, name)
          : verbs.rename!("recipe_way", id, name),
      // unused it goes, used it is archived, one toast says which (MOD-20)
      bin: (id, title) => {
        const t = {
          type: "recipe_way",
          id,
          title,
          others: [],
          newHref: "",
          typeName: "",
        };
        const [a] = verbs.actions(t, ["delete"]);
        if (a && "onClick" in a) a.onClick();
      },
    };
  const priceOf = (meal: MealInBox) => {
    const price = meal.ingredients && mealPrice(meal.ingredients);
    return price ? { price } : {};
  };
  // a stima's box is typed as a food's (W-56): every measure, limit, kind and micro, its price
  const mealEstimateBox = (r: LibraryRow, meal: MealInBox) => {
    const set = verbs.editEstimate;
    const cents = r.values["cents"];
    const v = cents === undefined ? "+ €" : F.num(cents / 100, "€");
    const say = verbs.editSource;
    return {
      asks: true,
      data: withSource(
        meal.data,
        numberSources(meal.data.sources, say && ((field, to) => say(meal.id, field, to))),
      ),
      facts: [
        weightFact(
          r.values[GRAMS_FIELD] ?? null,
          set && ((n: number) => set(meal.id, GRAMS_FIELD, n)),
        ),
        turnFact(
          "recipe",
          verbs.turn && r.values[GRAMS_FIELD]
            ? (to) => verbs.turn!(meal.id, to)
            : undefined,
        ),
      ],
      factsLabel: r.name,
      ...(meal.usedIn
        ? {
            usedIn: (
              <UsedIn used={meal.usedIn} amount={(k) => "×\u00a0" + F.input(k, 2)} />
            ),
          }
        : {}),
      price: {
        v,
        w: "",
        ...(set
          ? {
              edit: {
                value: cents === undefined ? NaN : cents / 100,
                asks: cents === undefined,
                label: common.doors.cost,
                save: (n: number) => set(meal.id, "cents", Math.round(n * 100)),
              },
            }
          : {}),
      },
      ...(set
        ? {
            save: (key: string, n: number) => {
              const field = typedField(key);
              return field === "na"
                ? Promise.resolve(food.brands.sodium)
                : set(meal.id, field, n);
            },
          }
        : {}),
    };
  };
  // a meal's box: its own, or a dish's with the ricetta on (`MealWays` hands both)
  const mealNode = (
    r: LibraryRow,
    ways: WayRow = {},
    log?: { id: string; name: string },
    joining = false,
    dish = r,
  ) => {
    const meal = r.meal!;
    // the ricetta on: the one «Registra» logs, and the one an ingrediente is made of
    const on = log?.id ?? meal.id;
    const cooking = cook.box(dish);
    if (cooking) return cooking;
    return (
      // A meal opens in place (PAT-43): the one meal box; its page from the doors' row.
      <LibraryMealBox
        id={meal.id}
        {...daysGiven(server, verbs)}
        {...(joining
          ? {}
          : {
              thing: {
                ...{ id: dish.meal!.id, title: dish.name, empty: !canLog(meal) },
                ...(log && log.id !== dish.meal!.id ? { as: log.id } : {}),
              },
            })}
        groups={meal.ingredients}
        server={server.meal}
        {...opened(r)}
        // the Library's row (PAT-110): a list of one type, no icon in the head open (his §178, VIS-30)
        {...SHUT_ROW}
        // the filter between the measures and the score (his §181, §189)
        sources={CRITERION_SOURCES}
        // No foods as a sentence under its name: the bar shows them (his §157, VIS-106).
        entry={row(tab, r, value(r), false)}
        data={meal.data}
        {...(meal.estimate
          ? mealEstimateBox(r, meal)
          : {
              ...priceOf(meal),
              ...{ facts: joining ? [] : cook.weight(meal), factsLabel: r.name },
            })}
        {...ways}
        {...(joining || cook.reopened(dish) ? { startOpen: true } : {})}
        // «Registra» an icon beside «?» and the trash; «Cambia i cibi» and «Parti da» gone:
        // its foods change in place (his §167).
        actions={[
          // logged now in one tap, «Annulla» in the toast (PAT-60, Q-178 (a)): no form
          // — nothing to log in one with no food left (W-244)
          ...(server.log && canLog(meal) && !joining
            ? [logAction(on, log?.name ?? r.name)]
            : []),
          ...(!meal.estimate && canLog(meal) && !joining ? cook.keys(on) : []),
          ...acts(r).filter((a) => a.key !== "startFrom"),
        ]}
        words={
          meal.estimate
            ? { kinds: food.brands.halves.made, foods: food.brands.halves.parts }
            : w.views
        }
        {...(server.meal
          ? {
              table: {
                still: joining,
                readFoods: server.food?.lines,
                server: server.meal,
                brandsOf,
                saved: verbs.saved,
                refused: (why) => verbs.say(why),
                heldWays: (id) => heldWays(lists.meals, id),
                heldRow: (id, name) => {
                  const its = heldAs(lists.meals, id);
                  const x = its && { ...its, name: name ?? its.name };
                  // its kcal, whatever the list is sorted by: a line says what it brings
                  return x && shut(x, headValue(x, "kcal", tab));
                },
                // the list goes to it: its dish, with the ricetta held on
                onHeld: (id) => {
                  const name = nameOfId(lists.meals, id);
                  if (!name) return;
                  setCameFor(id);
                  made(name);
                },
                not: new Set([
                  meal.id,
                  ...(meal.ingredients?.held.map((h) => h.id) ?? []),
                  ...(meal.heldIn ?? []),
                ]),
              },
            }
          : {})}
        // its doors as data, through the one door (PAT-108)
        {...mealPlan("recipe", { details: meal.details })}
      />
    );
  };
  // each row its type's own closed box (PAT-30)
  const nodeOf = (r: LibraryRow): ReactNode => {
    const its = pickedMeal(r);
    const coming = its ? joined(r, its) : null;
    return r.archived ? (
      // archived (Q-465 (D1)): open, only the archive's two — «Ripristina» and «Elimina»
      <PlanBox
        key={r.key}
        {...SHUT_ROW}
        entry={row(tab, r, value(r))}
        actions={acts(r)}
      />
    ) : r.meal ? (
      // a dish made in several ways (MOD-21, W-159): the box is the one on's, whole; one way, its own
      <MealWays
        // the one he came for from another's line opens, though it was already in the list
        key={r.key + (opened(r).startOpen ? ":open:" + cameFor : "")}
        r={coming ? coming.row : r}
        {...(coming ? { joining: coming.on } : {})}
        {...(cameFor ? { first: cameFor } : {})}
        {...(wayVerbs && !r.meal.estimate ? { verbs: wayVerbs } : {})}
      >
        {(x, ways, log) => mealNode(x, ways, log, !!coming, r)}
      </MealWays>
    ) : r.exercise ? (
      // An exercise opens in place (PAT-30 level 1, Deliver ③): facts, e1RM trend.
      <ExercisePlanBox
        key={r.key}
        {...daysGiven(server, verbs)}
        {...opened(r)}
        {...(r.obj && verbs.editValue
          ? {
              onEdit: (key: string, v: string | number | boolean | null) =>
                verbs.editValue!(r.obj!.type, r.obj!.id, key, v),
            }
          : {})}
        {...(server.exercise && r.obj
          ? {
              onOpen: (sessionId?: string) => server.exercise!.view(r.obj!.id, sessionId),
            }
          : {})}
        r={{ ...r, exercise: r.exercise }}
        // «ultima …» is its picked session now (VIS-111, his §329): never twice
        entry={row(tab, r, value(r), false)}
        actions={acts(r)}
      />
    ) : r.food ? (
      // A food opens in place too (PAT-30 level 1, Deliver ③); its brands redraw it (§130).
      <FoodPlanBox
        key={r.key}
        {...daysGiven(server, verbs)}
        {...opened(r)}
        r={{ ...r, food: r.food }}
        {...(server.food && r.foodId
          ? { onOpen: () => server.food!.view(r.foodId!) }
          : {})}
        {...(stamp ? { stamp } : {})}
        entry={row(tab, r, value(r), !r.products)}
        value={(values) => value({ ...r, values })}
        // an assunzione's dose, now, as a pasto's (W-42): «Annulla» in the toast
        actions={[
          ...(tab === "intakes" && server.log && r.foodId && !r.archived
            ? [logAction(r.foodId, r.name)]
            : []),
          ...acts(r),
        ]}
        sources={CRITERION_SOURCES}
        dish={cook.facts(r)}
        // a cooked dish is not bought: no marca, no barcode
        {...(server.brand && !r.cooked
          ? {
              onAddBrand: (food: string, name: string, from: string | null) =>
                makeOnce(["brand", food, name], (id) =>
                  server.brand!.add(food, name, from, id),
                ),
              onPack: {
                addPack: (brand: string, size: number, unit: "g" | "ml") =>
                  makeOnce(["pack", brand, size], (id) =>
                    server.brand!.addPack(brand, size, unit, id),
                  ),
                // a confezione's grams typed on its held tile (Q-463 (M1)): «Salvato · Annulla»
                setPack: async (id: string, size: number, unit: "g" | "ml") => {
                  const a = await server.brand!.setPack(id, size, unit);
                  return a.ok ? verbs.saved(Promise.resolve(a)) : a.refused;
                },
              },
              onCode: server.brand,
            }
          : {})}
        {...(verbs.editValue ? { onEdit: verbs.editValue } : {})}
        {...(verbs.rename
          ? {
              onRenameBrand: (id: string, name: string) =>
                verbs.rename!("product", id, name),
            }
          : {})}
        {...(server.brand?.packPrice
          ? {
              onPackPrice: async (formatId: string, euros: number) => {
                const a = await server.brand!.packPrice!(formatId, euros);
                return a.ok ? verbs.saved(Promise.resolve(a)) : a.refused;
              },
            }
          : {})}
        {...(verbs.editValue
          ? {
              onNature: (id: string, field: string, v: string) =>
                verbs.editValue!("food", id, field, v),
              onStart: (id: string, s: string) =>
                verbs.editValue!("food", id, "start", s),
            }
          : {})}
        {...(verbs.editValue
          ? {
              onDoseName: (id: string, n: string) =>
                verbs.editValue!("food", id, "doseName", n.slice(0, 30)),
            }
          : {})}
        {...(verbs.editEstimate ? { onEstimate: verbs.editEstimate } : {})}
        {...(verbs.editSource ? { onSource: verbs.editSource } : {})}
        {...(verbs.turn && r.turns ? { onTurn: verbs.turn } : {})}
        onRefused={(why) => verbs.say(why)}
        {...(verbs.bin ? { onBin: (w, id, name) => void verbs.bin!(w, id, name) } : {})}
      />
    ) : (
      <Box key={r.key} density="row" rail={false} entry={row(tab, r, value(r))} />
    );
  };
  // the list as it will be: the meal drawn in another's box is no row of its own
  const rows = lists[tab].filter(
    (r) =>
      !r.meal ||
      !lists.meals.some((x) => x.meal && join.pickedIn(x.meal.id)?.id === r.meal!.id),
  );
  return (
    <Section label="Catalogo">
      <Collection
        rows={collectionRows(rows, keys, nodeOf)}
        // what he hardly uses, out until this is on or the search names it (MOD-20, Q-300 (a))
        chips={disusedFilter(lists[tab], W.disused)}
        sorts={keys.map((k) => ({ key: k, label: SORTS[k] }))}
        preset={{ sort: keys[0]! }}
        picked={pick}
        onPicked={setPick}
        query={query}
        onQuery={setQuery}
        head={({ query, onQuery: setQuery }) =>
          server.make ? (
            // the list's actions at its head, with its search (VIS-110, his §233)
            <MakeInPlace
              key={"make-" + tab}
              kind={makes}
              make={server.make}
              {...(server.brand ? { lookup: server.brand.lookup } : {})}
              query={query}
              onQuery={setQuery}
              search={W.search}
              readFoods={server.food?.lines}
              onMade={made}
            />
          ) : (
            <ListHead
              query={query}
              onQuery={setQuery}
              words={{ search: W.search, add: NEW_WORD[tab], name: NEW_WORD[tab] }}
            />
          )
        }
        words={{
          search: W.search,
          add: NEW_WORD[tab],
          name: NEW_WORD[tab],
          rows: TABS[tab].label,
          none: W.none,
          empty: W.empty,
        }}
      />
      {verbs.sheet}
      {verbs.toast}
    </Section>
  );
}
