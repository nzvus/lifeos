"use client";
/**
 * Collection (PAT-110; his W-59 «tipizzare, astrarre e uniformare tutto», §239 «"ordina per" e la
 * tendina… sulla stessa fascia»): one piece for every list of his things. The head (`ListHead`:
 * the search, «+», the caller's tiles) · **one band** that scrolls sideways and never wraps — the
 * sort keys first, the one on saying its way (↓ ↑, PAT-42), a thin line, then the filter chips
 * (Q-290 (a): the key on always in view) ·
 * the rows, each the caller's own closed box (PAT-30), 10 then «+10» (PAT-40) · «nothing found» a
 * tile (rule 04). The engine is `collection.ts` (match, filter, order); a place is a preset of it
 * (which chips on, which key first). What he picks (the key, its way, the chips) is the caller's
 * to keep (`picked` + `onPicked`, his settings' `lists.<place>`, PAT-110 with Q-288 (a)); the
 * search and the «+10» start fresh. The kit knows no type (PAT-81): rows, chips, keys and words
 * are the caller's. Extracted from `AddTile` (head, type chips, results), the Library's head
 * (`ListHead`) and `SortChips` (MOD-66 slice 4); no caller swapped yet (stop B first).
 */
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { collect, firstWay, type CollectionRow, type Way } from "./collection";
import { InfoTile } from "./InfoTile";
import { List } from "./List";
import { ListHead } from "./ListHead";
import { WORDS } from "./words";

export type CollectionItem = CollectionRow & {
  /** Its own closed box, drawn by the caller. */
  node: ReactNode;
};

/**
 * A filter chip; chips of one `group` are one choice (a type), the others add up («in casa»).
 * `apart`: its rows are out of the list until it is on or the search names them («Disusati»).
 */
export type CollectionChip = { key: string; label: string; group?: string; apart?: true };

/** What he picked on a collection: the sort key, its way, the chips on. */
export type CollectionPick = { sort: string; way: Way; chips: readonly string[] };

const ARROW: Record<Way, string> = { down: "↓", up: "↑" };

/** The sort key tapped: another key goes its first way, the one on turns round (W-21). Pure. */
export function pickSort(p: CollectionPick, key: string): CollectionPick {
  return key === p.sort
    ? { ...p, way: p.way === "down" ? "up" : "down" }
    : { ...p, sort: key, way: firstWay(key) };
}

/** A chip tapped: on → off; off → on, and off the others of its group. Pure. */
export function pickChip(
  p: CollectionPick,
  chip: CollectionChip,
  all: readonly CollectionChip[],
): CollectionPick {
  if (p.chips.includes(chip.key))
    return { ...p, chips: p.chips.filter((c) => c !== chip.key) };
  const rivals = chip.group
    ? all.filter((c) => c.group === chip.group).map((c) => c.key)
    : [];
  return { ...p, chips: [...p.chips.filter((c) => !rivals.includes(c)), chip.key] };
}

