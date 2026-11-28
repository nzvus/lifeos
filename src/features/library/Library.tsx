"use client";
/**
 * Libreria (V-07; the board: an index). With no view: one search across
 * every catalog (results as you type, find.md §6), the shelves (foods, saved
 * meals, exercises: counts and a line each) and «Aggiungere». A shelf opens
 * its list (`?vista=`): an instant search and a sort by use, name or a
 * nutrient (alone or per 100 kcal); each row shows the sort's number.
 * Pantry and tracker kinds join the shelves with their slices. In an area's
 * Elenco (map D) a list stands alone (`only`): the area's own shelves switch
 * above it, as links.
 */
import { CRITERION_SOURCES } from "@/features/food/lines-score";
import { useState } from "react";
import {
  Box,
  F,
  InfoTile,
  List as KitList,
  MealBox,
  SortChips,
  type PlanAction,
} from "@lifeos/kit";
import { useObjectVerbs, type VerbServer } from "@/features/objects/use-object-verbs";
import { common } from "@/i18n/common";
import { food } from "@/i18n/food";
import { FoodPlanBox } from "./boxes";
import { ExercisePlanBox } from "./exercise-box";
import { mealKin } from "./meal-kin";
import { MealIngredients } from "./MealIngredients";
import { MakeInPlace } from "./MakeInPlace";
import { mealPlan } from "@/features/box/meal";
import { at } from "@/features/box/plan";
import { headValue, listRows, SORTS, type LibraryRow, type SortKey } from "./library";

const w = food.meal;
const TABS = {
  foods: {
    label: "Ingredienti",
    sorts: ["uses", "name", "score", "kcal", "protein", "proteinPerKcal", "fibre"],
  },
  meals: {
    label: "Pasti salvati",
    sorts: ["uses", "name", "kcal", "protein", "proteinPerKcal", "fibre"],
  },
  // uso and voto in every category (his 27 Nov, W-08); no e1RM: «non mi serve a nulla sapere i kg»
  exercises: { label: "Esercizi", sorts: ["uses", "name", "score"] },
} as const satisfies Record<string, { label: string; sorts: readonly SortKey[] }>;
type Tab = keyof typeof TABS;
/** Each list's place (map D, architecture.md §10): its area's Elenco. */
const LIST_HREF: Record<Tab, string> = {
  foods: "/cibo/elenco",
  meals: "/cibo/elenco?vista=pasti",
  exercises: "/corpo/elenco",
};
/** The drawing of a list's rows and shelf (the board: kind ingredient, recipe, exercise). */
const SHELF_OF: Record<Tab, { fam: "food" | "train"; kind: string }> = {
  foods: { fam: "food", kind: "ingredient" },
  meals: { fam: "food", kind: "recipe" },
  exercises: { fam: "train", kind: "exercise" },
};
const SHOWN_PER_LIST = 5;

export function Library({
  foods,
  meals,
  exercises,
  view,
  shelfLines,
  trackers,
  routes,
  pantry,
  only,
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
  /** An area's Elenco: just this list, no switch of its own. */
  only?: boolean;
  /** The kinds one can enter, and how many are the person's own («Tipi di tracker»). */
  trackers: { all: number; own: number };
  /** The person's routes: how many, and its shelf's line («Percorsi»). */
  routes: { count: number; line: string };
  /** The foods at home and how many to buy («Dispensa»). */
  pantry: { count: number; toBuy: number };
  foods: LibraryRow[];
  meals: LibraryRow[];
  exercises: LibraryRow[];
  /** The list shown, or null for the index. */
  view: Tab | null;
  /** Each shelf's line under its name (counts, what is used most). */
  shelfLines: Record<Tab, string>;
}) {
  const lists: Record<Tab, LibraryRow[]> = { foods, meals, exercises };
  if (view === null)
    return (
      <Index
        lists={lists}
        shelfLines={shelfLines}
        trackers={trackers}
        routes={routes}
        pantry={pantry}
      />
    );
  return (
    <List
      lists={lists}
      first={view}
      alone={only ?? false}
      server={server}
      {...(find ? { find } : {})}
      {...(stamp ? { stamp } : {})}
    />
  );
}

