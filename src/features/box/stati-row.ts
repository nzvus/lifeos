/**
 * A riga's stati as the kit's `StatoTiles` (change 2026-12-04-stato §3b, round 3): the words from
 * the catalogue, each stato's drawing and «cos'è» (what it changes on this cibo, its source), each
 * micro's family for its colour, one stato per group. Pure.
 */
import type { StatoOption } from "@lifeos/kit";
import { food } from "@/i18n/food";
import { useState } from "react";
import {
  offered,
  pickKey,
  toggled,
  type Refuse,
  type Start,
  type StateGroup,
  type StatoKey,
  type Touched,
} from "@/core/food/states";

/** A cibo's stati on the day: the start as bought (data, no tile: W-84) and those that apply. */
export type StatiOf = {
  start: Start;
  /** Not said by its name: the default, a stima. */
  guessed: boolean;
  options: readonly {
    key: StatoKey;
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
  }[];
  /** The stati on by default (the preparazione: FD-09 applies the share today). */
  on?: readonly StatoKey[];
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

type Option = StatiOf["options"][number];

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

export function statiTiles(
  name: string,
  st: StatiOf,
  on: readonly string[],
  set: (on: readonly string[]) => void,
  /**
   * A cibo's own box (Q-336 (a)): each stato alone, one at a time, to see and set its own
   * factors — not a pick (no chain, no parte edibile: its share is a fact tile there).
   */
  lens = false,
) {
  const w = food.meal.ingredients.stati;
  // only what the pick allows (no conservazione before a cottura: W-86's rule), and what is on
  const shown = lens
    ? st.options.filter((o) => o.key !== "parteEdibile")
    : st.options.filter(
        (o) => on.includes(o.key) || offered(on, o, st.options, st.start),
      );
  const options: StatoOption[] = shown.map((o) => {
    const drawing = o.key === "parteEdibile" ? (o.refuse ?? "sbucciato") : o.key;
    // the voto it leaves: on, the pick as it is; off, the pick after its tap (stato §22)
    const after = lens
      ? [o.key]
      : on.includes(o.key)
        ? on
        : toggled(on, o.key, st.options, st.start);
    const voto = st.votoOf?.[pickKey(after)];
    return {
      key: o.key,
      label: w.names[drawing],
      group: o.group,
      drawing,
      // the resistant starch's share is a gain, said in words: not a fill
      touches: o.touches.flatMap((t) =>
        t.field === "resistant"
          ? []
          : [
              {
                key: t.field,
                family: familyOf(t.field),
                kept: t.kept,
                ...(t.band ? { band: bandWords(t.band) } : {}),
              },
            ],
      ),
      ...(voto !== undefined ? { voto } : {}),
      about: {
        what: w.what[drawing],
        touches: changesOf(o),
        ...(o.source ? { source: o.source } : {}),
      },
    };
  });
  return {
    label: w.label(name),
    options,
    value: on,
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
export function useStatiRows() {
  const [stati, setStati] = useState<Record<string, readonly string[]>>({});
  const row = (
    lineId: string,
    name: string,
    st: StatiOf,
    saved: readonly string[] | undefined,
    save: (on: readonly string[], said: string) => Promise<string | null>,
  ) => {
    const was = stati[lineId] ?? saved ?? st.on ?? [];
    return statiTiles(name, st, was, (on) => {
      setStati((all) => ({ ...all, [lineId]: on }));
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
        if (refused !== null) setStati((all) => ({ ...all, [lineId]: was }));
      });
    });
  };
  /**
   * A pasto's keeping row (stato §29, W-88 (3)): only the stati of keeping and warming; a tap
   * sets the stato on each riga that can take it (totals = parts), the righe's own rows at once.
   */
  const keeping = (name: string, lines: readonly KeepLine[]) => {
    const cur = (l: KeepLine) => stati[l.lineId] ?? l.saved ?? l.st.on ?? [];
    const tiles = keepingTiles(
      name,
      lines.map((l) => ({ ...l, on: cur(l) })),
    );
    if (!tiles) return null;
    return {
      ...tiles,
      onToggle: (key: string) => {
        const next = keepingTap(
          lines.map((l) => ({ ...l, on: cur(l) })),
          key,
          tiles.value.includes(key),
        );
        if (next.length === 0) return;
        setStati((all) => ({
          ...all,
          ...Object.fromEntries(next.map((n) => [n.line.lineId, n.on])),
        }));
        // one after another: each riga its own save, as its own row's tap (quiet)
        void next.reduce(
          (p, n) =>
            p.then(() =>
              n.line.save(n.on, "").then((refused) => {
                if (refused !== null)
                  setStati((all) => ({ ...all, [n.line.lineId]: n.line.on }));
              }),
            ),
          Promise.resolve(),
        );
      },
    };
  };
  return Object.assign(row, { keeping });
}

/** A riga under a pasto's keeping row: its stati, its saved pick, its save. */
export type KeepLine = {
  lineId: string;
  label: string;
  st: StatiOf;
  saved: readonly string[] | undefined;
  save: (on: readonly string[], said: string) => Promise<string | null>;
};

const KEEPING: readonly StateGroup[] = ["conservazione", "riscaldamento"];

/** Whether a riga with pick `on` has `key` on, or can take it (the chain's rule). */
function takes(l: KeepLine & { on: readonly string[] }, key: string): boolean {
  const o = l.st.options.find((x) => x.key === key);
  return !!o && (l.on.includes(key) || offered(l.on, o, l.st.options, l.st.start));
}

/**
 * A pasto's keeping tiles from its righe (stato §29): each keeping stato some riga can take; on
 * when every riga that can take it has it. Its «cos'è» names the righe it goes on. Pure.
 */
export function keepingTiles(
  name: string,
  lines: readonly (KeepLine & { on: readonly string[] })[],
) {
  const w = food.meal.ingredients.stati;
  const keys: { key: StatoKey; group: StateGroup }[] = [];
  for (const l of lines)
    for (const o of l.st.options)
      if (KEEPING.includes(o.group) && !keys.some((k) => k.key === o.key))
        keys.push({ key: o.key, group: o.group });
  keys.sort((a, b) => KEEPING.indexOf(a.group) - KEEPING.indexOf(b.group));
  const options: StatoOption[] = keys.flatMap(({ key, group }) => {
    const on = lines.filter((l) => takes(l, key));
    if (on.length === 0) return [];
    return [
      {
        key,
        label: w.names[key as keyof typeof w.names],
        group,
        drawing: key,
        touches: [],
        // the righe first: the «cos'è» shows one line until tapped (design.md 6, stato §29)
        about: {
          what:
            w.onLines(on.map((l) => l.label)) + " " + w.what[key as keyof typeof w.what],
          touches: "",
        },
      },
    ];
  });
  if (options.length === 0) return null;
  const value = options
    .filter((o) => lines.every((l) => !takes(l, o.key) || l.on.includes(o.key)))
    .map((o) => o.key);
  return { label: w.label(name), options, value };
}

/** A tap on a pasto's keeping stato: each riga it changes, and its new pick (the chain's rule). */
export function keepingTap(
  lines: readonly (KeepLine & { on: readonly string[] })[],
  key: string,
  wasOn: boolean,
) {
  return lines.flatMap((l) =>
    takes(l, key) && l.on.includes(key) === wasOn
      ? [{ line: l, on: toggled(l.on, key, l.st.options, l.st.start) }]
      : [],
  );
}

/** A band in words, as the micro columns show it beside a factor («0,25–0,75», «7 cibi»). */
export function bandWords(b: { lo: number; hi: number; n?: number }): string {
  const f = food.meal.ingredients.stati.factor;
  const bare = (k: number) => f.times(k).slice(1);
  return f.band(bare(b.lo), bare(b.hi), "", b.n);
}
