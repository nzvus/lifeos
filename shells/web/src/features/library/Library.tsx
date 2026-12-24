"use client";
/**
 * A list of the Library (PAT-43): the ingredients, the meals saved or the exercises of an area's
 * Library, whose own shelves switch above it as links. One head for every list (his W-21): the
 * search with «+» beside it, then the sort band — the type's declared keys (`list.sort` of its
 * registry entry, MOD-02), each both ways (PAT-42); each row shows the sort's number. No index
 * of every catalog any more: «Tutto» is gone (W-07).
 */
import { CRITERION_SOURCES } from "@/features/food/lines-score";
import { useState } from "react";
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
} from "@lifeos/kit";
import { useObjectVerbs, type VerbServer } from "@/features/objects/use-object-verbs";
import { common } from "@/i18n/common";
import { add } from "@/i18n/add";
import { food } from "@/i18n/food";
import { FoodPlanBox, UsedIn } from "./boxes";
import { typedField } from "@/features/box/typed-field";
import { ExercisePlanBox } from "./exercise-box";
import { LibraryMealBox, mealPrice } from "./MealIngredients";
import { undoOf } from "@/features/add/things-view";
import { MakeInPlace } from "./MakeInPlace";
import { heldAs, MealWays, type WayRow, type WayVerbs } from "./ways";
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

