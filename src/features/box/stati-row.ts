/**
 * A riga's stati as the kit's `StatoTiles` (change 2026-12-04-stato §3b, round 3): the words from
 * the catalogue, each stato's drawing and «cos'è» (what it changes on this cibo, its source), each
 * micro's family for its colour, one stato per group. Pure.
 */
import type { StatoOption as PrepOption, StatoTouch as PrepTouch } from "@lifeos/kit";
import { food } from "@/i18n/food";
import { useState } from "react";
import {
  offered,
  pickKey,
  toggled,
  BOUGHT,
  type Bought,
  type Refuse,
  type Start,
  type StateGroup,
  type PrepKey,
  type Touched,
} from "@/core/food/states";

/** A stato changes the cibo's values, which every criterion of the Pasto reads: its «?» (W-116). */
const PREPS_HOW = "/oggi/andamento/come-valutiamo?modello=food";

/** A cibo's stati on the day: the start as bought (data, no tile: W-84) and those that apply. */
export type PrepsOf = {
  start: Start;
  /** What it already is when bought, each locked on the row: two can hold (W-166; Q-456 (a)). */
  bought?: readonly Bought[];
  /** Not said by its name: the default, a stima. */
  guessed: boolean;
  options: readonly {
    key: PrepKey;
    group: StateGroup;
    /** The starts it takes (the chain's rule, `allowed`). */
    from: readonly Start[];
    /** The parte edibile's refuse, its name. */
    refuse?: Refuse;
    touches: readonly {
      field: Touched;
      kept: number;
      band?: { lo: number; hi: number; n?: number };
      /** His own for this cibo (`stato.<key>.<micro>`), not its gruppo's. */
      own?: true;
    }[];
    /** What it moves on 100 g as bought, derived from its factor: carbs, fibre, kcal (Q-330 (a)). */
    moves?: readonly { field: "carbs" | "fibre" | "kcal"; by: number }[];
    /** The table's rows behind it. */
    source?: string;
    /** No source has a number for its gruppo: it changes nothing until he types his own (Q-416 (a)). */
    nodata?: true;
    /** Turned off for this cibo in the Elenco (W-141 M3): not offered on a riga. */
    hidden?: true;
  }[];
  /** No gruppo on the cibo (a barcode's, W-165): no stato is known for it. */
  noGroup?: true;
  /** The stati on by default (the preparazione: FD-09 applies the share today). */
  on?: readonly PrepKey[];
  /** The cibo's voto as bought. */
  voto?: number;
  /** The cibo's voto by pick (`pickKey`): every pick the chain allows (stato §22). */
  votoOf?: Readonly<Record<string, number>>;
};

const MINERALS = new Set(["ca", "fe", "mg", "k", "na"]);
const familyOf = (f: Touched) =>
  f === "weight"
    ? "water"
    : f === "all"
      ? "all"
      : f === "resistantKept"
        ? "fibre"
        : MINERALS.has(f)
          ? "min"
          : "vit";

type Option = PrepsOf["options"][number];

/**
 * What the cibo's own box lets him set on the row (W-141 M2, M3; W-165, W-166): what it already
 * is when bought — the lock held opens its three chips in the row, two can be on — and a stato
 * off for this cibo.
 */
export type PrepsEdit = {
  buy?: (marks: readonly Bought[]) => void;
  off?: (key: string, off: boolean) => void;
};

/**
 * What a saved pasto's riga offers (Q-456 (a): each kind of stato has one home): how it is made,
 * the ricetta's own — the parte edibile and the cottura; keeping and warming are a day's.
 */
export const RICETTA: readonly StateGroup[] = ["preparazione", "cottura"];

/** How many squares a ricetta's row holds with no fold, one of them open, at 320 (measured). */
const UNFOLDED = 7;

/** The start tile's key among a row's tiles: never a riga's stato, never saved. */
const START_KEY = "start";

/** What a stato changes on this cibo, in words: the share eaten, or each micro, the water, the resistant starch. */
export function changesOf(o: Option): string {
  const w = food.meal.ingredients.stati;
  const all = o.touches.find((t) => t.field === "all");
  if (all) return w.share(all.kept);
  return w.changes(
    o.touches.map((t) =>
      t.field === "weight"
        ? w.water(t.kept - 100)
        : t.field === "resistant"
          ? w.resistant(t.kept)
          : t.field === "resistantKept"
            ? w.resistantKept(t.kept)
            : w.micro[t.field as keyof typeof w.micro] + " −" + (100 - t.kept) + " %",
    ),
  );
}

