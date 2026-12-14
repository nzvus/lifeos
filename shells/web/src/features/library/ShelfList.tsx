"use client";
/**
 * A list of the Library whose rows the page drew (routines, routes): the one collection every
 * other list is (kit `Collection`, PAT-110) — the search with «+» beside it (VIS-110), one band
 * with the filter «Disusati» where a row has it (MOD-20, his W-78) and the sort keys (PAT-42),
 * then the rows in order (PAT-40). His W-21: «l'aggiunta e la barra di selezione devono essere
 * uniformate nel design tra tutte le sottopagine dell'elenco».
 */
import type { ReactNode } from "react";
import { Collection } from "@lifeos/kit";
import { disusedFilter } from "@lifeos/core/catalog/disused";
import { common } from "@/i18n/common";
import { collectionRows, SORTS, type SortKey, type SortRow } from "./library";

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
  return (
    <section className="k-section g3" aria-label={label}>
      <Collection
        rows={collectionRows(rows, sorts, (r) => r.node)}
        // what he hardly uses, out until this is on or the search names it (MOD-20)
        chips={disusedFilter(rows, W.disused)}
        sorts={sorts.map((k) => ({ key: k, label: SORTS[k] }))}
        preset={{ sort: sorts[0]! }}
        addHref={add.href}
        words={{
          search: W.search,
          add: add.label,
          name: add.label,
          rows: label,
          none: W.none,
          empty: W.empty,
        }}
      />
    </section>
  );
}