const w = food.meal;
const W = common.list;
/** «+» of a list not made in place yet: its word and its page. */
const NEW_HREF: Record<Tab, string> = {
  foods: "/cibo/cibo/nuovo",
  intakes: "/aggiungi/assunzione",
  meals: "/cibo/pasto/nuovo",
  exercises: "/corpo/esercizio/nuovo",
};
const NEW_WORD: Record<Tab, string> = {
  foods: food.make.cibo,
  intakes: food.make.assunzione,
  meals: food.make.pasto,
  exercises: "Nuovo esercizio",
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
  // «+» at the head of the foods or the meals (VIS-110, his §233): made, its own box opens
  const made = (name: string) => {
    setOpenName(name);
    setQuery(name);
  };
  // the type's declared keys (MOD-66); the pick held here: each row's number says the key on
  const keys = catalogType(TABS[tab].type)!.list.sort;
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
    onClick: () =>
      void server
        .log!.now("item:" + id)
        .then((p) =>
          "id" in p
            ? verbs.say(name + " · " + add.inPlace.logged, undoOf(server.log!.revert, p))
            : verbs.say(add.inPlace.failed),
        ),
  });
  // Each box's actions row (PAT-101): its object's verbs (MOD-20), «Altro» gone.
  const acts = (r: LibraryRow): PlanAction[] => {
    const o = r.obj;
    if (!o) return [];
    // each its closed box, as the list draws it shut (Q-381 (a), PAT-109), the most used first
    const others = [...lists[tab]]
      .sort((a, b) => b.uses - a.uses)
      .flatMap((x) =>
        x.obj && x.key !== r.key
          ? [
              {
                id: x.obj.id,
                name: x.name,
                node: shut(x),
              },
            ]
          : [],
      );
    return verbs.actions(
      { ...o, title: r.name, others, ...(r.archived ? { archived: true } : {}) },
      o.verbs,
    );
  };
  const addWay = server.meal?.way;
  const wayVerbs: WayVerbs | undefined = addWay &&
    verbs.rename &&
    verbs.editValue && {
      add: async (dish, name, from) => {
        const a = await addWay(dish, name, from);
        const no = await verbs.saved(Promise.resolve(a));
        return a.ok && a.made ? { made: a.made } : { refused: no ?? "" };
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
  const stimaBox = (r: LibraryRow, meal: MealInBox) => {
    const set = verbs.editEstimate;
    const cents = r.values["cents"];
    const v = cents === undefined ? "—" : F.num(cents / 100, "€");
    return {
      usedIn: <UsedIn used={meal.usedIn} amount={(k) => "×\u00a0" + F.input(k, 2)} />,
      price: {
        v,
        w: "",
        ...(set
          ? {
              edit: {
                value: cents === undefined ? NaN : cents / 100,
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
  ) => {
    const meal = r.meal!;
    return (
      // A meal opens in place (PAT-43): the one meal box; its page from the doors' row.
      <LibraryMealBox
        id={meal.id}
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
        {...(meal.estimate ? stimaBox(r, meal) : priceOf(meal))}
        {...ways}
        // «Registra» an icon beside «?» and the trash; «Cambia i cibi» and «Parti da» gone:
        // its foods change in place (his §167).
        actions={[
          // logged now in one tap, «Annulla» in the toast (PAT-60, Q-178 (a)): no form
          // — nothing to log in one with no food left (W-244)
          ...(server.log && canLog(meal)
            ? [logAction(log?.id ?? meal.id, log?.name ?? r.name)]
            : []),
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
                readFoods: server.food?.lines,
                server: server.meal,
                brandsOf,
                saved: verbs.saved,
                refused: (why) => verbs.say(why),
                heldRow: (id) => {
                  const x = heldAs(lists.meals, id);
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
  const nodeOf = (r: LibraryRow) =>
    r.archived ? (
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
        r={r}
        {...(cameFor ? { first: cameFor } : {})}
        {...(wayVerbs ? { verbs: wayVerbs } : {})}
      >
        {mealNode}
      </MealWays>
    ) : r.exercise ? (
      // An exercise opens in place (PAT-30 level 1, Deliver ③): facts, e1RM trend.
      <ExercisePlanBox
        key={r.key}
        {...(r.obj && verbs.rename
          ? {
              onRename: (name: string) => verbs.rename!(r.obj!.type, r.obj!.id, name),
            }
          : {})}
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
        {...opened(r)}
        r={{ ...r, food: r.food }}
        {...(server.food && r.foodId
          ? { onOpen: () => server.food!.view(r.foodId!) }
          : {})}
        {...(stamp ? { stamp } : {})}
        entry={row(tab, r, value(r), !r.products)}
        value={(values) => value({ ...r, values })}
        // «Registra», as on a pasto (W-56): his usual of it, now, «Annulla» in the toast
        actions={[
          ...(server.log && r.foodId ? [logAction(r.foodId, r.name)] : []),
          ...acts(r),
        ]}
        sources={CRITERION_SOURCES}
        {...(server.brand
          ? {
              onAddBrand: server.brand.add,
              onPack: {
                addPack: server.brand.addPack,
                // a confezione's grams typed on its held tile (Q-463 (M1)): «Salvato · Annulla»
                setPack: async (
                  id: string,
                  size: number,
                  unit: "g" | "ml",
                  before: number,
                ) => {
                  const refused = await server.brand!.setPack(id, size, unit);
                  if (!refused)
                    verbs.say(
                      common.states.saved,
                      () => void server.brand!.setPack(id, before, unit),
                    );
                  return refused;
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
                const r = await server.brand!.packPrice!(formatId, euros);
                if ("refused" in r) return r.refused;
                // «Annulla»: what that day had, or none
                verbs.say(
                  common.states.saved,
                  () => void server.brand!.packPrice!(formatId, (r.before ?? 0) / 100),
                );
                return null;
              },
            }
          : {})}
        {...(verbs.editValue
          ? {
              onGroup: (id: string, g: string) =>
                verbs.editValue!("food", id, "group", g),
              onStart: (id: string, s: string) =>
                verbs.editValue!("food", id, "start", s),
            }
          : {})}
        {...(verbs.editEstimate ? { onEstimate: verbs.editEstimate } : {})}
        {...(verbs.bin ? { onBin: (w, id, name) => void verbs.bin!(w, id, name) } : {})}
      />
    ) : (
      <Box key={r.key} density="row" rail={false} entry={row(tab, r, value(r))} />
    );
  return (
    <Section label="Catalogo">
      <Collection
        rows={collectionRows(lists[tab], keys, nodeOf)}
        // what he hardly uses, out until this is on or the search names it (MOD-20, Q-300 (a))
        chips={disusedFilter(lists[tab], W.disused)}
        sorts={keys.map((k) => ({ key: k, label: SORTS[k] }))}
        preset={{ sort: keys[0]! }}
        picked={pick}
        onPicked={setPick}
        query={query}
        onQuery={setQuery}
        head={({ query, onQuery: setQuery }) =>
          server.make && (tab === "foods" || tab === "meals") ? (
            // the list's actions at its head, with its search (VIS-110, his §233)
            <MakeInPlace
              key={"make-" + tab}
              kind={tab === "foods" ? "cibo" : "pasto"}
              make={server.make}
              {...(server.brand ? { lookup: server.brand.lookup } : {})}
              query={query}
              onQuery={setQuery}
              search={W.search}
              readFoods={server.food?.lines}
              onMade={made}
            />
          ) : (
            // not made in place yet (an exercise): the same head, «+» opens where one is made
            <ListHead
              query={query}
              onQuery={setQuery}
              addHref={NEW_HREF[tab]}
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
