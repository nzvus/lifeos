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
  ListHead,
  PlanBox,
  LineCells,
  ShutBox,
  energyStrip,
  type CollectionPick,
  type PlanAction,
  SHUT_ROW,
} from "@lifeos/kit";
import { useObjectVerbs, type VerbServer } from "@/features/objects/use-object-verbs";
import { common } from "@/i18n/common";
import { add } from "@/i18n/add";
import { food } from "@/i18n/food";
import { FoodPlanBox } from "./boxes";
import { ExercisePlanBox } from "./exercise-box";
import { mealKin } from "./meal-kin";
import { LibraryMealBox, mealPrice } from "./MealIngredients";
import { undoOf } from "@/features/add/things-view";
import { MakeInPlace } from "./MakeInPlace";
import { mealPlan } from "@/features/box/meal";
import { at } from "@/features/box/plan";
import { catalogType } from "@lifeos/core/kinds/catalog";
import { disusedFilter, thingMark } from "@lifeos/core/catalog/disused";
import {
  firstPick,
  headValue,
  collectionRows,
  SORTS,
  type LibraryRow,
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
  stamp,
}: {
  /** The verbs' server side (server actions from the page), for each box's actions row. */
  server: VerbServer;
  /** The page's render (a save refreshes it): an open box read on open reads itself again. */
  stamp?: string;
  /** The search to start with; the row named exactly so starts open (his §210). */
  find?: string;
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
  stamp,
}: {
  lists: Record<Tab, LibraryRow[]>;
  tab: Tab;
  server: VerbServer;
  find?: string;
  stamp?: string;
}) {
  const verbs = useObjectVerbs(server);
  const [query, setQuery] = useState(find ?? "");
  // the row he came for, open at once (his §210); the one just made in place too (K2)
  const [openName, setOpenName] = useState(find);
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
  // «+ genitore»'s rows (Q-380 (a)): each meal as the line's cells — name · kcal a porzione · score
  const lineOf = (m: LibraryRow) => ({
    value: headValue(m, "kcal", "meals"),
    score: m.score,
  });
  const meals = lists.meals.flatMap((m) =>
    m.meal
      ? [
          {
            id: m.meal.id,
            name: m.name,
            uses: m.uses,
            type: "recipe",
            node: <LineCells name={m.name} {...lineOf(m)} />,
            line: { ...lineOf(m), strip: energyStrip(m.meal.data) },
          },
        ]
      : [],
  );
  const value = (r: LibraryRow): string | null => headValue(r, sort, tab);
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
                node: (
                  <ShutBox
                    entry={{
                      // no page link: a result is picked, as a list row opens in place (no tile)
                      ...withoutHref(row(tab, x, value(x), false)),
                      ...(x.food
                        ? { strip: x.food.strip }
                        : x.meal
                          ? { strip: energyStrip(x.meal.data) }
                          : {}),
                    }}
                  />
                ),
              },
            ]
          : [],
      );
    return verbs.actions(
      { ...o, title: r.name, others, ...(r.archived ? { archived: true } : {}) },
      o.verbs,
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
      // A meal opens in place (PAT-43): the one meal box; its page from the doors' row.
      <LibraryMealBox
        key={r.key}
        id={r.meal.id}
        groups={r.meal.ingredients}
        server={server.kin}
        {...opened(r)}
        // the Library's row (PAT-110): a list of one type, no icon in the head open (his §178, VIS-30)
        {...SHUT_ROW}
        // the filter between the measures and the score (his §181, §189)
        sources={CRITERION_SOURCES}
        // No foods as a sentence under its name: the bar shows them (his §157, VIS-106).
        entry={row(tab, r, value(r), false)}
        data={r.meal.data}
        {...(() => {
          const pr = r.meal.ingredients && mealPrice(r.meal.ingredients);
          return pr ? { price: pr } : {};
        })()}
        // «Registra» an icon beside «?» and the trash; «Cambia i cibi» and «Parti da» gone:
        // its foods change in place, a copy is «+ figlio» (his §167, ADR-0065).
        actions={[
          // logged now in one tap, «Annulla» in the toast (PAT-60, Q-178 (a)): no form
          ...(server.log ? [logAction(r.meal.id, r.name)] : []),
          // a child is «+ figlio» now (ADR-0065)
          ...acts(r).filter((a) => a.key !== "startFrom"),
        ]}
        words={w.views}
        {...(server.kin
          ? {
              table: {
                readFoods: server.food?.lines,
                server: server.kin,
                brandsOf,
                said: (undo) => verbs.say(common.states.saved, undo),
              },
            }
          : {})}
        // its doors and its kin as data, through the one door (PAT-103, PAT-108)
        {...mealPlan("recipe", {
          details: r.meal.details,
          ...(server.kin && !r.meal.estimate
            ? {
                bands: at("kin", [
                  mealKin({
                    id: r.meal.id,
                    kin: r.meal.kin,
                    pasti: meals,
                    server: server.kin,
                    onChild: setQuery,
                    onGo: (name) => {
                      setQuery(name);
                      document
                        .querySelector(
                          '.k-section[aria-label="Catalogo"] input[type="search"]',
                        )
                        ?.scrollIntoView({ block: "start", behavior: "smooth" });
                    },
                  }),
                ]),
              }
            : {}),
        })}
      />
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
        actions={acts(r)}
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
    <section className="k-section g3" aria-label="Catalogo">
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
    </section>
  );
}
