"use client";
/**
 * The one builder of a thing's Box (Deliver ③, proposal §132; PAT-30, VIS-40, VIS-102): the caller
 * gives its slots already in its plan's order, each in the shape of its instrument, and this draws
 * every slot the same way for every type — never by type (PAT-81):
 * - `word: string` → a door that only says its value (a name, NOVA 1);
 * - `words: string[]` → a sideways `ChipRow` of names, open, before the doors (facts, members);
 * - `trend` → a door with the last value, its `Chart` behind it when there are two points or more;
 * - `nutrients` → a door with its `Nutrients` behind it;
 * - `rows` → a door with the count, the members as their own Box rows behind it (a meal's cibi).
 * `variants` are a thing's children he picks (a cibo's marche, §132 (b)): each has its own head
 * and slots; one is on at first (the caller's rule), a tap on another redraws the Box with it.
 */
import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { Andamento, type AndamentoData } from "./Andamento";
import { Chart, type ChartData } from "./Chart";
import { Cube, type CubeData, type CubeHands } from "./Cube";
import { LiveChips, type LiveStep } from "./LiveRun";
import { LiveCard, type LiveCardData } from "./LiveCard";
import { ChipRow } from "./ChipRow";
import { StepEnds } from "./Stepper";
import { Trend, type TrendData } from "./Trend";
import { Voto } from "./Voto";
import { Nutrients } from "./Nutrients";
import type { NutrientsData } from "./nutrient-rows";
import { ThingBox, type ThingBoxPlace } from "./ThingBox";
import { Box, type BoxDoor, type BoxEntry } from "./Box";
import { List } from "./List";
import { Glyph } from "./Glyph";
import { PartLightContext, PRICE_LIT, type LitFactors } from "./part-light";
import { SmallFacts } from "./SmallFact";
import { VariantRow, variantTile, type VariantTile } from "./VariantRow";
import { FactRow, type Fact } from "./FactRow";
import { BarcodeBand } from "./BarcodeBand";
import { InfoTile, type InfoTileData } from "./InfoTile";
import { KinRows } from "./KinRows";
import { StatoTiles } from "./StatoTiles";
import { WORDS } from "./words";
import { useFieldSave } from "./field-save";

type Base = { key: string; label: string };
export type PlanSlot =
  | (Base & { word: string })
  | (Base & { words: string[] })
  | (Base & { trend: ChartData; value: string; caption?: string })
  | (Base & { nutrients: NutrientsData; value?: string })
  | (Base & { rows: BoxEntry[]; value?: string });

/**
 * A slot that is its instrument's approved piece, as data (PAT-108): the box draws the piece,
 * unchanged, in the bars' band — a stock, a trend, the days' cells, a night (the `Andamento`
 * panels), an activity's parts (its `Cube`), or a row of the thing's own he picks one of (an
 * esercizio's sessions: `VariantRow`, the caller keeps the pick). No caller places one by hand.
 */
export type PlanInstrument = { key: string } & (
  | { andamento: AndamentoData }
  // a reach over time: the line and its goal's band (VIS-115's chart, Q-183 (a))
  | { trend: TrendData }
  // the `Cube`'s own props: a live activity follows the pick, takes a tap on a set, rings one
  | ({ cube: CubeData } & CubeHands)
  // a finished activity drawn as the live one (W-129 (23)): its chips, its card, a lit set's tiles
  | { ground: LiveGround }
  | {
      pick: {
        items: VariantTile[];
        on: string | undefined;
        onPick: (key: string) => void;
        /** The row's name, for a screen reader. */
        label: string;
      };
    }
);

/** A finished activity as the live screen draws it (W-129 (23), his 6 Dec «identici»): the
 * live pieces' own props — the parts' chips, the card, the lit set's tiles. */
