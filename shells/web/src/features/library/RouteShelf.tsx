"use client";
/**
 * «Percorsi» in the Library (PAT-43): the list's one head, then each route as its box
 * (`RoutePlanBox`), its verbs and its edits in place answered by the toast with «Annulla»
 * (PAT-13, PAT-21). «+» still opens the old page: adding is redone whole in step 5 (his W-26).
 */
import { useObjectVerbs, type VerbServer } from "@/features/objects/use-object-verbs";
import { markedBy, thingMark } from "@lifeos/core/catalog/disused";
import { catalogType } from "@lifeos/core/kinds/catalog";
import { common } from "@/i18n/common";
import { pageVerbs } from "@/features/objects/present";
import { ShutBox } from "@lifeos/kit";
import { RoutePlanBox, routeEntry, type RouteRow } from "./route-box";
import { ShelfList } from "./ShelfList";

const TYPE = catalogType("route")!;
const NEW = "/corpo/percorso/nuovo";

export function RouteShelf({
  routes,
  away = [],
  favs = [],
  server,
}: {
  routes: readonly RouteRow[];
  /** The ids of the disusati (MOD-20, W-78): under «Disusati», found by their name. */
  away?: readonly string[];
  /** The ids of his preferiti by use (Q-313 (a)): a star on the row. */
  favs?: readonly string[];
  /** The verbs' server side (server actions from the page). */
  server: VerbServer;
}) {
  const verbs = useObjectVerbs(server);
  const marked = markedBy(new Set(away), new Set(favs));
  return (
    <>
      <ShelfList
        label="I tuoi percorsi"
        sorts={TYPE.list.sort}
        add={{ label: "Nuovo percorso", href: NEW }}
        rows={routes.map((r) => ({
          key: r.id,
          name: r.name,
          uses: r.uses,
          ...marked(r.id),
          node: (
            <RoutePlanBox
              r={r}
              mark={thingMark(marked(r.id), common.list.mark)}
              actions={verbs.actions(
                {
                  type: TYPE.key,
                  id: r.id,
                  title: r.name,
                  newHref: NEW,
                  typeName: TYPE.name,
                  // each its closed box (Q-381 (a), PAT-109)
                  others: routes.flatMap((o) =>
                    o.id === r.id
                      ? []
                      : [
                          {
                            id: o.id,
                            name: o.name,
                            node: <ShutBox entry={routeEntry(o)} />,
                          },
                        ],
                  ),
                },
                // no «Parti da…»: the old page starts empty whatever it is given (step 5)
                pageVerbs(TYPE, [], routes.length > 1),
              )}
              {...(verbs.editValue
                ? {
                    onEdit: (key: string, v: string | number) =>
                      verbs.editValue!(TYPE.key, r.id, key, v),
                  }
                : {})}
              {...(verbs.rename
                ? { onRename: (name: string) => verbs.rename!(TYPE.key, r.id, name) }
                : {})}
            />
          ),
        }))}
      />
      {verbs.sheet}
      {verbs.toast}
    </>
  );
}
