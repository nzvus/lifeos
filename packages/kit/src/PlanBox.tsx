"use client";
/**
 * The one builder of a thing's Box (Deliver ③, proposal §132; PAT-30, VIS-40, VIS-102): the caller
 * gives its slots already in its plan's order, each in the shape of its instrument, and this draws
 * every slot the same way for every type — never by type (PAT-81):
 * - `word: string` → a door that only says its value (a name, NOVA 1);
 * - `words: string[]` → a sideways `ChipRow` of names, open, before the doors (facts, members);
 * - `nutrients` → a door with its `Nutrients` behind it;
 * - `rows` → a door with the count, the members as their own Box rows behind it (a meal's foods).
 * `variants` are a thing's children he picks (a food's brands, §132 (b)): each has its own head
 * and slots; one is on at first (the caller's rule), a tap on another redraws the Box with it.
 */
import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { Progress, type ProgressData } from "./Progress";
import { Cube, type CubeData, type CubeHands } from "./Cube";
import type { LiveChips, LiveStep } from "./LiveRun";
import type { LiveCardData } from "./LiveCard";
import { GroundSlot } from "./GroundSlot";
import { ChipRow } from "./ChipRow";
import { StepTile, type StepAction } from "./Stepper";
export type { StepAction } from "./Stepper";
import { Trend, type TrendData } from "./Trend";
import { Score } from "./Score";
import { Nutrients } from "./Nutrients";
import type { NutrientsData } from "./nutrient-rows";
import { ThingBox, type ThingBoxPlace } from "./ThingBox";
import { Box, type BoxDoor, type BoxEntry } from "./Box";
import { List } from "./List";
import { Glyph } from "./Glyph";
import type { GlyphOf } from "./glyph";
import { PartLightContext, PRICE_LIT, type LitFactors } from "./part-light";
import { SmallFacts, type FactEdit } from "./SmallFact";
import {
  VariantRow,
  variantTile,
  type VariantFace,
  type VariantTile,
} from "./VariantRow";
import { FactRow, type Fact } from "./FactRow";
import { BarcodeBand } from "./BarcodeBand";
import { InfoTile, type InfoTileData } from "./InfoTile";
import { PrepTiles, PrepTilesWaiting } from "./PrepTiles";
import { WORDS } from "./words";
import { useFieldSave } from "./field-save";
import { useToast } from "./Toast";

type Base = { key: string; label: string };
export type PlanSlot =
  | (Base & { word: string })
  | (Base & { words: string[] })
  | (Base & { nutrients: NutrientsData; value?: string })
  | (Base & { rows: BoxEntry[]; value?: string });

/**
 * A slot that is its instrument's approved piece, as data (PAT-108): the box draws the piece,
 * unchanged, in the bars' band — a stock, a trend, the days' cells, a night (the `Progress`
 * panels), an activity's parts (its `Cube`), or a row of the thing's own he picks one of (an
 * exercise's sessions: `VariantRow`, the caller keeps the pick). No caller places one by hand.
 */
export type PlanInstrument = { key: string } & (
  | { andamento: ProgressData }
  // a reach over time: the line and its goal's band (VIS-115's chart, Q-183 (a))
  | { trend: TrendData }
  // the `Cube`'s own props: a live activity follows the pick, takes a tap on a set, rings one
  | ({ cube: CubeData } & CubeHands)
  // a finished activity drawn as the live one (W-129 (23)): its chips, its card, a lit set's tiles
  // null: still read, its place waits (`GroundSlot`); `kind`: whose last height it waits at
  | { ground: LiveGround | null; kind?: string }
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
  /** None for a ground of one part (an exercise's own box, W-129 (24)). */
  chips?: Pick<ComponentProps<typeof LiveChips>, "label" | "chips" | "lit" | "pick">;
  card: LiveCardData;
  steps?: { label: string; hue?: string | undefined; steps: readonly LiveStep[] };
};

/**
 * A thing's own band above the actions, as data (PAT-108): each is one kit piece's own props,
 * drawn unchanged — a barcode asked (`BarcodeBand`, his §226),
 * values he steps one by one (an `ActionRow` of steppers: the water's drinks, his §272), a note
 * (`InfoTile`: what does not sit together, FD-08). The state behind one (a camera, a timer, a
 * server call) is the caller's; no caller places a drawing in the box.
 */