export type LiveGround = {
  /** None for a ground of one part (an esercizio's own box, W-129 (24)). */
  chips?: Pick<ComponentProps<typeof LiveChips>, "label" | "chips" | "lit" | "pick">;
  card: LiveCardData;
  steps?: { label: string; hue?: string | undefined; steps: readonly LiveStep[] };
};

/**
 * A thing's own band above the actions, as data (PAT-108): each is one kit piece's own props,
 * drawn unchanged — its kin (`KinRows`, PAT-103), a barcode asked (`BarcodeBand`, his §226),
 * values he steps one by one (an `ActionRow` of steppers: the water's drinks, his §272), a note
 * (`InfoTile`: what does not sit together, FD-08). The state behind one (a camera, a timer, a
 * server call) is the caller's; no caller places a drawing in the box.
 */
export type PlanBand = { key: string } & (
  | { kin: ComponentProps<typeof KinRows> }
  | { barcode: ComponentProps<typeof BarcodeBand> }
  | { steps: PlanAction[] }
  | { note: InfoTileData }
);

/** Says the box opened, and shut again: mounted only while it is open (W-10, read on open). */
function Opened({ on }: { on: (open: boolean) => void }) {
  useEffect(() => {
    on(true);
    return () => on(false);
  }, [on]);
  return null;
}

/**
 * A thing's misure as data (PAT-108): the box draws them as the approved cells (`Nutrients`
 * inline: icon · number · unit · chevrons over its bar), linked to its voto (§200 (2)–(3)).
 * `byPart`: it has parts (a pasto's ingredients) — a macro picked cuts its bar by kinds, the
 * part touched is lit in every bar (§174, A4). `save`: the picked cell's number edited in
 * place (his §197, PAT-13). `waiting`: read on open, a shimmer of what comes (PAT-71).
 * `facts`: misure that are words today (an esercizio's andamento and records): `FactRow` tiles.
 */
export type PlanMisure =
  | { waiting: true }
  | { facts: Fact[]; label: string }
  | {
      nutrients: NutrientsData;
      byPart?: boolean;
      save?: (key: string, value: number) => Promise<string | null>;
    };

/**
 * One of the box's actions (PAT-101): a verb (a button or a link), a value he steps (porzioni),
 * or a danger verb, drawn as an icon at the row's end (Elimina = the trash; `label` its aria).
 */
export type PlanAction = { key: string; label: string } & (
  | {
      onClick: () => void;
      aria?: string;
      danger?: "delete";
      /** It waits (a tap being saved): in place, dimmed, not tappable — never gone (PAT-15). */
      disabled?: boolean;
      /** A mode he switches (the bar's «Ingredienti» · «Nutrienti»): a chip, on or off. */
      pressed?: boolean;
      /**
       * A verb drawn as its icon in its own colour, with the row's other icons (§172: «Unisci»);
       * «done» the tick that marks it fatto, on when `pressed` (an assunzione's, §273).
       */
      // «log» the pasto salvato's «Registra» (PAT-60); «refresh» an archived «Ripristina» (Q-465)
      icon?: "merge" | "done" | "log" | "refresh";
      /** What it opens in place, under the row, while on (PAT-100, rule 05: no pop-up; Q-381 (a)). */
      opened?: ReactNode;
    }
  | {
      href: string;
      /**
       * A link drawn as an icon, at the row's end with the trash (his §145, §167; `label` its
       * aria): «link» its page (last), «why» how it is judged (?), «log» it put in the day.
       */
      icon?: "link" | "why" | "log";
    }
  | NoteAction
  | StepAction
);

/**
 * His own words on the thing (a voce's nota; PAT-13 R9, Q-392 (a); his W-134: «una piccola tile
 * con icona vicino punto interrogativo e cestino… se la tocchi si estende in una tile in cui
 * scrivi in place»): a key beside «?» and the bin, faint while empty, showing its words once
 * written (cut by its width); tapped, the actions row itself is the field, the row's own height
 * — nothing moves, no word appears (R1, R2). `label` its name for a screen reader.
 */