/**
 * A stato's tile marks (one look for every stato, his 4 Dec «uniformali»): each thing it changes
 * and what is kept of it; the resistant starch as the starch that stays starch, in the fibre's
 * colour (a share of it turns to fibre), so In frigo and In freezer fill as the cotture do.
 */
export function tileTouches(o: Option): PrepTouch[] {
  return o.touches.map((t) =>
    t.field === "resistant"
      ? { key: t.field, family: "fibre" as const, kept: 100 - t.kept }
      : {
          key: t.field,
          family: familyOf(t.field),
          kept: t.kept,
          ...(t.band ? { band: bandWords(t.band) } : {}),
        },
  );
}

export function prepsTiles(
  name: string,
  st: PrepsOf,
  on: readonly string[],
  set: (on: readonly string[]) => void,
  /**
   * A cibo's own box (Q-336 (a)): each stato alone, one at a time, to see and set its own
   * factors — not a pick (no chain, no parte edibile: its share is a fact tile there).
   */
  lens = false,
  edit?: PrepsEdit,
  /**
   * The groups this place offers to pick (Q-456 (a)); none: every group. One of another group
   * already on stays, lit, and a tap takes it off — it is not offered again here.
   */
  only?: readonly StateGroup[],
) {
  const w = food.meal.ingredients.stati;
  // only what the pick allows (no conservazione before a cottura: W-86's rule), and what is on
  // the row is the chain's next step (the round of 11 Dec: nine squares do not fit a phone's
  // row): once a cottura, a keeping or a warming is on — in a lens, lit — the other cotture fold
  // away, and a second tap on it brings them back; keeping and warming show from then on
  const groupOf = (k: string) => st.options.find((o) => o.key === k)?.group;
  const cooked = on.some(
    (k) => groupOf(k) !== undefined && groupOf(k) !== "preparazione",
  );
  const bought = st.bought ?? (st.start === "crudo" ? [] : [st.start as Bought]);
  // a place that offers the cotture alone (a ricetta) folds nothing while its squares fit a
  // riga's row at 320 with one open (seven: 6 × 28 + 60 + 6 × 4 = 252 px in 254) — one tap
  // changes the cottura; an eighth (a meat's seven cotture and its bone, a lock, a keeping
  // saved before) folds again
  const inView =
    bought.length +
    st.options.filter(
      (o) => on.includes(o.key) || (!o.hidden && (!only || only.includes(o.group))),
    ).length;
  const unfolded = !!only && inView <= UNFOLDED;
  const folded = (o: Option) =>
    !unfolded && o.group === "cottura" && cooked && !on.includes(o.key);
  const shown = lens
    ? st.options.filter(
        (o) =>
          o.key !== "parteEdibile" &&
          !folded(o) &&
          (o.group === "cottura" || cooked || st.start === "giàCotto"),
      )
    : st.options.filter(
        (o) =>
          on.includes(o.key) ||
          // not one he turned off for this cibo, in the Elenco (W-141 M3)
          (!o.hidden &&
            !folded(o) &&
            (!only || only.includes(o.group)) &&
            offered(on, o, st.options, st.start)),
      );
  // held, a lock opens what the cibo can be when bought as chips in the row, in place (his
  // W-165 «tenendo premuto», W-166 «i chip con le icone», «precotto e congelato»: two can be on)
  const held =
    lens && edit?.buy
      ? {
          chips: {
            title: w.buyTitle,
            what: w.buyWhat,
            options: BOUGHT.map((b) => ({
              key: b,
              label: w.starts[b],
              drawing: b,
              on: bought.includes(b),
            })),
            toggle: (key: string) =>
              edit.buy!(
                bought.includes(key as Bought)
                  ? bought.filter((b) => b !== key)
                  : [...bought, key as Bought],
              ),
          },
        }
      : {};
  // what the lock means, and how it is changed, said first: the tile shows one line (W-165)
  const lockSays = "chips" in held ? w.buyHold + " " : "";
  // what it is when bought: the chain's first tiles, on and locked (his W-141, 6 Dec «mettere
  // uno stato surgelato e locarlo»; never «Crudo»: his W-84) — set on the cibo
  const first: PrepOption[] =
    bought.length === 0
      ? "chips" in held
        ? // bought raw: no tile of its own (his W-84), only the lock that is held
          [
            {
              key: START_KEY,
              label: w.buyTitle,
              group: "start",
              drawing: "",
              touches: [],
              locked: true,
              nodata: true,
              bare: true,
              about: { how: PREPS_HOW, what: lockSays + w.startRaw, touches: "" },
              ...held,
            },
          ]
        : []
      : bought.map((b, i) => ({
          key: i === 0 ? START_KEY : START_KEY + "." + b,
          label: w.starts[b],
          group: "start",
          drawing: b,
          // nothing is taken from the label's values: the whole tile filled, as every stato's
          touches: [{ key: "all", family: "all" as const, kept: 100 }],
          locked: true,
          ...(i === 0 && st.voto !== undefined ? { voto: st.voto } : {}),
          about: { how: PREPS_HOW, what: lockSays + w.startWhat[b], touches: "" },
          ...held,
        }));
  // no gruppo (a barcode's cibo, W-165): nothing is known of its stati — the row says so
  const missing: PrepOption[] = st.noGroup
    ? [
        {
          key: "noGroup",
          label: w.noGroup,
          group: "start",
          drawing: "",
          touches: [],
          off: true,
          nodata: true,
          bare: true,
          about: { what: w.noGroupWhat, touches: "" },
        },
      ]
    : [];
  const options: PrepOption[] = shown.map((o) => {
    const drawing = o.key === "parteEdibile" ? (o.refuse ?? "sbucciato") : o.key;
    // the voto it leaves: on, the pick as it is; off, the pick after its tap (stato §22)
    const after = lens
      ? [o.key]
      : on.includes(o.key)
        ? on
        : toggled(on, o.key, st.options, st.start);
    const score = st.votoOf?.[pickKey(after)];
    return {
      key: o.key,
      label: w.names[drawing],
      group: o.group,
      drawing,
      touches: tileTouches(o),
      ...(score !== undefined ? { voto: score } : {}),
      ...(o.nodata ? { nodata: true } : {}),
      // off for this cibo: the kit's dimmed look; a hold turns it off and on (W-141 M3)
      ...(lens && o.hidden ? { off: true } : {}),
      ...(lens && edit?.off ? { onHold: () => edit.off!(o.key, !o.hidden) } : {}),
      about: {
        how: PREPS_HOW,
        what:
          (lens && o.hidden ? w.offWhat + " " : "") +
          (o.nodata ? w.noData : w.what[drawing]),
        touches: o.nodata ? "" : changesOf(o),
        ...(o.source ? { source: o.source } : {}),
      },
    };
  });
  return {
    label: w.label(name),
    options: [...first, ...missing, ...options],
    value: on,
    ...(lens ? { lens: true } : {}),
    // one per group: a tap sets it and clears its group's other, a second tap clears it; what
    // the new pick no longer allows goes with it
    onToggle: (key: string) =>
      set(
        lens ? (on.includes(key) ? [] : [key]) : toggled(on, key, st.options, st.start),
      ),
  };
}

