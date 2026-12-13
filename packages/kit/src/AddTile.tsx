"use client";
/**
 * AddTile (PAT-109; his 30 Nov §8: «un tipo generale per le tile di aggiunta… tile di + che si
 * trasforma in tile di ricerca con tile di risultati»; W-57). One piece for every add: shut, a
 * «+» tile at the head of what it adds to (VIS-110); a tap turns it, in place, into a list's head
 * (`ListHead`: the search, then «+» that makes what is typed, then «×» that shuts it), the type
 * chips under it when more than one type can come (PAT-43), and the results under them — each
 * the caller's own closed box (PAT-30), in the caller's order («Adesso», PAT-42), the ones the
 * search matches best first (`find.ts`, PAT-41); ten, then «+10» (PAT-40). A tap on a result is
 * the caller's (PAT-60: it logs). «+ Nuovo» sits at the head, not as the last result: no action
 * at a list's end (VIS-110), as every list's head (W-21). The kit knows no type (PAT-81): the
 * results, the chips, the words and the calls are the caller's. Extracted from the add on Today
 * (`AddPanel`), the Library's heads (`ListHead`, `SortChips`) and `Find` (proposal §12, S3). Its
 * look is the Library's list (his «yc» on Q-274 (a)): 12 px between head, chips and results, and
 * «nothing found» a tile (rule 04); the Library keeps its own head, the same `ListHead`.
 */
import { useState, type ReactNode } from "react";
import { Collection, type CollectionChip } from "./Collection";
import type { CollectionRow } from "./collection";
import { fold, matchScore, type Findable } from "./find";
import { Glyph } from "./Glyph";

export type AddResult = Findable &
  Pick<CollectionRow, "uses" | "near" | "days" | "fav" | "values" | "chips"> & {
    /** The type it is, for the chips («food», «kind»). */
    type: string;
    /** Its own closed box, drawn by the caller. */
    node: ReactNode;
  };

/** The caller's own order, as a key the band does not show (no `sorts` given). */
const ORDER = "order";

/**
 * The results shown: of the type picked, those the search matches; nothing typed, all of them in
 * the caller's order; typed, the best match first, then the caller's order. Pure.
 */
export function addResults<T extends AddResult>(
  results: readonly T[],
  query: string,
  type: string | null,
): T[] {
  const typed = fold(query).length > 0;
  return results
    .filter((r) => !type || r.type === type)
    .map((r, i) => ({ r, i, m: typed ? matchScore(query, r) : 1 }))
    .filter((x) => x.m > 0)
    .sort((a, b) => b.m - a.m || a.i - b.i)
    .map((x) => x.r);
}

export function AddTile<T extends AddResult>({
  results,
  types = [],
  filters = [],
  onPick,
  onMake,
  words,
  defaultOpen = false,
  busy = false,
  onClose,
  onShut,
  makeHref,
  sorts = [],
}: {
  /**
   * The sort keys at the head of the band (PAT-110, Q-290 (a): «Adesso», «Uso», «Nome»), the first
   * on; the results then carry their facts. None: the caller's order.
   */
  sorts?: readonly { key: string; label: string }[];
  /** Every thing that can be added here, in the caller's order (its «Adesso»). */
  results: readonly T[];
  /** The type chips: shown only when more than one type can come. */
  types?: readonly { key: string; label: string }[];
  /** The band's other filters, last, after the types (PAT-110: «Disusati», its rows set apart). */
  filters?: readonly CollectionChip[];
  /** A result tapped: the caller adds it. */
  onPick: (r: T) => void;
  /** «+»: makes a new one with the name typed; a refusal, null when made, false to stay open. */
  onMake?: (name: string, type: string | null) => Promise<string | null | false>;
  /** The «+»'s word shut, the search's, the name's once «+» asks for one, «×», nothing found. */
  words: { add: string; search: string; name: string; close: string; none: string };
  /** Open from the start (the gallery, a spot that opens on its own). */
  defaultOpen?: boolean;
  /** A pick on its way: the results wait. */
  busy?: boolean;
  /**
   * Opened by the caller's own tile elsewhere (the day's «+» beside its date): the piece is
   * always open, has no «×» of its own, and the caller's tile shuts it (it unmounts it).
   */
  onClose?: () => void;
  /**
   * Under a caller's row that stays on the page (an empty time's «+ aggiungi»): its own «×»
   * tells the caller, which takes the piece away — no «+» tile left beside that row (W-140).
   */
  onShut?: () => void;
  /** Where a new one is made, when not in place: «+» is then a link (`ListHead`'s `addHref`). */
  makeHref?: string;
}) {
  const [open, setOpen] = useState(defaultOpen || onClose !== undefined);
  const [type, setType] = useState<string | null>(null);
  // shut: the same «+» tile as every list's head, in its row (VIS-110)
  if (!open)
    return (
      <div className="k-listhead">
        <div className="k-hrow">
          <button
            type="button"
            className="k-chip k-hchip k-kinadd k-addshut"
            aria-label={words.add}
            aria-expanded={false}
            onClick={() => setOpen(true)}
          >
            <Glyph of={{ ui: "add" }} decorative />
          </button>
        </div>
      </div>
    );
  const shut = () => {
    setOpen(false);
    setType(null);
    onShut?.();
  };
  const n = results.length;
  const rows = results.map((r, i) => ({
    ...r,
    words: r.aliases ?? [],
    values: { ...r.values, [ORDER]: n - i },
  }));
  const chips: CollectionChip[] = [
    ...(types.length > 1 ? types.map((t) => ({ ...t, group: "type" })) : []),
    ...filters,
  ];
  return (
    <div className="k-addtile">
      <Collection
        rows={rows}
        chips={chips}
        sorts={sorts}
        preset={{ sort: sorts[0]?.key ?? ORDER }}
        onPicked={(p) => setType(types.find((t) => p.chips.includes(t.key))?.key ?? null)}
        onPick={(r) => onPick(r as unknown as T)}
        busy={busy}
        {...(onMake ? { onMake: (name: string) => onMake(name, type) } : {})}
        {...(makeHref !== undefined && !onMake ? { addHref: makeHref } : {})}
        tiles={
          onClose ? undefined : (
            <button
              type="button"
              className="k-chip k-hchip"
              aria-label={words.close}
              aria-expanded={true}
              onClick={shut}
            >
              <Glyph of={{ ui: "close" }} decorative />
            </button>
          )
        }
        words={{
          search: words.search,
          add: words.add,
          name: words.name,
          rows: words.add,
          none: words.none,
        }}
      />
    </div>
  );
}