export type NoteAction = {
  note: { text: string; save: (text: string) => Promise<string | null> };
};

/** A stepped value of the row (PAT-101): its tile opens into the kit's one stepper (W-48). */
export type StepAction = {
  /** `prefix`: a sign before the number, drawn quieter («×», his §215). */
  step: { value: string; minus: string; plus: string; prefix?: string };
  onMinus: () => void;
  onPlus: () => void;
  /** Typed in place (W-48): the number as typed («1,5», «250»), its unit, and what it sets. */
  typed?: { value: string; unit?: string; onSet: (n: number) => void };
};

/** The actions row (PAT-101): sideways, never wrapping; the danger verbs last, as icons. */
export function ActionRow({ actions }: { actions: PlanAction[] }) {
  if (actions.length === 0) return null;
  const danger = (a: PlanAction) => "danger" in a && !!a.danger;
  const icon = (a: PlanAction) => "icon" in a && !!a.icon;
  const page = (a: PlanAction) => "icon" in a && a.icon === "link";
  const noted = (a: PlanAction) => "note" in a;
  // the words first; then the icons — registra, «?», the nota, the trash — and the page last (§167)
  const ordered = [
    ...actions.filter((a) => !danger(a) && !icon(a) && !noted(a)),
    ...actions.filter((a) => icon(a) && !page(a)),
    ...actions.filter(noted),
    ...actions.filter(danger),
    ...actions.filter(page),
  ];
  const opened = actions.find((a) => "opened" in a && a.opened);
  const [noting, setNoting] = useState(false);
  const nota = actions.find((a) => "note" in a);
  // the same row, so nothing above or below it is drawn anew (R1)
  const typing = noting && nota && "note" in nota ? nota : null;
  return (
    <>
      <div
        className={"k-hrow k-actrow" + (typing ? " noting" : "")}
        role="group"
        aria-label={WORDS.actions}
      >
        {typing && <NoteField a={typing} close={() => setNoting(false)} />}
        {(typing ? [] : ordered).map((a) =>
          "step" in a ? (
            <StepTile key={a.key} a={a} />
          ) : "note" in a ? (
            <button
              key={a.key}
              type="button"
              className={"k-btn act icon note" + (a.note.text ? " written" : "")}
              aria-label={a.label + (a.note.text ? ": " + a.note.text : "")}
              onClick={() => setNoting(true)}
            >
              <Glyph of={{ ui: "note" }} decorative />
              {a.note.text && <span className="k-notewords">{a.note.text}</span>}
            </button>
          ) : "href" in a && a.icon ? (
            <a
              key={a.key}
              className={"k-btn act icon " + a.icon}
              href={a.href}
              aria-label={a.label}
            >
              <Glyph of={{ ui: a.icon }} decorative />
            </a>
          ) : "href" in a ? (
            <a key={a.key} className="k-btn act" href={a.href}>
              {a.label}
            </a>
          ) : "onClick" in a && a.icon ? (
            <button
              key={a.key}
              type="button"
              className={"k-btn act icon " + a.icon + (a.pressed ? " on" : "")}
              aria-label={a.aria ?? a.label}
              {...(a.pressed === undefined ? {} : { "aria-pressed": a.pressed })}
              title={a.label}
              onClick={a.onClick}
            >
              <Glyph of={{ ui: a.icon }} decorative />
            </button>
          ) : a.danger ? (
            <button
              key={a.key}
              type="button"
              className="k-btn act icon danger"
              aria-label={a.aria ?? a.label}
              title={a.label}
              onClick={a.onClick}
            >
              <Glyph of={{ ui: a.danger }} decorative />
            </button>
          ) : (
            <button
              key={a.key}
              type="button"
              className={a.pressed === undefined ? "k-btn act" : "k-chip"}
              {...(a.pressed === undefined ? {} : { "aria-pressed": a.pressed })}
              {...(a.aria ? { "aria-label": a.aria } : {})}
              disabled={a.disabled}
              onClick={a.onClick}
            >
              {a.label}
            </button>
          ),
        )}
      </div>
      {!typing && opened && "opened" in opened && opened.opened}
    </>
  );
}