export type PlanBand = { key: string } & (
  | { barcode: ComponentProps<typeof BarcodeBand> }
  | { steps: PlanAction[] }
  | { note: InfoTileData }
  // a part put in one that has none yet: the dashed «+» of every head, what it opens under it
  | {
      add: {
        label: string;
        glyph: GlyphOf;
        open: boolean;
        onToggle: () => void;
        node?: ReactNode;
      };
    }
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
 * A thing's measures as data (PAT-108): the box draws them as the approved cells (`Nutrients`
 * inline: icon · number · unit · chevrons over its bar), linked to its score (§200 (2)–(3)).
 * `byPart`: it has parts (a meal's ingredients) — a macro picked cuts its bar by kinds, the
 * part touched is lit in every bar (§174, A4). `save`: the picked cell's number edited in
 * place (his §197, PAT-13). `waiting`: read on open, a shimmer of what comes (PAT-71); `partial`:
 * the numbers the page already holds, its micros still read — their tile waits at its own height.
 * `facts`: measures that are words today (an exercise's progress and records): `FactRow` tiles.
 */
export type PlanMeasures =
  | { waiting: true }
  | { facts: Fact[]; label: string }
  | {
      nutrients: NutrientsData;
      byPart?: boolean;
      partial?: boolean;
      /** Its kcal and macros not known are asked for: dashed, empty, typed there. */
      asks?: boolean;
      save?: (key: string, value: number) => Promise<string | null>;
    };

/**
 * One of the box's actions (PAT-101): a verb (a button or a link), a value he steps (porzioni),
 * or a danger verb, drawn as an icon at the row's end («Elimina» = the trash; `label` its aria).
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
       * «done» the tick that marks it done, on when `pressed` (an intake's, §273).
       */
      // «log» the meal saved's «Registra» (PAT-60); «refresh» an archived «Ripristina» (Q-465)
      // «library» the day's «Nell'Elenco», the bar's own icon of that place (W-207)
      // «close» leaves what is drawn and not done yet (2026-12-24-recipe-rough, R1)
      icon?: "merge" | "done" | "log" | "refresh" | "library" | "close";
      /** What it opens in place, under the row, while on (PAT-100, rule 05: no pop-up; Q-381 (a)). */
      opened?: ReactNode;
      /** It acts on the step open in the row above (a drink's 🗑, Q-511 (a)): a tap keeps it open. */
      keepsStep?: boolean;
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
 * His own words on the thing (an entry's note; PAT-13 R9, Q-392 (a); his W-134: «una piccola tile
 * con icona vicino punto interrogativo e cestino… se la tocchi si estende in una tile in cui
 * scrivi in place»): a key beside «?» and the bin, faint while empty, showing its words once
 * written (cut by its width); tapped, the actions row itself is the field, the row's own height
 * — nothing moves, no word appears (R1, R2). `label` its name for a screen reader.
 */
export type NoteAction = {
  note: { text: string; save: (text: string) => Promise<string | null> };
};

/** The actions row (PAT-101): sideways, never wrapping; the danger verbs last, as icons. */
export function ActionRow({ actions }: { actions: PlanAction[] }) {
  if (actions.length === 0) return null;
  const danger = (a: PlanAction) => "danger" in a && !!a.danger;
  const icon = (a: PlanAction) => "icon" in a && !!a.icon;
  const page = (a: PlanAction) => "icon" in a && a.icon === "link";
  const noted = (a: PlanAction) => "note" in a;
  // the words first; then the icons — «registra», «?», the note, the trash — and the page last (§167)
  const ordered = [
    ...actions.filter((a) => !danger(a) && !icon(a) && !noted(a)),
    ...actions.filter((a) => icon(a) && !page(a)),
    ...actions.filter(noted),
    ...actions.filter(danger),
    ...actions.filter(page),
  ];
  const opened = actions.find((a) => "opened" in a && a.opened);
  const stepOpened = "step" in (opened ?? {});
  const [noting, setNoting] = useState(false);
  const note = actions.find((a) => "note" in a);
  // the note just written shows at once, until the caller's comes; refused, the old one is back
  const { say, toast } = useToast();
  const [wrote, setWrote] = useState<{ text: string; from: string } | null>(null);
  const there = note && "note" in note ? note.note.text : "";
  if (wrote && there !== wrote.from) setWrote(null);
  const words = wrote?.text ?? there;
  // the same row, so nothing above or below it is drawn anew (R1)
  const typing = noting && note && "note" in note ? note : null;
  return (
    <>
      <div
        className={"k-hrow k-actrow" + (typing ? " noting" : "")}
        role="group"
        aria-label={WORDS.actions}
      >
        {typing && (
          <NoteField
            label={typing.label}
            text={words}
            close={() => setNoting(false)}
            save={(text) => {
              setNoting(false);
              setWrote({ text, from: there });
              void typing.note.save(text).then((refused) => {
                if (!refused) return;
                setWrote(null);
                say(refused);
              });
            }}
          />
        )}
        {(typing ? [] : ordered).map((a) =>
          "step" in a ? (
            <StepTile key={a.key} a={a} />
          ) : "note" in a ? (
            <button
              key={a.key}
              type="button"
              className={"k-btn act icon note" + (words ? " written" : "")}
              aria-label={a.label + (words ? ": " + words : "")}
              onClick={() => setNoting(true)}
            >
              <Glyph of={{ ui: "note" }} decorative />
              {words && <span className="k-notewords">{words}</span>}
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
              <Glyph
                of={a.icon === "library" ? { place: "libreria" } : { ui: a.icon }}
                decorative
              />
            </button>
          ) : a.danger ? (
            <button
              key={a.key}
              type="button"
              className="k-btn act icon danger"
              {...(a.keepsStep ? { "data-keeps-step": "" } : {})}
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
      {!typing &&
        opened &&
        "opened" in opened &&
        (stepOpened ? <div data-keeps-step>{opened.opened}</div> : opened.opened)}
      {toast}
    </>
  );
}

/** The actions row as the note's field (R9): its icon, the words typed; leaving or Enter saves. */
function NoteField({
  label,
  text,
  save,
  close,
}: {
  label: string;
  text: string;
  save: (text: string) => void;
  close: () => void;
}) {
  const field = useFieldSave({
    value: text,
    parse: (raw) => ({ ok: raw.trim() }),
    save,
    refuse: close,
    close,
  });
  return (
    <label className="k-notefield">
      <Glyph of={{ ui: "note" }} decorative />
      <input
        className="k-noteinput"
        type="text"
        defaultValue={text}
        aria-label={label}
        enterKeyHint="done"
        autoFocus
        {...field}
      />
    </label>
  );
}

export type PlanVariant = VariantFace & {
  key: string;
  /** Its chip: its name, and a short value beside it (a price). */
  label: string;
  meta?: string;
  /** A long press on its chip renames it (his §311, PAT-13): a refusal, or null. */
  onRename?: (name: string) => Promise<string | null>;
  /** Held, its bin beside its name's field (Q-463 (M1)): the caller deletes or archives it. */
  onRemove?: () => void;
  /** Its colour (a brand's, W-40): its chip's stripe and fill. */
  tint?: string;
  planned?: true; // not written yet: a barcode's preview (Q-464 (P1))
  /** What it changes in the head (its number, its score). */
  head?: Partial<Pick<BoxEntry, "value" | "score" | "meta" | "strip">>;
  /** Its own € tile (a brand's price for his usual amount, Q-237 (a)); wins over the box's. */
  price?: { v: string; w: string };
  slots: PlanSlot[];
  /** Its own measures, linked like the box's (§197: a brand's, edited in place); wins over both. */
  misure?: PlanMeasures;
  /** Its own facts and halves, in place of the box's when it is the one on (his §218). */
  facts?: Fact[];
  halves?: PlanHalves;
  /**
   * Its own children he picks, one level down (a brand's packs, W-40 zone 1, Q-153 (a)):
   * the same row under it, «+» first.
   */
  children?: {
    items: VariantTile[];
    onAdd?: (name: string) => Promise<string | null>;
    words: { row: string; add: string; name: string; rename?: string };
    /**
     * A child's own box by its key, when it has one (a confezione whose label differs, FD-01,
     * Q-153 (a)): picked, its measures and its score take the brand's place.
     */
    own?: Record<string, { misure?: PlanMeasures; head?: PlanVariant["head"] }>;
  };
};

/** A slot drawn as a door, or null when it is a row of names (drawn above the doors). */
export function slotDoor(s: PlanSlot): BoxDoor | null {
  if ("words" in s) return null;
  if ("word" in s) return { key: s.key, label: s.label, value: s.word };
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
 * What links the measures to the score (§200 (2)–(3)): the one picked, a criterion's measures lit and
 * widened, the part touched; the box keeps the state and draws the cells with it (PAT-108).
 */
type MeasuresLink = {
  picked: string | null;
  onPick: (key: string) => void;
  /** A criterion picked: the measures that feed it lit, its first two wide (his §191). */
  cells?: { lit: string[]; wide: string[] };
  /** The part touched or edited (an ingredient): its pieces lit in every bar (A4). */
  part: string | null;
};

/**
 * The two halves (§200 (6); his §169–§170): what it is made of — the measure picked in depth —
 * and its parts in place. A tap on a half shows it and opens its band; on the open one shuts it.
 */
export type PlanHalves = {
  /** The half of the measures in depth («Nutrienti») and of the parts («Ingredienti»). */
  made: string;
  parts: string;
  /** The measure «made» starts from when nothing is picked (the kcal, §178). */
  first: string;
  /** The band's content for the measure picked; null: the parts. */
  panel: (picked: string | null) => ReactNode;
};

/** A row of tiles picked: the tile tapped, or none when it was the lit one (Q-194 (a), ADR-0068). */
export const nextPick = (lit: string | undefined, tapped: string): string | undefined =>
  tapped === lit ? undefined : tapped;

export function PlanBox({
  entry,
  stati: preps,
  prepsWaiting,
  slots = [],
  variants,
  picked,
  onPicked,
  variantsLabel = "",
  onAddVariant,
  variantWords,
  variantKind = "brands",
  variantFind,
  wordless,
  openParts,
  actions = [],
  instruments = [],
  onOpened,
  bands = [],
  scoreList: scoreList = false,
  misure: measures,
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
   * or the brand and confezione that make it light.
   */
  price?: {
    v: string;
    w: string;
    shares?: number[];
    costs?: readonly { label: string; shown: string }[];
    /** Typed in place (a stima's: it has no parts to light). */
    edit?: FactEdit;
  };
  entry: BoxEntry;
  /** In the plan's order; a slot with no data is left out by the caller (PRD-22). */
  slots?: PlanSlot[];
  variants?: PlanVariant[];
  /** The variant on at first; the first when missing. */
  picked?: string;
  /** Told the variant on, none when the lit one is tapped: a caller whose whole box follows it. */
  onPicked?: (key: string | undefined) => void;
  /** The variants' row's name, for a screen reader only. */
  variantsLabel?: string;
  /** «+» on the variants' row: makes one with that name; a refusal to show, or null (§197). */
  onAddVariant?: (name: string) => Promise<string | null>;
  /** The variants' «+» and its name field's words, from the caller (PAT-81). */
  variantWords?: { add: string; name: string; rename?: string };
  /** Its «+» looks among things already there first (`VariantRow` `find`). */
  variantFind?: ComponentProps<typeof VariantRow>["find"];
  wordless?: boolean;
  /** The half of its parts opens by itself when this comes on (a change drawn before it is done). */
  openParts?: boolean;
  /** What they are: a food's brands under its title, a meal's ways under its price (Q-646 (a)). */
  variantKind?: "brands" | "meals";
  /** Open, first: what can be done to it here (PAT-101), from its rows in `orca/actions.md`. */
  actions?: PlanAction[];
  /** Open, in the bars' band, in order: the type's instruments, each its approved piece (PAT-108). */
  instruments?: PlanInstrument[];
  /** The box opened (true) or shut: what it reads on open, the caller reads then (W-10). */
  onOpened?: (open: boolean) => void;
  /** The type's measures, as data, linked to the score (§200 (2), PAT-108): first in the band. */
  misure?: PlanMeasures;
  /**
   * Each criterion's measures, the most important first, from the caller's model (PAT-81; his
   * §181, §189, §191): a measure picked lights the criteria it feeds and widens the two that weigh
   * most; a criterion picked widens its first two measures and lights the rest.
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
  /** Its score as its list alone (VIS-115): a time chart in the box stands for fan and bars. */
  scoreList?: boolean;
  /**
   * A food's preps, under its brands and packs as on a line (W-71; Q-336 (a)): one lit at a
   * time, its factors in the box's micro columns (`lit`), a hold there types the food's own.
   */
  stati?: ComponentProps<typeof PrepTiles> & { lit: LitFactors | null };
  /** Its preps are still read: their row waits at its own height (W-251). */
  prepsWaiting?: boolean;
}) {
  // One state for the measures, the score and the halves (his §170, §172, §191): a measure picked
  // lights the criteria it feeds; a criterion picked lights its measures; the part touched lights
  // its pieces everywhere. A tap on the picked one puts it back.
  const [pickedM, setPickedM] = useState<string | null>(null);
  const [crit, setCrit] = useState<string | null>(null);
  const [part, setPart] = useState<string | null>(null);
  // the lit part's preps as factors, published by its preps row (Q-334 A)
  const [factors, setFactors] = useState<LitFactors | null>(null);
  const [open, setOpen] = useState(false);
  const [wasParts, setWasParts] = useState(openParts);
  if (openParts !== wasParts) {
    setWasParts(openParts);
    if (openParts) {
      setOpen(true);
      setPickedM(null);
    }
  }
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
  const link: MeasuresLink = {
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
  // Every score's criterion can be picked, with or without measures to light (his §298).
  const scoreFilter = {
    lit: sources && pickedM ? fed : null,
    wide: crit ? [crit] : sources ? fedWide : [],
    picked: crit,
    part,
    onPick: (k: string) => {
      setPickedM(null);
      setCrit((c) => (c === k ? null : k));
    },
  };
  const cells = (m: PlanMeasures) =>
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
        {...(m.partial ? { partial: true } : {})}
        {...(m.asks ? { asks: true } : {})}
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
  // «» = none picked: a tap on the picked confezione shows the brand's own (Q-194 (a))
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
    // «Come valutiamo» as «?» in the actions row (his §167), not a link under the score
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
  const variantRow = (vs.length > 0 || onAddVariant || variantFind) && (
    <VariantRow
      items={vs.map(variantTile)}
      on={key}
      // a tap on the lit brand shows the food's own, its brands's mean (ADR-0068, W-188),
      // as a tap on the lit confezione shows its brand's (Q-194 (a))
      onPick={(k) => {
        const on = nextPick(key, k);
        setKey(on);
        onPicked?.(on);
      }}
      {...(onAddVariant ? { onAdd: onAddVariant } : {})}
      words={{
        row: variantsLabel,
        add: variantWords?.add ?? "+",
        name: variantWords?.name ?? "",
        ...(variantWords?.rename ? { rename: variantWords.rename } : {}),
      }}
      kind={variantKind}
      {...(variantFind ? { find: variantFind } : {})}
      {...(wordless ? { wordless } : {})}
    />
  );
  return (
    <PartLightContext.Provider
      value={{ lit: part, set: setPart, factors: preps?.lit ?? factors, setFactors }}
    >
      <ThingBox drawing {...place} entry={headEntry} doors={doors} scoreElsewhere>
        {onOpened && <Opened on={onOpened} />}
        {/* The zones in one column, one gap between any two (PAT-102; his §148: bars always had
          nothing between them and what came under). */}
        <div
          className="k-zones"
          // a criterion picked that reads the price (value) lights the confezione and the
          // price line (Q-192 (a)): the rows outside the measures say it here
          {...((crit && sources?.[crit]?.includes("price")) || priceOn
            ? { "data-lit": "price" }
            : {})}
        >
          {/* its brands, then the picked one's packs, under the title: every value below hangs on
            them (W-40 zone 1, his 30 Nov «la marca sopra i macro sotto il titolo») */}
          {variantKind === "brands" && variantRow}
          {v?.children && (
            <VariantRow
              items={v.children.items}
              on={pickedChild?.key}
              onPick={(k) => setChild(nextPick(pickedChild?.key, k) ?? "")}
              {...(v.children.onAdd ? { onAdd: v.children.onAdd } : {})}
              words={v.children.words}
              kind="packs"
            />
          )}
          {preps ? <PrepTiles {...preps} /> : prepsWaiting && <PrepTilesWaiting />}
          {/* zones 2 and 3 in one band: the type's bar and the score in full (his §161, §172) */}
          <div className="k-stack g2 k-bars">
            {(childOwn?.misure ?? v?.misure ?? measures) &&
              cells((childOwn?.misure ?? v?.misure ?? measures)!)}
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
                <GroundSlot key={x.key} kind={x.kind ?? x.key} ground={x.ground} />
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
                <Progress key={x.key} d={x.andamento} wide className="k-dose" />
              ),
            )}
            {headEntry.score && headEntry.score.value !== null && (
              // the score as tiles, the measures's grammar (his V-A, §189)
              <Score
                data={headEntry.score}
                planned={!!headEntry.planned}
                filter={scoreFilter}
                list={scoreList}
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
                  ...(!v?.price && price?.edit ? { edit: price.edit } : {}),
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
          {variantKind === "meals" && variantRow}
          {facts && <FactRow facts={facts} label={factsLabel} />}
          {bands.map((b) =>
            "barcode" in b ? (
              // the picked confezione's code in the field (FD-03, W-40 zone 7); a new pick, a new band
              <BarcodeBand
                key={b.key + ":" + (pickedChild?.code ?? "")}
                {...b.barcode}
                {...(pickedChild?.code ? { known: pickedChild.code } : {})}
              />
            ) : "add" in b ? (
              <div key={b.key} className="k-stack g1 k-asks">
                <button
                  type="button"
                  className="k-missing k-askpart"
                  aria-label={b.add.label}
                  aria-expanded={b.add.open}
                  onClick={b.add.onToggle}
                >
                  <Glyph of={{ ui: "add" }} decorative />
                  <Glyph of={b.add.glyph} decorative />
                </button>
                {b.add.open && b.add.node}
              </div>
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
