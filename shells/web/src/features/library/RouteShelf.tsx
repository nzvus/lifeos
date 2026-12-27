"use client";
/**
 * «Percorsi» in the Library (PAT-43): the list's one head, then each route as its box
 * (`RoutePlanBox`), its verbs and its edits in place answered by the toast with «Annulla»
 * (PAT-13, PAT-21). «+» asks the name in the head and opens the new one's box (W-42, VIS-110).
 */
import { ShutBox } from "@lifeos/kit";
import { catalogType } from "@lifeos/core/kinds/catalog";
import type { VerbServer } from "@/features/objects/use-object-verbs";
import { objects } from "@/i18n/objects";
import { pageVerbs } from "@/features/objects/present";
import { daysGiven } from "./days-place";
import { RoutePlanBox, routeEntry, type RouteRow } from "./route-box";
import { ShelfList } from "./ShelfList";
import { useShelf } from "./use-shelf";

const TYPE = catalogType("route")!;

export function RouteShelf({
  routes,
  away = [],
  favs = [],
  server,
}: {
  routes: readonly RouteRow[];
  away?: readonly string[];
  favs?: readonly string[];
  server: VerbServer;
}) {
  const { verbs, list, marked, box } = useShelf({
    type: TYPE,
    server,
    words: objects.route.make,
    make: server.make?.route,
    // no «Parti da…»: the old page starts empty whatever it is given (step 5)
    verbs: pageVerbs(TYPE, [], routes.length > 1),
    others: (id) =>
      routes.flatMap((o) =>
        o.id === id
          ? []
          : [{ id: o.id, name: o.name, node: <ShutBox entry={routeEntry(o)} /> }],
      ),
    away,
    favs,
  });
  return (
    <>
      <ShelfList
        label="I tuoi percorsi"
        sorts={TYPE.list.sort}
        {...list}
        rows={routes.map((r) => ({
          key: r.id,
          name: r.name,
          uses: r.uses,
          ...marked(r.id),
          node: (
            <RoutePlanBox
              r={r}
              {...box(r)}
              {...daysGiven(server, verbs)}
              {...(verbs.editValue
                ? {
                    onEdit: (key: string, v: string | number) =>
                      verbs.editValue!(TYPE.key, r.id, key, v),
                  }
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