/** The actions row as the nota's field (R9): its icon, the words typed; leaving or Enter saves. */
function NoteField({
  a,
  close,
}: {
  a: { label: string } & NoteAction;
  close: () => void;
}) {
  const field = useFieldSave({
    value: a.note.text,
    parse: (raw) => ({ ok: raw.trim() }),
    save: a.note.save,
    close,
  });
  return (
    <label className="k-notefield">
      <Glyph of={{ ui: "note" }} decorative />
      <input
        className="k-noteinput"
        type="text"
        defaultValue={a.note.text}
        aria-label={a.label}
        enterKeyHint="done"
        {...field}
      />
    </label>
  );
}

/**
 * A value he steps (porzioni), drawn as a parent's multiplier (his §163, §203): a bare number
 * that opens in place into − n + (PAT-13; W-48: the number typed), and shuts on a tap outside it.
 */
function StepTile({ a }: { a: { key: string; label: string } & StepAction }) {
  const [open, setOpen] = useState(false);
  // the number in the display face, its sign quieter before it (his §215: «fai la tile meglio»)
  const num = (
    <>
      {a.step.prefix && (
        <span className="k-steppre" aria-hidden="true">
          {a.step.prefix}
        </span>
      )}
      <span className="k-stepv">{a.step.value}</span>
    </>
  );
  // opened, the kit's one stepper: − and + the tile's own ends, the number typed (W-48)
  return open ? (
    <StepEnds
      label={a.label}
      shown={a.step.value}
      prefix={a.step.prefix}
      typed={a.typed}
      less={{ aria: a.step.minus, onClick: a.onMinus }}
      more={{ aria: a.step.plus, onClick: a.onPlus }}
      onShut={() => setOpen(false)}
    />
  ) : (
    <button
      type="button"
      className="k-btn act k-stepnum"
      aria-label={a.label + " " + a.step.value}
      aria-expanded={false}
      onClick={() => setOpen(true)}
    >
      {num}
    </button>
  );
}

export type PlanVariant = {
  key: string;
  /** Its chip: its name, and a short value beside it (a price). */
  label: string;
  meta?: string;
  /** A long press on its chip renames it (his §311, PAT-13): a refusal, or null. */
  onRename?: (name: string) => Promise<string | null>;
  /** Held, its bin beside its name's field (Q-463 (M1)): the caller deletes or archives it. */
  onRemove?: () => void;
  /** Its colour (a marca's, W-40): its chip's stripe and fill. */
  tint?: string;
  planned?: true; // not written yet: a barcode's preview (Q-464 (P1))
  /** What it changes in the head (its number, its voto). */
  head?: Partial<Pick<BoxEntry, "value" | "score" | "meta" | "strip">>;
  /** Its own € tile (a marca's price for his usual amount, Q-237 (a)); wins over the box's. */
  price?: { v: string; w: string };
  slots: PlanSlot[];
  /** Its own misure, linked like the box's (§197: a marca's, edited in place); wins over both. */
  misure?: PlanMisure;
  /** Its own facts and halves, in place of the box's when it is the one on (his §218). */
  facts?: Fact[];
  halves?: PlanHalves;
  /**
   * Its own children he picks, one level down (a marca's confezioni, W-40 zone 1, Q-153 (a)):
   * the same row under it, «+» first.
   */
  children?: {
    items: VariantTile[];
    onAdd?: (name: string) => Promise<string | null>;
    words: { row: string; add: string; name: string; rename?: string };
    /**
     * A child's own box by its key, when it has one (a confezione whose label differs, FD-01,
     * Q-153 (a)): picked, its misure and its voto take the marca's place.
     */
    own?: Record<string, { misure?: PlanMisure; head?: PlanVariant["head"] }>;
  };
};