/**
 * Each riga's stati as `StatoTiles` props by line: the riga's saved ones (none saved: the cibo's
 * default), a tap shown at once and saved (Q-332 (a)); a refusal puts back what was there.
 */
export function usePrepsRows() {
  const [preps, setPreps] = useState<Record<string, readonly string[]>>({});
  const row = (
    lineId: string,
    name: string,
    st: PrepsOf,
    saved: readonly string[] | undefined,
    save: (on: readonly string[], said: string) => Promise<string | null>,
    only?: readonly StateGroup[],
  ) => {
    const was = preps[lineId] ?? saved ?? st.on ?? [];
    const set = (on: readonly string[]) => {
      setPreps((all) => ({ ...all, [lineId]: on }));
      const w = food.meal.ingredients.stati;
      const said =
        on.length === 0
          ? w.none
          : on
              .map((k) => {
                const o = st.options.find((x) => x.key === k);
                const d = o?.key === "parteEdibile" ? (o.refuse ?? "sbucciato") : k;
                return w.names[d as keyof typeof w.names];
              })
              .join(" · ");
      void save(on, said).then((refused) => {
        if (refused !== null) setPreps((all) => ({ ...all, [lineId]: was }));
      });
    };
    return prepsTiles(name, st, was, set, false, undefined, only);
  };
  return row;
}

/** A band in words, as the micro columns show it beside a factor («0,25–0,75», «7 cibi»). */
export function bandWords(b: { lo: number; hi: number; n?: number }): string {
  const f = food.meal.ingredients.stati.factor;
  const bare = (k: number) => f.times(k).slice(1);
  return f.band(bare(b.lo), bare(b.hi), "", b.n);
}
