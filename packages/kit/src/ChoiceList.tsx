"use client";
/**
 * ChoiceList (PAT-111; his 3 Dec «nello stile dell'app, non renderizzati a caso con librerie
 * standard», VIS-85's drop-down kept): the kit's own drop-down. Opened in place right under its
 * field, a column of the app's tiles — the current one marked, 10 then «+10» (PAT-40), the search
 * at the head when there are more than 10 (the one matcher, PAT-41). A tap saves (the caller's
 * toast, PAT-13) and shuts it; a refusal stays under it; Esc or a tap outside shuts it unchanged.
 * Replaces, as callers move onto it, every `<select>` (`Field`, `Recurrence`, the forms). The kit
 * knows no type (PAT-81).
 *
 * `inside`: the choices of a tile that grew to hold them (`GrownPart`, PAT-13): light tiles side by
 * side, three a line when they are three, else two; the one on is ink, always among the first
 * drawn, and says its words after its name (`what`), a line of its own (the user's 26 Dec, way B,
 * in place of Q-507 (C)'s words on every choice).
 *
 * `row` (Q-409 (c), his W-145 «preferisco sotto», 5 Dec): a line's brand · confezione — the same
 * tiles in one sideways row under the line, at the Library's own height, no sort band and no
 * search (two or three choices), ordered by its first sort key, no score beside a tile (the line's
 * own changes: his 5 Dec night, Q-411); it shuts with its line — never after a pick, never on a tap
 * outside (the line stays lit while he tries the choices and looks at the bars). Its tiles are the
 * Library's brands (W-214, Q-646 (a)): small, each its `face`; the one picked is the open one.
 */
import { useAway } from "./away";
import { useChosen } from "./chosen";
import { useGrown } from "./grown";
import { useRef, useState } from "react";
import { RowScore } from "./Box";
import { collect, type Way } from "./collection";
import { pickSort } from "./Collection";
import type { FieldOption } from "./Field";
import { afterName } from "./after-name";
import { List } from "./List";
import { LIST_WINDOW } from "./list";
import { useRowSlide } from "./row-slide";
import { VariantChip, type VariantFace } from "./VariantRow";
import { PrepTiles } from "./PrepTiles";
import type { CriteriaData } from "./Score";
import { WORDS } from "./words";
import { HeadChip } from "./HeadChip";
import type { GlyphOf } from "./glyph";

/** An option as the app's tile (Q-292 (a)): its icon, its word, its price, its score. */
export type ChoiceOption = FieldOption & {
  /**
   * Its brand's colour (`brandTint`): drawn as the Library's own brand / confezione tile
   * (`VariantChip`, his 4 Dec «perché non usi lo stesso codice?»), its `sub` the tile's meta.
   */
  tint?: string;
  /** What its tile says small and open (`VariantTile`); without it, its `sub`. */
  face?: VariantFace;
  /** Its «cos'è», after its word on the same line while it is the one on (`inside`). */
  what?: string | undefined;
  /** Read when the one on is tapped (`row`, W-273 (3)): its name alone, then what it says; `icon`,
   *  what it is, a confezione where none is said. */
  reads?: { name: string; facts: readonly string[]; icon?: GlyphOf };
  /** Its score, in the line's own score cell beside the tile (Q-184 (a), his «B» 4 Dec). */
  score?: CriteriaData;
  /** Its numbers for the band's keys (€/kg, score); null when it has none: last. */
  values?: Readonly<Record<string, number | null>>;
};

/** A key of the choice's own band, with the way it starts (PAT-42: a price from the lowest). */
export type ChoiceSort = { key: string; label: string; way?: Way };

/** Past this many options, a search at the head (PAT-111). */
export const CHOICE_SEARCH_FROM = 10;

/** The options shown: the «none» first, then those the search matches, in the caller's order. Pure. */
export function choiceRows<O extends ChoiceOption>(
  options: readonly O[],
  query: string,
  none?: string,
  /** A key of the band on, and its way; none: the caller's order. */
  by?: { sort: string; way: Way },
): O[] {
  const all = [
    ...(none !== undefined ? [{ value: "", label: none } as O] : []),
    ...options,
  ].map((o, i) => ({
    id: o.value,
    name: o.label,
    uses: -i,
    ...(o.values ? { values: o.values } : {}),
    o,
  }));
  // the caller's order kept («use» counts down the index); typed, the best match first
  return collect(all, {
    query,
    sort: by?.sort ?? "use",
    ...(by ? { way: by.way } : {}),
  }).map((r) => r.o);
}