/** A slot drawn as a door, or null when it is a row of names (drawn above the doors). */
export function slotDoor(s: PlanSlot): BoxDoor | null {
  if ("words" in s) return null;
  if ("word" in s) return { key: s.key, label: s.label, value: s.word };
  if ("trend" in s)
    return {
      key: s.key,
      label: s.label,
      value: s.value,
      ...(s.trend.y.length > 1
        ? {
            panel: (
              <Chart
                type="trend"
                data={s.trend}
                {...(s.caption ? { caption: s.caption } : {})}
              />
            ),
          }
        : {}),
    };
  if ("rows" in s)
    return {
      key: s.key,
      label: s.label,
      value: s.value ?? String(s.rows.length),
      panel: (
        <List label={s.label}>
          {s.rows.map((e, i) => (
            <Box key={i} density="row" rail={false} entry={e} />
          ))}
        </List>
      ),
    };
  return {
    key: s.key,
    label: s.label,
    ...(s.value ? { value: s.value } : {}),
    panel: <Nutrients data={s.nutrients} />,
  };
}

/**
 * What links the misure to the voto (§200 (2)–(3)): the one picked, a criterion's misure lit and
 * widened, the part touched; the box keeps the state and draws the cells with it (PAT-108).
 */
type MisureLink = {
  picked: string | null;
  onPick: (key: string) => void;
  /** A criterion picked: the misure that feed it lit, its first two wide (his §191). */
  cells?: { lit: string[]; wide: string[] };
  /** The part touched or edited (an ingredient): its pieces lit in every bar (A4). */
  part: string | null;
};

/**
 * The two halves (§200 (6); his §169–§170): what it is made of — the misura picked in depth —
 * and its parts in place. A tap on a half shows it and opens its band; on the open one shuts it.
 */
export type PlanHalves = {
  /** The half of the misure in depth («Nutrienti») and of the parts («Ingredienti»). */
  made: string;
  parts: string;
  /** The misura «made» starts from when nothing is picked (the kcal, §178). */
  first: string;
  /** The band's content for the misura picked; null: the parts. */
  panel: (picked: string | null) => ReactNode;
};