/**
 * A row's entry: a row that opens in place keeps its page for the icon beside its doors. `sub`
 * false when its open box lists what the line only counts (a cibo's marche, §129).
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
  };
}

/** The index: one search across every catalog, the shelves, «Aggiungere». */
function Index({
  lists,
  shelfLines,
  trackers,
  routes,
  pantry,
}: {
  lists: Record<Tab, LibraryRow[]>;
  shelfLines: Record<Tab, string>;
  trackers: { all: number; own: number };
  routes: { count: number; line: string };
  pantry: { count: number; toBuy: number };
}) {
  const [query, setQuery] = useState("");
  const all = (Object.keys(TABS) as Tab[]).reduce((n, t) => n + lists[t].length, 0);
  const found = (Object.keys(TABS) as Tab[]).map((t) => ({
    t,
    rows: listRows(lists[t], query, "uses").slice(0, SHOWN_PER_LIST),
  }));
  return (
    <>
      <section className="k-section g3" aria-label="Cerca">
        <input
          className="k-text"
          type="search"
          placeholder={"cerca tra " + F.plural(all, "cosa", "cose")}
          aria-label="Cerca in tutto l’Elenco"
          value={query}
          onChange={(x) => setQuery(x.target.value)}
        />
        {query.trim() !== "" &&
          found.map(({ t, rows }) =>
            rows.length === 0 ? null : (
              <div key={t} className="k-stack g2" aria-label={TABS[t].label}>
                <span className="k-cap">{TABS[t].label}</span>
                {rows.map((r) => (
                  <Box key={r.key} density="row" rail={false} entry={row(t, r, "")} />
                ))}
              </div>
            ),
          )}
        {query.trim() !== "" && found.every((f) => f.rows.length === 0) && (
          <p className="k-help">
            Nessun risultato.{" "}
            <a
              className="k-link"
              href={"/cibo/cibo/nuovo?nome=" + encodeURIComponent(query.trim())}
            >
              Crea l’ingrediente «{query.trim()}»
            </a>
          </p>
        )}
      </section>
      {query.trim() === "" && (
        <>
          <section className="k-section g2" aria-label="I cataloghi">
            <h2>I cataloghi</h2>
            {(Object.keys(TABS) as Tab[]).map((t) => (
              <Box
                key={t}
                density="row"
                rail={false}
                entry={{
                  ...SHELF_OF[t],
                  of: { kind: SHELF_OF[t].kind },
                  title: TABS[t].label,
                  value: F.n(lists[t].length, 0),
                  meta: shelfLines[t],
                  href: LIST_HREF[t],
                  hrefLabel: "Apri " + TABS[t].label.toLowerCase(),
                }}
              />
            ))}
            <Box
              density="row"
              rail={false}
              entry={{
                fam: "food",
                of: { kind: "ingredient" },
                title: "Dispensa",
                value: F.n(pantry.count, 0),
                meta: pantry.count
                  ? pantry.toBuy
                    ? F.plural(pantry.toBuy, "da comprare", "da comprare")
                    : "niente da comprare"
                  : "segna cosa compri: quello che mangi lo toglie lei",
                href: "/cibo/elenco?vista=dispensa",
                hrefLabel: "Apri la dispensa",
              }}
            />
            <Box
              density="row"
              rail={false}
              entry={{
                fam: "train",
                of: { kind: "trip" },
                title: "Percorsi",
                value: F.n(routes.count, 0),
                meta: routes.line,
                href: "/corpo/elenco?vista=percorsi",
                hrefLabel: "Apri i percorsi",
              }}
            />
            <Box
              density="row"
              rail={false}
              entry={{
                fam: "settings",
                of: { kind: "types" },
                title: "Tipi di tracker",
                value: F.n(trackers.all, 0),
                meta:
                  "ciò che segni, coi suoi campi · " +
                  (trackers.own > 0
                    ? F.plural(trackers.own, "tuo", "tuoi")
                    : "crea il tuo"),
                href: "/oggi/elenco#tracker",
                hrefLabel: "I tipi di tracker",
              }}
            />
          </section>
          <section className="k-section g2" aria-label="Aggiungere">
            <h2>Aggiungere</h2>
            {ADDS.map((a) => (
              <Box key={a.title} density="row" rail={false} entry={a} />
            ))}
          </section>
        </>
      )}
    </>
  );
}

