"use client";
/**
 * A list's sort (PAT-42): the type's declared keys (`list.sort` of its registry entry, MOD-02),
 * the first on; a tap on another key takes it, a tap on the one that is on turns it round
 * (his W-21). One hook for every list of the Elenco.
 */
import { useState } from "react";
import { firstDir, SORTS, type SortDir, type SortKey } from "./library";

export function useSort(keys: readonly SortKey[]) {
  const [sort, setSort] = useState<SortKey>(keys[0]!);
  const [dir, setDir] = useState<SortDir>(firstDir(keys[0]!));
  return {
    sort,
    dir,
    /** What the kit's `SortChips` takes. */
    band: {
      keys: keys.map((key) => ({ key, label: SORTS[key] })),
      value: sort,
      way: dir,
      onChange: (k: string) => {
        if (k === sort) return setDir(dir === "down" ? "up" : "down");
        setSort(k as SortKey);
        setDir(firstDir(k as SortKey));
      },
    },
  };
}
