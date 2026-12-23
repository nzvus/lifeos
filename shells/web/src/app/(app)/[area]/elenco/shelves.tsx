/**
 * An area's Library (PAT-43): the place's title, the areas that hold things as chips (PAT-95),
 * the area's own lists as chips (`?vista=`, the first when missing), then the list — every one
 * with the same head (search, «+») and the sort band of its type's declared keys (PAT-42, his
 * W-08, W-21). Which lists an area has is read from the registry: one whose type or kind is put
 * away is not offered (Q-85 (a): the Pantry needs `purchase`). Server component.
 */
import { VERB_SERVER } from "../[type]/[id]/verb-server";
import { AreaFilter, Box, F, List, PageHeader } from "@lifeos/kit";
import { catalogType, kindRegistry } from "@lifeos/core/kinds";
import { RememberArea } from "@/features/library/RememberArea";
import { ShelfList } from "@/features/library/ShelfList";
import { RoutinePlanBox } from "@/features/library/routine-box";
import { disusedTraining, readExercises, readRoutines } from "@lifeos/core/training";
import { common } from "@/i18n/common";
import {
  disusedIds,
  markedBy,
  preferredIds,
  thingMark,
} from "@lifeos/core/catalog/disused";
import { training } from "@/i18n/training";
import { readFoodChoices } from "@lifeos/core/food/catalog";
import { exerciseTwins, twinPairs } from "@/features/library/twins";
import { ownerClock } from "@/app/_server/clock";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { addDays, logicalDay } from "@lifeos/core/engines/time";
import { readRoutes } from "@lifeos/core/movement/routes";
import { readPantry, type PantryFood } from "@lifeos/core/pantry";
import { HeldLibrary } from "@/features/library/HeldLibrary";
import { held } from "@/app/_server/held";
import { RouteShelf } from "@/features/library/RouteShelf";
import { LIBRARY_USE_DAYS, nameOfId } from "@/features/library/library";
import { stockWords } from "@/features/library/pantry";
import {
  AREA_HREF,
  AREA_NAME,
  placeHead,
  isDomainArea,
  type DomainArea,
} from "@/features/places";
import { areaHrefs } from "@/features/area-chips";
import { readLibrary } from "../../oggi/elenco/library-data";

type Shelf =
  "cibi" | "assunzioni" | "pasti" | "dispensa" | "esercizi" | "schede" | "percorsi";
/** Each list: its `?vista=`, its word, and what it lists — a catalog type, or a kind it needs. */
const DECLARED: Record<
  string,
  readonly { key: Shelf; label: string; type?: string; kind?: string }[]
> = {
  cibo: [
    { key: "cibi", label: "Ingredienti", type: "food" },
    // FD-64 (Q-132 (a), his W-27 «nell'elenco non puoi vedere le assunzioni»)
    { key: "assunzioni", label: "Assunzioni", type: "intake_item" },
    { key: "pasti", label: "Pasti salvati", type: "recipe" },
    { key: "dispensa", label: "Dispensa", kind: "purchase" },
  ],
  corpo: [
    { key: "esercizi", label: "Esercizi", type: "exercise" },
    { key: "schede", label: "Schede", type: "routine" },
    { key: "percorsi", label: "Percorsi", type: "route" },
  ],
};
const KINDS = kindRegistry();
/** The lists he is offered (MOD-02): none of a type or a kind put away. */
export const shelvesOf = (area: string) =>
  (DECLARED[area] ?? []).filter(
    (s) => !(s.type && catalogType(s.type)?.away) && !(s.kind && KINDS.get(s.kind).away),
  );
export const hasShelves = (a: string): a is DomainArea =>
  isDomainArea(a) && shelvesOf(a).length > 0;
const LIST = {
  cibi: "foods",
  assunzioni: "intakes",
  pasti: "meals",
  esercizi: "exercises",
} as const;
/** What a list reads: the intakes are the foods presa a dosi (FD-64). */
const READ = {
  foods: "foods",
  intakes: "foods",
  meals: "meals",
  exercises: "exercises",
} as const;
const sortsOf = (type: string) => catalogType(type)!.list.sort;

