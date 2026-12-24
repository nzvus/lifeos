"use client";
/**
 * «Percorsi» in the Library (PAT-43): the list's one head, then each route as its box
 * (`RoutePlanBox`), its verbs and its edits in place answered by the toast with «Annulla»
 * (PAT-13, PAT-21). «+» asks the name in the head and opens the new one's box (W-42, VIS-110).
 */
import { useState } from "react";
import { useObjectVerbs, type VerbServer } from "@/features/objects/use-object-verbs";
import { markedBy, thingMark } from "@lifeos/core/catalog/disused";
import { catalogType } from "@lifeos/core/kinds/catalog";
import { common } from "@/i18n/common";
import { objects } from "@/i18n/objects";
import { pageVerbs } from "@/features/objects/present";
import { ShutBox } from "@lifeos/kit";
import { RoutePlanBox, routeEntry, type RouteRow } from "./route-box";
import { ShelfList } from "./ShelfList";

const TYPE = catalogType("route")!;
const W = objects.route.make;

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
  const [query, setQuery] = useState("");
  const [made, setMade] = useState<string | null>(null);
  const make = server.make?.percorso;
  const marked = markedBy(new Set(away), new Set(favs));
  return (
    <>
      <ShelfList
        label="I tuoi percorsi"
        sorts={TYPE.list.sort}
        query={query}
        onQuery={setQuery}
        add={{
          label: W.add,
          name: W.name,
          make: async (name) => {
            const r = await make!(name);
            if (!("made" in r)) return r.refused;
            setMade(r.made);
            setQuery(r.made);
            return null;
          },
        }}
        rows={routes.map((r) => ({
          key: r.id,
          name: r.name,
          uses: r.uses,
          ...marked(r.id),
          node: (
            <RoutePlanBox
              r={r}
              {...(r.name === made ? { startOpen: true } : {})}
              mark={thingMark(marked(r.id), common.list.mark)}
              actions={verbs.actions(
                {
                  type: TYPE.key,
                  id: r.id,
                  title: r.name,
                  newHref: "",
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
