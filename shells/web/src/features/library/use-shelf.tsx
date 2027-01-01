"use client";
/**
 * What the Library's lists made in place share (percorsi, schede): «+» with the name typed in the
 * search makes one and opens its own box (W-42, VIS-110), each box its name and its verbs in place,
 * answered by the page's toast with «Annulla» (PAT-13, PAT-21).
 */
import { useState, type ReactNode } from "react";
import type { BoxEntry, PlanAction } from "@lifeos/kit";
import { markedBy, thingMark, type Marked } from "@lifeos/core/catalog/disused";
import type { CatalogType } from "@lifeos/core/kinds/catalog";
import { makeOnce } from "@/features/add/one-add";
import { useObjectVerbs, type VerbServer } from "@/features/objects/use-object-verbs";
import { common } from "@/i18n/common";

type Made = { made: string } | { refused: string };

/** What each box of the list is given: whether it starts open, its mark, its verbs, its rename. */
export type ShelfBox = {
  startOpen?: boolean;
  mark?: Pick<BoxEntry, "mark" | "markLabel">;
  actions: PlanAction[];
  onRename?: (name: string) => Promise<string | null>;
};

export function useShelf({
  type,
  server,
  words,
  make,
  verbs: offered,
  others = () => [],
  away,
  favs,
}: {
  type: CatalogType;
  /** The verbs' server side (server actions from the page). */
  server: VerbServer;
  words: { add: string; name: string };
  make: ((name: string, id: string) => Promise<Made>) | undefined;
  /** The verbs its boxes offer (`pageVerbs`). */
  verbs: readonly string[];
  /** The others «Unisci» can join it to, each its closed box (Q-381 (a), PAT-109). */
  others?: (id: string) => { id: string; name: string; node: ReactNode }[];
  /** The ids of the disusati (MOD-20, W-78): under «Disusati», found by their name. */
  away: readonly string[];
  /** The ids of his preferiti by use (Q-313 (a)): a star on the row. */
  favs: readonly string[];
}) {
  const verbs = useObjectVerbs(server);
  const [query, setQuery] = useState("");
  const [made, setMade] = useState<string | null>(null);
  const marked: (id: string) => Marked = markedBy(new Set(away), new Set(favs));
  return {
    verbs,
    marked,
    /** The list's search and its «+» (`ShelfList`). */
    list: {
      query,
      onQuery: setQuery,
      add: {
        label: words.add,
        name: words.name,
        make: async (name: string) => {
          const r = await makeOnce([type.key, name], (id) => make!(name, id));
          if (!("made" in r)) return r.refused;
          setMade(r.made);
          setQuery(r.made);
          return null;
        },
      },
    },
    box: ({ id, name }: { id: string; name: string }): ShelfBox => ({
      ...(name === made ? { startOpen: true } : {}),
      mark: thingMark(marked(id), common.list.mark),
      actions: verbs.actions(
        {
          type: type.key,
          id,
          title: name,
          newHref: "",
          typeName: type.name,
          others: others(id),
        },
        offered,
      ),
      ...(verbs.rename
        ? { onRename: (to: string) => verbs.rename!(type.key, id, to) }
        : {}),
    }),
  };
}
