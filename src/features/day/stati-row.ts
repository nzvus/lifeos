/**
 * A riga's stati as the kit's `StatoTiles` (change 2026-12-04-stato §3b, round 3): the words from
 * the catalogue, each stato's drawing and «cos'è» (what it changes on this cibo, its source), each
 * micro's family for its colour, one stato per group. Pure.
 */
import type { Fact, StatoOption } from "@lifeos/kit";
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

/** His factors typed on a riga, by «stato:field», in % kept (Q-330 (a); saved after his word). */
export type OwnFactors = Readonly<Record<string, number>>;

/** A stato's factors as fact tiles (Q-330 (a), stato §22): the factor, its band under it, his own by a hold. */
export function factorsOf(
  o: Option,
  own: OwnFactors,
  set: (field: string, kept: number) => Promise<string | null>,
): Fact[] {
  const f = food.meal.ingredients.stati.factor;
  const w = food.meal.ingredients.stati;
  const pctLike = (t: Touched) => t === "resistant" || t === "resistantKept";
  const moved: Fact[] = (o.moves ?? []).map((m) => ({
    key: m.field,
    label: f.moves[m.field],
    shown:
      (m.by > 0 ? "+" : "−") +
      Math.abs(m.by).toLocaleString("it-IT") +
      (m.field === "kcal" ? "" : " g"),
    note: f.why[m.field],
  }));
  return [
    ...o.touches.map((t) => {
      const fmt = (k: number) => (pctLike(t.field) ? f.pct(k) : f.times(k));
      const mine = own[o.key + ":" + t.field];
      const bare = (k: number) =>
        pctLike(t.field) ? k.toLocaleString("it-IT") : fmt(k).slice(1);
      const source = t.band
        ? f.band(bare(t.band.lo), bare(t.band.hi), pctLike(t.field) ? " %" : "", t.band.n)
        : t.field === "weight"
          ? f.crea
          : f.cibo;
      return {
        key: t.field,
        label:
          t.field === "weight" || t.field === "all" || pctLike(t.field)
            ? f[t.field as "weight" | "all" | "resistant" | "resistantKept"]
            : w.micro[t.field as keyof typeof w.micro],
        shown: fmt(mine ?? t.kept),
        note: mine !== undefined ? f.own(fmt(t.kept)) : source,
        edit: {
          // typed as he reads it: the factor (0,7), or the % for the starch
          value: pctLike(t.field) ? (mine ?? t.kept) : (mine ?? t.kept) / 100,
          digits: pctLike(t.field) ? 1 : 2,
          save: (v: number) =>
            set(t.field, pctLike(t.field) ? v : Math.round(v * 1000) / 10),
        },
      };
    }),
    ...moved,
  ];
}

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
  own: OwnFactors = {},
  setOwn?: (key: string, field: string, kept: number) => Promise<string | null>,
) {
  const w = food.meal.ingredients.stati;
  // only what the pick allows (no conservazione before a cottura: W-86's rule), and what is on
  const shown = st.options.filter(
    (o) => on.includes(o.key) || offered(on, o, st.options, st.start),
  );
  const options: StatoOption[] = shown.map((o) => {
    const drawing = o.key === "parteEdibile" ? (o.refuse ?? "sbucciato") : o.key;
    // the voto it leaves: on, the pick as it is; off, the pick after its tap (stato §22)
    const after = on.includes(o.key) ? on : toggled(on, o.key, st.options, st.start);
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
              },
            ],
      ),
      ...(voto !== undefined ? { voto } : {}),
      ...(setOwn
        ? { factors: factorsOf(o, own, (field, kept) => setOwn(o.key, field, kept)) }
        : {}),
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
    onToggle: (key: string) => set(toggled(on, key, st.options, st.start)),
  };
}

/**
 * Each riga's stati as `StatoTiles` props by line: the riga's saved ones (none saved: the cibo's
 * default), a tap shown at once and saved (Q-332 (a)); a refusal puts back what was there.
 */
export function useStatiRows() {
  const [stati, setStati] = useState<Record<string, readonly string[]>>({});
  // his factors by riga (Q-330's round: shown, not saved until his word)
  const [own, setOwn] = useState<Record<string, OwnFactors>>({});
  return (
    lineId: string,
    name: string,
    st: StatiOf,
    saved: readonly string[] | undefined,
    save: (on: readonly string[], said: string) => Promise<string | null>,
  ) => {
    const was = stati[lineId] ?? saved ?? st.on ?? [];
    return statiTiles(
      name,
      st,
      was,
      (on) => {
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
      },
      own[lineId] ?? {},
      async (key, field, kept) => {
        if (!(kept > 0)) return food.meal.ingredients.stati.factor.refused;
        setOwn((all) => ({
          ...all,
          [lineId]: { ...all[lineId], [key + ":" + field]: kept },
        }));
        return null;
      },
    );
  };
}