export function PlanBox({
  entry,
  stati,
  slots = [],
  variants,
  picked,
  variantsLabel = "",
  onAddVariant,
  variantWords,
  actions = [],
  instruments = [],
  onOpened,
  bands = [],
  votoList = false,
  misure,
  sources,
  halves: boxHalves,
  facts: boxFacts,
  factsLabel = "",
  price,
  ...place
}: ThingBoxPlace & {
  /**
   * Its price, one € tile in every card (Q-237 (a), W-40): tapped, its parts fill by their share
   * of it and are named with their cost right under it (`costs`, in `shares`' order; Q-469 (S)),
   * or the marca and confezione that make it light.
   */
  price?: {
    v: string;
    w: string;
    shares?: number[];
    costs?: readonly { label: string; shown: string }[];
  };
  entry: BoxEntry;
  /** In the plan's order; a slot with no data is left out by the caller (PRD-22). */
  slots?: PlanSlot[];
  variants?: PlanVariant[];
  /** The variant on at first; the first when missing. */
  picked?: string;
  /** The variants' row's name, for a screen reader only. */
  variantsLabel?: string;
  /** «+» on the variants' row: makes one with that name; a refusal to show, or null (§197). */
  onAddVariant?: (name: string) => Promise<string | null>;
  /** The variants' «+» and its name field's words, from the caller (PAT-81). */
  variantWords?: { add: string; name: string; rename?: string };
  /** Open, first: what can be done to it here (PAT-101), from its rows in `orca/actions.md`. */
  actions?: PlanAction[];
  /** Open, in the bars' band, in order: the type's instruments, each its approved piece (PAT-108). */
  instruments?: PlanInstrument[];
  /** The box opened (true) or shut: what it reads on open, the caller reads then (W-10). */
  onOpened?: (open: boolean) => void;
  /** The type's misure, as data, linked to the voto (§200 (2), PAT-108): first in the band. */
  misure?: PlanMisure;
  /**
   * Each criterion's misure, the most important first, from the caller's model (PAT-81; his
   * §181, §189, §191): a misura picked lights the criteria it feeds and widens the two that weigh
   * most; a criterion picked widens its first two misure and lights the rest.
   */
  sources?: Record<string, string[]>;
  /** The last band, two halves of which one is on; none: no halves. */
  halves?: PlanHalves;
  /** Its other values as tiles, under its variants (his §218: shown, and edited in place). */
  facts?: Fact[];
  /** The facts' row's name, for a screen reader. */
  factsLabel?: string;
  /** Open, after its facts and above the actions, in order: a thing's own bands (PAT-108). */
  bands?: PlanBand[];
  /** Its voto as its list alone (VIS-115): a time chart in the box stands for fan and bars. */
  votoList?: boolean;
  /**
   * A cibo's stati, under its marche and confezioni as on a riga (W-71; Q-336 (a)): one lit at a
   * time, its factors in the box's micro columns (`lit`), a hold there types the cibo's own.
   */
  stati?: ComponentProps<typeof StatoTiles> & { lit: LitFactors | null };
}) {
  // One state for the misure, the voto and the halves (his §170, §172, §191): a misura picked
  // lights the criteria it feeds; a criterion picked lights its misure; the part touched lights
  // its pieces everywhere. A tap on the picked one puts it back.
  const [pickedM, setPickedM] = useState<string | null>(null);
  const [crit, setCrit] = useState<string | null>(null);
  const [part, setPart] = useState<string | null>(null);
  // the lit part's stati as factors, published by its stati row (Q-334 A)
  const [factors, setFactors] = useState<LitFactors | null>(null);
  const [open, setOpen] = useState(false);
  const priceOn = part === PRICE_LIT;
  const fed =
    pickedM && sources
      ? Object.keys(sources).filter((c) => sources[c]!.includes(pickedM))
      : [];
  const fedWide = (entry.score?.parts ?? [])
    .filter((q) => q.key && fed.includes(q.key))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 2)
    .map((q) => q.key!);
  const link: MisureLink = {
    picked: pickedM,
    onPick: (k) => {
      setCrit(null);
      setPickedM((p) => (p === k ? null : k));
    },
    part,
    ...(sources && crit
      ? { cells: { lit: sources[crit] ?? [], wide: (sources[crit] ?? []).slice(0, 2) } }
      : {}),
  };
  // Every voto's criterion can be picked, with or without misure to light (his §298).
  const votoFilter = {
    lit: sources && pickedM ? fed : null,
    wide: crit ? [crit] : sources ? fedWide : [],
    picked: crit,
    part,
    onPick: (k: string) => {
      setPickedM(null);
      setCrit((c) => (c === k ? null : k));
    },
  };
  const cells = (m: PlanMisure) =>
    "waiting" in m ? (
      <div className="k-skel card" aria-busy="true" />
    ) : "facts" in m ? (
      <FactRow facts={m.facts} label={m.label} />
    ) : (
      <Nutrients
        data={m.nutrients}
        part="main"
        chips={false}
        inline
        {...(m.byPart
          ? {
              // the halves pick the cut (his 1 Dec): «Nutrienti» on, every bar and the kcal by
              // kinds; «Ingredienti», by part
              by: half === "made" ? "kinds" : "foods",
              lit: part,
            }
          : {})}
        picked={link.picked}
        onPick={link.onPick}
        {...(link.cells ? { cells: link.cells } : {})}
        {...(m.save ? { edit: { save: m.save } } : {})}
      />
    );
  const half = pickedM ? "made" : "parts";
  const vs = variants ?? [];
  const [key, setKey] = useState(() => picked ?? vs[0]?.key);
  const [was, setWas] = useState(picked); // the caller's pick followed (a preview's, Q-464)
  if (picked !== was) {
    setWas(picked);
    setKey(picked ?? vs[0]?.key);
  }
  const v = vs.find((x) => x.key === key);
  const [child, setChild] = useState<string | undefined>(undefined);
  // «» = none picked: a tap on the picked confezione shows the marca's own (Q-194 (a))
  const pickedChild =
    child === ""
      ? undefined
      : (v?.children?.items.find((x) => x.key === child) ?? v?.children?.items[0]);
  const childOwn = pickedChild ? v?.children?.own?.[pickedChild.key] : undefined;
  // The choice is a row of tiles in the box (his §197), the chip «Quaker · 5,90 €/kg ▾» gone.
  const halves = v?.halves ?? boxHalves;
  const facts = v?.facts ?? boxFacts;
  const shown = v ? v.slots : slots;
  const doors = shown.flatMap((s) => {
    const d = slotDoor(s);
    return d ? [d] : [];
  });
  // No way to its page from the box: everything is in it (his §130, §178: «perché c'è ancora la
  // freccia?»); PAT-101's page icon is gone.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { href, hrefLabel, ...rest } = {
    ...entry,
    ...(v?.head ?? {}),
    ...(childOwn?.head ?? {}),
  };
  const headEntry = rest;
  const all: PlanAction[] = [
    ...actions,
    // «Come valutiamo» as «?» in the actions row (his §167), not a link under the voto
    ...(headEntry.score?.how
      ? [
          {
            key: "why",
            label: WORDS.scoreHow.replace(/\s*›$/, ""),
            href: headEntry.score.how,
            icon: "why" as const,
          },
        ]
      : []),
  ];
  const rows = shown.flatMap((s) => ("words" in s && s.words.length > 0 ? [s] : []));
  return (
    <PartLightContext.Provider
      value={{ lit: part, set: setPart, factors: stati?.lit ?? factors, setFactors }}
    >
      <ThingBox {...place} entry={headEntry} doors={doors} votoElsewhere bands>
        {onOpened && <Opened on={onOpened} />}
        {/* The zones in one column, one gap between any two (PAT-102; his §148: bars always had
          nothing between them and what came under). */}
        <div
          className="k-zones"
          // a criterion picked that reads the price (valore) lights the confezione and the
          // price line (Q-192 (a)): the rows outside the misure say it here
          {...((crit && sources?.[crit]?.includes("price")) || priceOn
            ? { "data-lit": "price" }
            : {})}
        >
          {/* its marche, then the picked one's confezioni, under the title: every value below hangs on
            them (W-40 zone 1, his 30 Nov «la marca sopra i macro sotto il titolo») */}
          {(vs.length > 0 || onAddVariant) && (
            <VariantRow
              items={vs.map(variantTile)}
              on={key}
              onPick={setKey}
              {...(onAddVariant ? { onAdd: onAddVariant } : {})}
              words={{
                row: variantsLabel,
                add: variantWords?.add ?? "+",
                name: variantWords?.name ?? "",
                ...(variantWords?.rename ? { rename: variantWords.rename } : {}),
              }}
            />
          )}
          {v?.children && (
            <VariantRow
              items={v.children.items}
              on={pickedChild?.key}
              onPick={(k) => setChild(k === pickedChild?.key ? "" : k)}
              {...(v.children.onAdd ? { onAdd: v.children.onAdd } : {})}
              words={v.children.words}
              kind="packs"
            />
          )}
          {stati && <StatoTiles {...stati} />}
          {/* zones 2 and 3 in one band: the type's bar and the voto in full (his §161, §172) */}
          <div className="k-stack g2 k-bars">
            {(childOwn?.misure ?? v?.misure ?? misure) &&
              cells((childOwn?.misure ?? v?.misure ?? misure)!)}
            {instruments.map((x) =>
              "cube" in x ? (
                <Cube
                  key={x.key}
                  d={x.cube}
                  {...(x.start ? { start: x.start } : {})}
                  {...(x.onPick ? { onPick: x.onPick } : {})}
                  {...(x.onSet ? { onSet: x.onSet } : {})}
                  {...(x.mark ? { mark: x.mark } : {})}
                  {...(x.live ? { live: x.live } : {})}
                />
              ) : "ground" in x ? (
                <div key={x.key} className="k-liveground">
                  {x.ground.chips && <LiveChips {...x.ground.chips} />}
                  <LiveCard {...x.ground.card} steps={x.ground.steps} />
                </div>
              ) : "trend" in x ? (
                <Trend key={x.key} d={x.trend} />
              ) : "pick" in x ? (
                <VariantRow
                  key={x.key}
                  items={x.pick.items}
                  on={x.pick.on}
                  onPick={x.pick.onPick}
                  words={{ row: x.pick.label, add: "", name: "" }}
                />
              ) : (
                // grown in its box: wide, the dose's grammar (§273)
                <Andamento key={x.key} d={x.andamento} wide className="k-dose" />
              ),
            )}
            {headEntry.score && headEntry.score.value !== null && (
              // the voto as tiles, the misure's grammar (his V-A, §189)
              <Voto
                data={headEntry.score}
                planned={!!headEntry.planned}
                filter={votoFilter}
                list={votoList}
              />
            )}
          </div>
          {(v?.price ?? price) && (
            <SmallFacts
              facts={[
                {
                  key: "price",
                  draw: { kind: "none" },
                  glyph: { fam: "money" },
                  v: (v?.price ?? price)!.v,
                  w: (v?.price ?? price)!.w,
                  ...(price?.shares ? { parts: price.shares } : {}),
                  // its costs under it, unless the half «Ingredienti» already shows them (Q-469 (S))
                  ...(price?.costs && !(open && half === "parts")
                    ? { own: price.costs }
                    : {}),
                  press: { on: priceOn, set: (on) => setPart(on ? PRICE_LIT : null) },
                },
              ]}
            />
          )}
          {facts && <FactRow facts={facts} label={factsLabel} />}
          {bands.map((b) =>
            "kin" in b ? (
              <KinRows key={b.key} {...b.kin} />
            ) : "barcode" in b ? (
              // the picked confezione's code in the field (FD-03, W-40 zone 7); a new pick, a new band
              <BarcodeBand
                key={b.key + ":" + (pickedChild?.code ?? "")}
                {...b.barcode}
                {...(pickedChild?.code ? { known: pickedChild.code } : {})}
              />
            ) : "steps" in b ? (
              <ActionRow key={b.key} actions={b.steps} />
            ) : (
              <InfoTile key={b.key} {...b.note} />
            ),
          )}
          <ActionRow actions={all} />
          {halves && (
            <div className="k-xor" role="group">
              {(["made", "parts"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  className={"k-xorhalf" + (k === half ? (open ? " on" : " now") : "")}
                  aria-pressed={open && k === half}
                  onClick={() => {
                    if (k === half) setOpen((o) => !o);
                    else {
                      setPickedM(k === "made" ? halves.first : null);
                      setOpen(true);
                    }
                  }}
                >
                  {halves[k]}
                </button>
              ))}
            </div>
          )}
          {halves && open && <div className="k-xorpanel">{halves.panel(pickedM)}</div>}
          {rows.map((s) => (
            <ChipRow
              key={s.key}
              label={s.label}
              items={s.words.map((w, i) => ({ key: i + ":" + w, label: w }))}
            />
          ))}
        </div>
      </ThingBox>
    </PartLightContext.Provider>
  );
}