export function ChoiceList({
  label,
  value: given,
  options,
  none,
  save,
  onPick,
  onShut,
  sorts = [],
  stati: preps,
  row = false,
  inside = false,
  door,
}: {
  /** Inside the tile that grew for it: a tap outside is the tile's. */
  inside?: boolean;
  /** What is chosen («Marca»), for screen readers and the search. */
  label: string;
  value: string;
  options: readonly ChoiceOption[];
  /** A choice that may be not set: its word, first. */
  none?: string;
  /** Its own band of sort keys (Q-292 (a)), the first on; none or one: no band. */
  sorts?: readonly ChoiceSort[];
  /** A pick: a refusal to show, null when saved. */
  save: (value: string) => Promise<string | null>;
  /** Told at the tap what is picked, and what is put back when it is refused. */
  onPick?: (value: string) => void;
  /** Shut: after a pick, on Esc, on a tap outside. */
  onShut: () => void;
  /** The line's preps, a row under the tiles (change 2026-12-04-stato §3b). */
  stati?: Parameters<typeof PrepTiles>[0];
  /** One sideways row of tiles, no band, no search (a line's brand, Q-409 (c)). */
  row?: boolean;
  /** `row`: where the one on is changed, a key at the end of what it grew into. */
  door?: { href: string; label: string } | undefined;
}) {
  const [query, setQuery] = useState("");
  // the pick shows at once, the caller's value corrects it (W-251)
  const chosen = useChosen();
  const value = chosen.now("", given);
  const first = sorts[0];
  const [by, setBy] = useState(
    first ? { sort: first.key, way: first.way ?? ("down" as Way) } : undefined,
  );
  const keys = !row && sorts.length > 1 ? sorts : [];
  const box = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const slide = useRowSlide(line, value, !(row && options.some((o) => o.face)));
  // the one on, tapped again, grows to be read (W-273 (3)); the tap that picks moves nothing
  const grown = useGrown();
  const read = row
    ? options.find((o) => o.value === grown.key && o.value === value && o.reads)
    : undefined;
  const Part = grown.inside?.ReadPart;
  // a tap outside shuts it unchanged
  useAway(box, row || inside ? undefined : onShut);
  const pick = (v: string) => {
    // a line's row stays open after a pick, to try another (Q-411); its line's name shuts it
    if (v === value) return row ? undefined : onShut();
    onPick?.(v);
    chosen.pick("", given, v, (to) =>
      save(to).then((why) => {
        if (why) onPick?.(given);
        return why;
      }),
    );
    if (!row) onShut();
  };
  const rows = choiceRows(options, query, none, by);
  const tiles = rows.map((o) => {
    const on = o.value === value;
    if (o.tint) {
      const chip = (
        <VariantChip
          key={o.value}
          v={{
            key: o.value,
            label: o.label,
            tint: o.tint,
            ...(o.face ?? (o.sub ? { meta: o.sub } : {})),
          }}
          on={on}
          {...(row && on && o.reads
            ? {
                icon: { of: o.reads.icon ?? { ui: "packs" } },
                grow: {
                  on: read === o && !!Part,
                  tile: grown.tile(o.value),
                  name: o.reads.name,
                },
              }
            : {})}
          onPick={() => (row && on && o.reads ? grown.toggle(o.value) : pick(o.value))}
        />
      );
      if (row) return chip;
      // the Library's tile, then the line's score cell: two pieces he approved, no lookalike
      return (
        <span key={o.value} className="k-itable voted k-kinrow variants k-choicerow">
          {chip}
          <span className="k-ivoto">{o.score && <RowScore score={o.score} />}</span>
        </span>
      );
    }
    return (
      <button
        key={o.value}
        type="button"
        className={"k-chip k-hchip k-choiceopt" + (on ? " on" : "")}
        aria-pressed={on}
        onClick={() => pick(o.value)}
      >
        {on && o.what ? (
          <span className="k-choicewhat">
            <b>{o.label}</b> {afterName(o.what)}
          </span>
        ) : (
          o.label
        )}
        {o.sub && <span className="k-choicesub">{o.sub}</span>}
      </button>
    );
  });
  return (
    <div
      ref={box}
      className={
        "k-stack g1 k-choicelist" +
        (row
          ? " row"
          : inside
            ? " inside" +
              (options.some((o) => o.what) ? " worded" : "") +
              (rows.length <= 3 ? " few" : "")
            : "")
      }
      role="group"
      aria-label={label}
      onKeyDown={(e) => e.key === "Escape" && onShut()}
    >
      {!row && options.length > CHOICE_SEARCH_FROM && (
        <div className="k-listhead">
          <div className="k-hrow">
            <input
              className="k-kinnew"
              type="search"
              value={query}
              placeholder={WORDS.choiceSearch(label)}
              aria-label={WORDS.choiceSearch(label)}
              autoComplete="off"
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>
      )}
      {keys.length > 0 && by && (
        <div className="k-hrow k-sortband" role="group" aria-label={WORDS.sortBy}>
          {keys.map((k) => {
            const on = k.key === by.sort;
            return (
              <HeadChip
                key={k.key}
                label={k.label}
                on={on}
                way={by.way}
                onTap={() =>
                  setBy(
                    on
                      ? pickSort({ ...by, chips: [] }, k.key)
                      : { sort: k.key, way: k.way ?? "down" },
                  )
                }
              />
            );
          })}
        </div>
      )}
      {row ? (
        <div
          ref={line}
          className={"k-choices k-kinrow variants" + (read && Part ? " grown" : "")}
          role="group"
          aria-label={label}
          onClickCapture={slide}
        >
          {tiles}
        </div>
      ) : (
        <List
          key={query + "|" + by?.sort + by?.way}
          label={label}
          gap={1}
          // the one on is in view, whatever its place (PAT-40)
          window={Math.max(LIST_WINDOW, rows.findIndex((o) => o.value === value) + 1)}
        >
          {tiles}
        </List>
      )}
      {read?.reads && Part && (
        <Part
          key={read.value}
          grown={grown}
          label={read.label}
          tint={read.tint}
          facts={read.reads.facts}
          door={door}
        />
      )}
      {preps && <PrepTiles {...preps} />}
      {chosen.toast}
    </div>
  );
}
