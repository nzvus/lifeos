"use client";
/**
 * A list of the Elenco whose rows the page drew (schede, percorsi): the same head as every other
 * list — the search with «+» beside it (kit `ListHead`, VIS-110), the sort band under it (PAT-42)
 * — then the rows in the sort's order (PAT-40). His W-21: «l'aggiunta e la barra di selezione
 * devono essere uniformate nel design tra tutte le sottopagine dell'elenco».
 */
import { Fragment, useState, type ReactNode } from "react";
import { InfoTile, List, ListHead, SortChips } from "@lifeos/kit";
import { common } from "@/i18n/common";
import { listRows, type SortKey, type SortRow } from "./library";
import { useSort } from "./use-sort";

export function ShelfList({
  label,
  sorts,
  rows,
  add,
}: {
  label: string;
  /** The type's declared sort keys (its registry entry). */
  sorts: readonly SortKey[];
  rows: readonly (SortRow & { key: string; node: ReactNode })[];
  /** «+»: its word and where one is made. */
  add: { label: string; href: string };
}) {
  const W = common.list;
  const [query, setQuery] = useState("");
  const s = useSort(sorts);
  const shown = listRows(rows, query, s.sort, s.dir);
  return (
    <section className="k-section g3" aria-label={label}>
      <ListHead
        query={query}
        onQuery={setQuery}
        addHref={add.href}
        words={{ search: W.search, add: add.label, name: add.label }}
      />
      <SortChips {...s.band} />
      {shown.length === 0 ? (
        <InfoTile text={query ? W.none : W.empty} />
      ) : (
        <List key={s.sort + s.dir + query} label={label}>
          {shown.map((r) => (
            <Fragment key={r.key}>{r.node}</Fragment>
          ))}
        </List>
      )}
    </section>
  );
}