export function Collection<T extends CollectionItem>({
  rows,
  chips = [],
  sorts = [],
  preset,
  picked,
  onPicked,
  onPick,
  busy = false,
  onMake,
  addHref,
  tiles,
  band,
  head,
  query: held,
  onQuery,
  words,
}: {
  /** Every thing of the collection, with its facts (`core/things`). */
  rows: readonly T[];
  /** The filter chips the types declare (PAT-95, PAT-43). */
  chips?: readonly CollectionChip[];
  /** The sort keys the types declare (PAT-42); one key or none: no keys on the band. */
  sorts?: readonly { key: string; label: string }[];
  /** The place's preset: its first key, its way, its chips on. */
  preset: { sort: string; way?: Way; chips?: readonly string[] };
  /** What he picked here before (his settings); none: the preset. */
  picked?: CollectionPick;
  /** Told each pick, to keep it (`lists.<place>`). */
  onPicked?: (p: CollectionPick) => void;
  /** A row tapped (the add logs it); none: the row is the caller's own link or box. */
  onPick?: (row: T) => void;
  /** A pick on its way: the rows wait. */
  busy?: boolean;
  /** «+»: makes one with the name typed (`ListHead`). */
  onMake?: (name: string) => Promise<string | null | false>;
  /** Where one is made, when not in place: «+» is a link. */
  addHref?: string;
  /** Tiles after «+» (a camera, «×»). */
  tiles?: ReactNode;
  /** A band under the head (the barcode's answer). */
  band?: ReactNode;
  /**
   * The place's own head in place of `ListHead` (the Library's, with its barcode): it is given the
   * search, held here or by the caller (`query` + `onQuery`).
   */
  head?: (q: { query: string; onQuery: (q: string) => void }) => ReactNode;
  /** The search, held by the caller (a row opened by name, his §210); none: held here. */
  query?: string;
  onQuery?: (q: string) => void;
  /** The search's, «+»'s, the name's, what the rows are, nothing found. */
  words: {
    search: string;
    add: string;
    name: string;
    rows: string;
    none: string;
    /** The collection has none at all (nothing typed); none: `none`. */
    empty?: string;
  };
}) {
  const [ownQuery, setOwnQ] = useState("");
  const query = held ?? ownQuery;
  const setQuery = (q: string) => {
    setOwnQ(q);
    onQuery?.(q);
  };
  const [own, setOwn] = useState<CollectionPick>(() => ({
    sort: preset.sort,
    way: preset.way ?? firstWay(preset.sort),
    chips: preset.chips ?? [],
  }));
  const pick = picked ?? own;
  // chips that come after the band is drawn (rows read on open) enter at its head: the browser
  // keeps the key it had snapped in place, so the band opened scrolled past them (audit D4)
  const bandRef = useRef<HTMLDivElement>(null);
  const chipKeys = chips.map((c) => c.key).join(" ");
  useEffect(() => {
    if (bandRef.current) bandRef.current.scrollLeft = 0;
  }, [chipKeys]);
  const set = (p: CollectionPick) => {
    setOwn(p);
    onPicked?.(p);
  };
  const shown = collect(rows, {
    query,
    chips: pick.chips,
    sort: pick.sort,
    way: pick.way,
    apart: chips.filter((c) => c.apart).map((c) => c.key),
  });
  const keys = sorts.length > 1 ? sorts : [];
  return (
    <section className="k-stack g3 k-collection" aria-label={words.rows}>
      {head ? (
        head({ query, onQuery: setQuery })
      ) : (
        <ListHead
          query={query}
          onQuery={setQuery}
          {...(onMake ? { onMake } : {})}
          {...(addHref !== undefined && !onMake ? { addHref } : {})}
          tiles={tiles}
          band={band}
          words={{ search: words.search, add: words.add, name: words.name }}
        />
      )}
      {(chips.length > 0 || keys.length > 0) && (
        <div
          ref={bandRef}
          className="k-hrow k-sortband"
          role="group"
          aria-label={WORDS.sortBy}
        >
          {keys.map((k) => {
            const on = k.key === pick.sort;
            return (
              <button
                key={"s" + k.key}
                type="button"
                className={"k-chip k-hchip" + (on ? " on" : "")}
                aria-pressed={on}
                {...(on
                  ? { "aria-label": k.label + ", " + WORDS.sortWay[pick.way] }
                  : {})}
                onClick={() => set(pickSort(pick, k.key))}
              >
                {k.label}
                {on ? " " + ARROW[pick.way] : ""}
              </button>
            );
          })}
          {chips.length > 0 && keys.length > 0 && (
            <span className="k-doorsep" aria-hidden="true" />
          )}
          {chips.map((c) => {
            const on = pick.chips.includes(c.key);
            return (
              <button
                key={"c" + c.key}
                type="button"
                className={"k-chip k-hchip" + (on ? " on" : "")}
                aria-pressed={on}
                onClick={() => set(pickChip(pick, c, chips))}
              >
                {c.label}
              </button>
            );
          })}
        </div>
      )}
      {shown.length === 0 ? (
        <InfoTile text={!query.trim() && words.empty ? words.empty : words.none} />
      ) : (
        <List
          key={query + "|" + pick.sort + pick.way + "|" + pick.chips.join(",")}
          label={words.rows}
        >
          {shown.map((r) =>
            onPick ? (
              <button
                key={r.id}
                type="button"
                className="k-pick"
                disabled={busy}
                onClick={() => onPick(r)}
              >
                {r.node}
              </button>
            ) : (
              <Fragment key={r.id}>{r.node}</Fragment>
            ),
          )}
        </List>
      )}
    </section>
  );
}