export async function AreaShelves({
  area,
  vista: viewParam,
  find,
  open,
}: {
  area: DomainArea;
  vista: string | undefined;
  /** The search to start with, its exact match open (`?cerca=`, his §210). */
  find?: string;
  /** The thing to open, by id (`?apri=`, `inElenco`; his §369): its name today is the search. */
  open?: string;
}) {
  const shelves = shelvesOf(area);
  const shelf: Shelf = (shelves.find((s) => s.key === viewParam) ?? shelves[0]!).key;
  const owner = await requireOwner();
  const db = await getDb();
  const known = await ownerClock();
  const { clock, weights, use, rack, notTwins } = known;
  const today = logicalDay(new Date(), clock);
  const href = (k: Shelf) =>
    AREA_HREF[area] + "/elenco" + (k === shelves[0]!.key ? "" : "?vista=" + k);
  // the doubles are counted from the rows the shelf's list reads (read-door 5e, Q-614 (a)):
  // his exercises and his foods read once a page, handed to `readLibrary`
  const exercises =
    area === "corpo" && shelf === "esercizi"
      ? await readExercises(db, owner, today)
      : undefined;
  const foods =
    area === "cibo" && (shelf === "cibi" || shelf === "pasti")
      ? await readFoodChoices(db, owner, today, LIBRARY_USE_DAYS, known)
      : undefined;
  const twins = exercises
    ? exerciseTwins(exercises, notTwins).length
    : foods
      ? twinPairs(foods, notTwins).length
      : 0;
  let body: React.ReactNode;
  if (shelf === "dispensa") {
    const now = new Date();
    const foods = await readPantry(db, owner, today, now);
    body = <Pantry foods={foods} />;
  } else if (shelf === "schede") {
    const exercises = await readExercises(db, owner);
    const routines = await readRoutines(db, owner, today, exercises);
    body = (
      <Routines
        routines={routines}
        // what he hardly trains, under «Disusati»; his five most trained, a star (MOD-20, W-78)
        marked={markedBy(
          disusedTraining(exercises, routines, today, [], use),
          preferredIds(routines, today, use),
        )}
      />
    );
  } else if (shelf === "percorsi") {
    const routes = await readRoutes(db, owner, addDays(today, -90), today);
    body = (
      <RouteShelf
        routes={routes}
        away={[...disusedIds(routes, today, new Set(), use)]}
        favs={[...preferredIds(routes, today, use)]}
        server={VERB_SERVER}
      />
    );
  } else {
    const lib = await readLibrary(
      db,
      owner,
      today,
      clock,
      weights,
      shelf === "cibi" || shelf === "assunzioni",
      shelf === "pasti",
      // each exercise's score by session, only when its list is shown (his 27 Nov; W-10)
      shelf === "esercizi",
      // only the shown list is read and sent (W-10)
      READ[LIST[shelf]],
      undefined,
      use,
      rack,
      { known, ...(foods ? { foods } : {}), ...(exercises ? { exercises } : {}) },
    );
    // gone or archived: the list as it is, nothing open
    const found = open ? nameOfId(lib.lists[READ[LIST[shelf]]], open) : find;
    body = (
      <HeldLibrary
        // another list or another search is a new list: its search, sort and open box start over,
        // as by a page load (its state begins from what came; DT-62, task 6d)
        key={[shelf, find, open].join("|")}
        // its lists held: a save brings again only the rows changed (DT-62, task 4)
        foods={await held(lib.lists.foods)}
        meals={await held(lib.lists.meals)}
        exercises={await held(lib.lists.exercises)}
        view={LIST[shelf]}
        server={VERB_SERVER}
        // each render its own: a save refreshes the page, an open box reads itself again (W-10)
        stamp={String(Date.now())}
        {...(found ? { find: found } : {})}
        // the ricetta it names, on when its dish opens (MOD-21)
        {...(open ? { way: open } : {})}
      />
    );
  }
  return (
    <main className="k-page has-bd">
      {/* no sentence under the title: the chip that is on names the shelf (his §346, image-2;
          VIS-111) */}
      <PageHeader {...placeHead("elenco")} />
      <AreaFilter area={area} hrefs={areaHrefs("elenco")} />
      <RememberArea area={area} />
      <nav className="k-block" aria-label={"Elenchi di " + AREA_NAME[area]}>
        <div className="k-chips">
          {shelves.map(({ key: k, label }) => (
            <a
              key={k}
              className={"k-chip" + (k === shelf ? " on" : "")}
              href={href(k)}
              aria-current={k === shelf ? "page" : undefined}
            >
              {label}
            </a>
          ))}
        </div>
      </nav>
      {twins > 0 && (
        // His near-duplicates, reviewed once (ADR-0060 slice f).
        <div className="k-block">
          <a className="k-link" href={AREA_HREF[area] + "/elenco/doppioni"}>
            Possibili doppioni ({twins}) ›
          </a>
        </div>
      )}
      {body}
    </main>
  );
}