const ADDS = [
  {
    fam: "food",
    of: { kind: "ingredient" },
    title: "Un ingrediente",
    meta: "dal codice a barre (Open Food Facts) o a mano, dall’etichetta",
    href: "/cibo/cibo/nuovo",
    hrefLabel: "Aggiungi un ingrediente",
  },
  {
    fam: "food",
    of: { kind: "recipe" },
    title: "Un pasto",
    meta: "i suoi ingredienti, o una stima: si salva senza registrarlo",
    href: "/cibo/pasto/nuovo",
    hrefLabel: "Nuovo pasto",
  },
  {
    fam: "habit",
    title: "Un tracker",
    meta: "qualsiasi cosa: un numero, un voto, un segno",
    href: "/oggi/tracker/nuovo",
    hrefLabel: "Crea un tracker",
  },
  {
    fam: "train",
    of: { kind: "exercise" },
    title: "Un esercizio",
    meta: "nome, schema, attrezzo, un lato alla volta",
    href: "/corpo/esercizio/nuovo",
    hrefLabel: "Aggiungi un esercizio",
  },
];

/** One shelf's list: its search, its sort, the sort's number on each row. */
function List({
  lists,
  first,
  alone,
  server,
  find,
  stamp,
}: {
  lists: Record<Tab, LibraryRow[]>;
  first: Tab;
  alone: boolean;
  server: VerbServer;
  find?: string;
  stamp?: string;
}) {
  const verbs = useObjectVerbs(server);
  const [tab, setTab] = useState<Tab>(first);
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
  // «+» at the head of the cibi or the pasti (VIS-110, his §233): made, its own box opens
  const made = (name: string) => {
    setOpenName(name);
    setQuery(name);
  };
  const [sort, setSort] = useState<SortKey>("uses");
  const rows = listRows(lists[tab], query, sort);
  // what «+ Aggiungi un ingrediente» searches (§169): the cibi and their marche, most used first
  const cibi = lists.foods.map((f) => ({ id: f.key, name: f.name, uses: f.uses }));
  // each cibo's marche, for a pasto line's marca held (his §311, Q-51 (a))
  const brandsOf = new Map(
    lists.foods.flatMap((f) =>
      f.foodId && f.products?.length
        ? [
            [
              f.foodId,
              f.products.flatMap((p) =>
                p.id
                  ? [
                      {
                        id: p.id,
                        name: p.name,
                        packs: (p.packs ?? []).map((k) => ({ id: k.id, name: k.name })),
                      },
                    ]
                  : [],
              ),
            ] as const,
          ]
        : [],
    ),
  );
  const pasti = lists.meals.flatMap((m) =>
    m.meal ? [{ id: m.meal.id, name: m.name, uses: m.uses }] : [],
  );
  const value = (r: LibraryRow): string | null => headValue(r, sort, tab);
  // Each box's actions row (PAT-101): its object's verbs (MOD-20), «Altro» gone.
  const acts = (r: LibraryRow): PlanAction[] => {
    const o = r.obj;
    if (!o) return [];
    const others = lists[tab].flatMap((x) =>
      x.obj && x.key !== r.key ? [{ id: x.obj.id, name: x.name }] : [],
    );
    return verbs.actions({ ...o, title: r.name, others }, o.verbs);
  };
  return (
    <section className="k-section g3" aria-label="Catalogo">
      {!alone && (
        <div className="k-chips">
          {(Object.keys(TABS) as Tab[]).map((t) => (
            <button
              key={t}
              type="button"
              className="k-chip"
              aria-pressed={tab === t}
              onClick={() => {
                setTab(t);
                if (!(TABS[t].sorts as readonly SortKey[]).includes(sort))
                  setSort("uses");
              }}
            >
              {TABS[t].label} · {lists[t].length}
            </button>
          ))}
        </div>
      )}
      {tab === "exercises" && (
        <a className="k-btn secondary" href="/corpo/esercizio/nuovo">
          + Nuovo esercizio
        </a>
      )}
      {server.make && (tab === "foods" || tab === "meals") ? (
        // the list's actions at its head, with its search (VIS-110, his §233)
        <MakeInPlace
          key={"make-" + tab}
          kind={tab === "foods" ? "cibo" : "pasto"}
          make={server.make}
          {...(server.brand ? { lookup: server.brand.lookup } : {})}
          query={query}
          onQuery={setQuery}
          search="Cerca"
          cibi={cibi}
          onMade={made}
        />
      ) : (
        <input
          className="k-text"
          type="search"
          placeholder="Cerca"
          aria-label="Cerca"
          value={query}
          onChange={(x) => setQuery(x.target.value)}
        />
      )}
      {/* «Ordina per» and its keys, one band of tiles (PAT-42, his §239) */}
      <SortChips
        keys={TABS[tab].sorts.map((key) => ({ key, label: SORTS[key] }))}
        value={sort}
        onChange={(s) => setSort(s as SortKey)}
      />
      {rows.length === 0 ? (
        <InfoTile
          text={query ? "Nessun risultato con queste parole." : "Ancora niente qui."}
        />
      ) : (
        // 10 rows, then «+10» at the end (PAT-40, his §239); a new search or sort starts again.
        <KitList key={tab + sort + query} label={TABS[tab].label}>
          {rows.map((r) =>
            r.meal ? (
              // A pasto opens in place (PAT-43): the one meal box; its page from the doors' row.
              <MealBox
                key={r.key}
                {...opened(r)}
                density="row"
                // a list of one type: no icon in the head (his §178, VIS-30)
                lead="shut"
                // the filter between the misure and the voto (his §181, §189)
                sources={CRITERION_SOURCES}
                // No foods as a sentence under its name: the bar shows them (his §157, VIS-106).
                entry={row(tab, r, value(r), false)}
                data={r.meal.data}
                // «Registra» an icon beside «?» and the trash; «Cambia i cibi» and «Parti da» gone:
                // its foods change in place, a copy is «+ figlio» (his §167, ADR-0065).
                actions={[
                  {
                    key: "log",
                    label: w.log,
                    href: "/aggiungi/pasto?pasto=" + r.meal.id,
                    icon: "log",
                  },
                  // a child is «+ figlio» now (ADR-0065)
                  ...acts(r).filter((a) => a.key !== "startFrom"),
                ]}
                words={w.views}
                {...(server.kin && r.meal.ingredients
                  ? {
                      ingredients: (
                        <MealIngredients
                          id={r.meal.id}
                          ingredients={r.meal.ingredients}
                          cibi={cibi}
                          server={server.kin}
                          brandsOf={brandsOf}
                          said={(undo) => verbs.say(common.states.saved, undo)}
                        />
                      ),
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
                            pasti,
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
              // An esercizio opens in place (PAT-30 level 1, Deliver ③): facts, e1RM trend.
              <ExercisePlanBox
                key={r.key}
                {...(r.obj && verbs.rename
                  ? {
                      onRename: (name: string) =>
                        verbs.rename!(r.obj!.type, r.obj!.id, name),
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
                      onOpen: (sessionId?: string) =>
                        server.exercise!.view(r.obj!.id, sessionId),
                    }
                  : {})}
                r={{ ...r, exercise: r.exercise }}
                // «ultima …» is its picked session now (VIS-111, his §329): never twice
                entry={row(tab, r, value(r), false)}
                actions={acts(r)}
              />
            ) : r.food ? (
              // A cibo opens in place too (PAT-30 level 1, Deliver ③); its marche redraw it (§130).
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
                      onPack: server.brand,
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
                          () =>
                            void server.brand!.packPrice!(
                              formatId,
                              (r.before ?? 0) / 100,
                            ),
                        );
                        return null;
                      },
                    }
                  : {})}
                {...(verbs.editValue
                  ? {
                      onGroup: (id: string, g: string) =>
                        verbs.editValue!("food", id, "group", g),
                    }
                  : {})}
                {...(verbs.editEstimate ? { onEstimate: verbs.editEstimate } : {})}
              />
            ) : (
              <Box key={r.key} density="row" rail={false} entry={row(tab, r, value(r))} />
            ),
          )}
        </KitList>
      )}
      {verbs.sheet}
      {verbs.toast}
    </section>
  );
}
