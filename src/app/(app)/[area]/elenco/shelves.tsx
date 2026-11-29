/**
 * An area's Elenco (PAT-43): the place's title, the areas that hold things as chips (PAT-95),
 * the area's own lists as chips (`?vista=`, the first when missing), then the list — every one
 * with the same head (search, «+») and the sort band of its type's declared keys (PAT-42, his
 * W-08, W-21). Which lists an area has is read from the registry: one whose type or kind is put
 * away is not offered (Q-85 (a): the Dispensa needs `purchase`). Server component.
 */
import { VERB_SERVER } from "../[type]/[id]/verb-server";
import { AreaFilter, Box, F, List, PageHeader, PlanBox } from "@lifeos/kit";
import { catalogType, kindRegistry } from "@/core/kinds";
import { RememberArea } from "@/features/library/RememberArea";
import { ShelfList } from "@/features/library/ShelfList";
import { planBox } from "@/features/box/plan";
import { readNotTwins } from "@/core/account/not-twins";
import { readExercises, readRoutines } from "@/core/training";
import { training } from "@/i18n/training";
import { readFoodChoices } from "@/core/food/catalog";
import { exerciseTwins, twinPairs } from "@/features/library/twins";
import { ownerClock } from "@/app/_server/clock";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { addDays, logicalDay } from "@/core/engines/time";
import { readRoutes } from "@/core/movement/routes";
import { readPantry, type PantryFood } from "@/core/pantry";
import { Library } from "@/features/library/Library";
import { nameOfId } from "@/features/library/library";
import { stockWords } from "@/features/library/pantry";
import { MODE_WORDS } from "@/features/movement-words";
import {
  AREA_HREF,
  AREA_NAME,
  placeHead,
  isDomainArea,
  type DomainArea,
} from "@/features/places";
import { areaHrefs } from "@/features/area-chips";
import { readLibrary } from "../../oggi/elenco/library-data";

type Shelf = "cibi" | "pasti" | "dispensa" | "esercizi" | "schede" | "percorsi";
/** Each list: its `?vista=`, its word, and what it lists — a catalog type, or a kind it needs. */
const DECLARED: Record<
  string,
  readonly { key: Shelf; label: string; type?: string; kind?: string }[]
> = {
  cibo: [
    { key: "cibi", label: "Ingredienti", type: "food" },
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
const LIST = { cibi: "foods", pasti: "meals", esercizi: "exercises" } as const;
const sortsOf = (type: string) => catalogType(type)!.list.sort;

export async function AreaShelves({
  area,
  vista,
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
  const shelf: Shelf = (shelves.find((s) => s.key === vista) ?? shelves[0]!).key;
  const owner = await requireOwner();
  const db = await getDb();
  const { clock, weights } = await ownerClock();
  const today = logicalDay(new Date(), clock);
  const href = (k: Shelf) =>
    AREA_HREF[area] + "/elenco" + (k === shelves[0]!.key ? "" : "?vista=" + k);
  const twins =
    area === "corpo" && shelf === "esercizi"
      ? exerciseTwins(await readExercises(db, owner), await readNotTwins(db, owner))
          .length
      : area === "cibo" && (shelf === "cibi" || shelf === "pasti")
        ? await (async () => {
            const foods = await readFoodChoices(db, owner, today);
            return twinPairs(foods, await readNotTwins(db, owner)).length;
          })()
        : 0;
  let body: React.ReactNode;
  if (shelf === "dispensa") {
    const now = new Date();
    const foods = await readPantry(db, owner, today, now);
    body = <Pantry foods={foods} />;
  } else if (shelf === "schede") {
    const routines = await readRoutines(db, owner, today, await readExercises(db, owner));
    body = <Routines routines={routines} />;
  } else if (shelf === "percorsi") {
    const routes = await readRoutes(db, owner, addDays(today, -90));
    body = <Routes routes={routes} />;
  } else {
    const lib = await readLibrary(
      db,
      owner,
      today,
      clock,
      weights,
      shelf === "cibi",
      shelf === "pasti",
      // each esercizio's voto by session, only when its list is shown (his 27 Nov; W-10)
      shelf === "esercizi",
      // only the shown list is read and sent (W-10)
      LIST[shelf],
    );
    // gone or archived: the list as it is, nothing open
    const found = open ? nameOfId(lib.lists[LIST[shelf]], open) : find;
    body = (
      <Library
        {...lib.lists}
        view={LIST[shelf]}
        server={VERB_SERVER}
        // each render its own: a save refreshes the page, an open box reads itself again (W-10)
        stamp={String(Date.now())}
        {...(found ? { find: found } : {})}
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
function Routines({ routines }: { routines: Awaited<ReturnType<typeof readRoutines>> }) {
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
        // found by its esercizi too
        also: r.exercises.map((x) => x.name).join(" "),
        node: (
          // A scheda opens in place to its esercizi (PAT-30 level 1, ATT-45; Deliver ③).
          <PlanBox
            density="row"
            {...planBox("routine", {
              doors: { exercises: { words: r.exercises.map((x) => x.name) } },
            })}
            entry={{
              fam: "train",
              of: { kind: "session" },
              title: r.name,
              // the uses as the value, as an esercizio's and a cibo's (his §346: no loose
              // «n volte in 90 giorni»); its esercizi are the row it opens to
              value: F.plural(r.uses, "volta", "volte"),
              href: "/corpo/scheda/" + r.id,
            }}
          />
        ),
      }))}
    />
  );
}

/** «Percorsi» (dossiers/movement.md, slice 1): the most used first, each with its Maps link. */
function Routes({ routes }: { routes: Awaited<ReturnType<typeof readRoutes>> }) {
  return (
    <ShelfList
      label="I tuoi percorsi"
      sorts={sortsOf("route")}
      add={{ label: "Nuovo percorso", href: "/corpo/percorso/nuovo" }}
      rows={routes.map((r) => ({
        key: r.id,
        name: r.name,
        uses: r.uses,
        node: (
          <Box
            density="row"
            rail={false}
            entry={{
              fam: "train",
              of: { kind: "trip" },
              title: r.name,
              value: r.distanceKm !== null ? F.num(r.distanceKm, "km") : "",
              meta: [
                MODE_WORDS[r.mode] ?? r.mode,
                r.durationMin !== null ? F.hm(r.durationMin) : "",
                // On foot the whole way says nothing new; by transport, the metres walked.
                r.walkingM !== null && r.mode !== "walk" && r.mode !== "run"
                  ? F.num(r.walkingM, "m") + " a piedi"
                  : "",
                r.uses ? F.plural(r.uses, "volta", "volte") + " in 90 giorni" : "",
              ]
                .filter(Boolean)
                .join(" · "),
              ...(r.mapsUrl ? { href: r.mapsUrl, hrefLabel: "Apri in Maps" } : {}),
            }}
          />
        ),
      }))}
    />
  );
}