/** «Dispensa» (dossiers/pantry.md §6, V-12): «Da comprare» on top, then «In casa». */
function Pantry({ foods }: { foods: PantryFood[] }) {
  const buy = foods.filter((f) => f.toBuy);
  const home = foods.filter((f) => !f.toBuy);
  const row = (f: PantryFood) => (
    <Box
      key={f.foodId}
      density="row"
      rail={false}
      entry={{
        fam: "food",
        of: { kind: "ingredient" },
        title: f.name,
        ...stockWords(f.stock, f.unit),
        href: "/cibo/cibo/" + f.foodId + "#dispensa",
        hrefLabel: "Apri " + f.name,
      }}
    />
  );
  if (foods.length === 0)
    return (
      <section className="k-section g2" aria-label="Dispensa vuota">
        <p className="k-help">
          Segna cosa compri e la dispensa si tiene da sola: quello che mangi lo toglie
          lei. Apri un ingrediente in Ingredienti e premi «Comprato».
        </p>
      </section>
    );
  return (
    <>
      <section className="k-section g2" aria-label="Da comprare">
        <h2>Da comprare</h2>
        {buy.length === 0 ? (
          <p className="k-help">Niente finisce prima della prossima spesa.</p>
        ) : (
          <List label="Da comprare">{buy.map(row)}</List>
        )}
      </section>
      {home.length > 0 && (
        <section className="k-section g2" aria-label="In casa">
          <h2>In casa</h2>
          <List label="In casa">{home.map(row)}</List>
        </section>
      )}
    </>
  );
}

/** «Schede» (PAT-43, PAT-11; change 2026-11-07-exercise-scheda): the most used first. */
function Routines({
  routines,
  marked,
}: {
  routines: Awaited<ReturnType<typeof readRoutines>>;
  /** Each routine's flags: disusata, or one of his preferiti (MOD-20). */
  marked: ReturnType<typeof markedBy>;
}) {
  const w = training.routine;
  return (
    <ShelfList
      label={w.list}
      sorts={sortsOf("routine")}
      add={{ label: w.newTitle, href: "/corpo/scheda/nuovo" }}
      rows={routines.map((r) => ({
        key: r.id,
        name: r.name,
        uses: r.uses,
        ...marked(r.id),
        // found by its exercises too
        also: r.exercises.map((x) => x.name).join(" "),
        node: (
          // A routine opens in place to its sessions as the gym draws them (PAT-30 level 1,
          // ATT-45; W-129 (24)).
          <RoutinePlanBox
            exercises={r.exercises.map((x) => x.name)}
            onOpen={VERB_SERVER.routine.view.bind(null, r.id)}
            entry={{
              fam: "train",
              of: { kind: "session" },
              title: r.name,
              // the uses as the value, as an exercise's and a food's (his §346: no loose
              // «n volte in 90 giorni»)
              value: F.plural(r.uses, "volta", "volte"),
              href: "/corpo/scheda/" + r.id,
              ...thingMark(marked(r.id), common.list.mark),
            }}
          />
        ),
      }))}
    />
  );
}
