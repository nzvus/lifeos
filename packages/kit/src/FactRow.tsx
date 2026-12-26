"use client";
/**
 * FactRow (PAT-30, PAT-13; his §217–§218: «quando selezioni una nuova marca, poi devi poter
 * modificare i suoi dati, e per farlo devi mostrarli»): a thing's other values as one sideways row
 * of tiles in its box — its name small above, its value — each one he can change edited where it
 * is (`MeasureNumber`). The kit knows no type (PAT-81): labels, values and saves from the caller.
 *
 * One way to change a value (PAT-13 R3, R4, R6; Q-391 (B) «La cella», his «yc» 5 Dec): a tile he
 * can change is `.k-editable` — a small corner in its own colour, nothing else; a tap on it
 * changes it; while it is changed the tile's own edge is drawn 2 px inside (kit.css). A hold
 * edits too (W-251): a number is typed, a choice shows its row, however few they are. What he
 * picks shows at once (`useChosen`).
 *
 * A choice of more than four (PAT-13 R5; Q-393 (a), his «yc» 5 Dec; his W-128: «le tendine…
 * rompono molto vari design»): tapped, the row itself becomes the choices as tiles — its own tile
 * pinned at the row's left, the one on with the changing edge; a tap picks and the row comes
 * back, where it was. No drop-down, nothing above or below moves (R1).
 */
import { useAway } from "./away";
import { useChosen } from "./chosen";
import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { FieldOption } from "./Field";
import { useHold } from "./hold";
import { MeasureNumber } from "./MeasureNumber";
import { AboutTile, useAboutFamily } from "./About";
import { rowBefore } from "./shut-outside";
import { nameEditor, useValueEdit } from "./value-edit";
import { WORDS } from "./words";
import { Glyph } from "./Glyph";
import type { GlyphOf } from "./glyph";

export type Fact = {
  key: string;
  label: string;
  /** As shown («6,8 g», «2,90 €/kg», «—» when unknown). */
  shown: string;
  /** The tile is a door: a fact shown only (`edit` and `choose` are not read). */
  href?: string;
  /** Changed in place: its number and its save (a refusal, or null). */
  edit?: {
    /** NaN: not known yet, the field starts empty. */
    value: number;
    save: (value: number) => Promise<string | null>;
    /** Decimals the field starts with (default 1; a factor: 2). */
    digits?: number;
    /** «1.000» is a thousand (`typedNumber`): grams, minutes, metres. */
    grouped?: boolean;
    /** Already a field: the number to type first (an estimate just made, Q-277 (a)). */
    open?: boolean;
  };
  /** Words typed in place (a dose's name, a map's link), as a name is: its field and its save. */
  text?: { value: string; save: (value: string) => Promise<string | null> };
  /**
   * A choice changed in place (his Q-51 (a), §311): up to four states a tap goes to the next
   * (W-124); more, a tap turns the row into its choices (R5); a pick saves.
   */
  choose?: {
    value: string;
    options: readonly FieldOption[];
    save: (value: string) => Promise<string | null>;
    /** Already the row of choices (the gallery's open state; more than four only). */
    open?: boolean;
    /**
     * A choice that may be not set (his §315): its word, the list's first choice; a pick saves
     * "" (the caller clears it). None: every pick is a value.
     */
    none?: string;
    /**
     * Its choices' words, `AboutWords`' family («pattern», «group»; Q-506 (a), Q-507 (C)): the row
     * of choices then carries each one's «cos'è» in two lines, and it opens whatever its count —
     * a hold never explains (R6).
     */
    of?: string;
  };
  /** Under the value, quieter: where it comes from («0,25–0,75 · 7 cibi», «tuo · fonte ×0,75»; Q-330 (a)). */
  note?: string;
  /** It does not sit with the others: outlined «da controllare» (FD-08); the reason is the caller's tile. */
  doubt?: boolean;
  /**
   * Its value's «cos'è» (`AboutWords`' key, «group:meat»; Q-304 (a)): on a tile shown only, a tap
   * shows it under the row, a tap again folds it; on a tile he changes, its row of choices says it
   * (`choose.of`, Q-507 (C)).
   */
  about?: { of: string; title: string };
  /**
   * Its drawing behind, faint, and its ground washed in its family's colour (his W-125 A, W-127:
   * «i disegni in trasparenza e colorare tutta la tile»); `fam` a family class (`fam-food`).
   */
  drawn?: { glyph: GlyphOf; fam: string; quiet?: boolean };
};

/** A fact with its choice as picked, its save the pick's. */
function chosenFact(f: Fact, chosen: ReturnType<typeof useChosen>): Fact {
  const c = f.choose;
  if (!c) return f;
  const value = chosen.now(f.key, c.value);
  const word = c.options.find((o) => o.value === value)?.label ?? c.none;
  return {
    ...f,
    shown: value === c.value ? f.shown : (word ?? f.shown),
    choose: {
      ...c,
      value,
      save: (to) => {
        chosen.pick(f.key, c.value, to, c.save);
        return Promise.resolve(null);
      },
    },
  };
}

export function FactRow({
  facts: given,
  label,
}: {
  facts: readonly Fact[];
  label: string;
}) {
  const chosen = useChosen();
  const facts = given.map((f) => chosenFact(f, chosen));
  const [about, setAbout] = useState<string | null>(null);
  // the long choice whose row of choices is shown (R5)
  const [choosing, setChoosing] = useState<string | null>(
    () =>
      facts.find((f) => f.choose?.open && (!cycles(f.choose) || f.choose.of))?.key ??
      null,
  );
  const box = useRef<HTMLDivElement>(null);
  // where the row was, and how high, before it became the choices: it comes back there (R1)
  const was = useRef<{ left: number; high: number } | null>(null);
  const [high, setHigh] = useState<number | null>(null);
  const picking = facts.find((f) => f.key === choosing && f.choose);
  const on = !!picking;
  const shut = () => setChoosing(null);
  useLayoutEffect(() => {
    const r = box.current;
    if (!r) return;
    if (!on) {
      if (was.current) r.scrollLeft = was.current.left;
      was.current = null;
      return;
    }
    // the one on in view: the choice before it whole beside the pinned tile (there are more)
    // when both fit, else the one on beside it
    const pin = r.querySelector<HTMLElement>(".k-factopen");
    const cur = r.querySelector<HTMLElement>(".k-choice.on");
    const prev = cur?.previousElementSibling;
    if (pin && cur) {
      const gap = parseFloat(getComputedStyle(r).columnGap) || 0;
      const from = pin.getBoundingClientRect().right + gap;
      const c = cur.getBoundingClientRect();
      const lead =
        prev instanceof HTMLElement && prev !== pin
          ? c.left - prev.getBoundingClientRect().left
          : 0;
      const fits = from + lead + c.width <= r.getBoundingClientRect().right;
      r.scrollLeft = Math.max(0, r.scrollLeft + c.left - from - (fits ? lead : 0));
    }
    // opened by his hand (not drawn open, the gallery's): the keyboard goes on from the one on
    if (was.current) (cur ?? pin)?.focus({ preventScroll: true });
  }, [on]);
  // a tap outside the row shuts it unchanged
  useAway(box, on ? () => setChoosing(null) : undefined);
  if (facts.length === 0) return null;
  const open = facts.find((f) => f.key === about)?.about;
  const openChoices = (key: string) => {
    const r = box.current;
    if (r) {
      was.current = { left: r.scrollLeft, high: r.getBoundingClientRect().height };
      setHigh(was.current.high);
    }
    setChoosing(key);
  };
  const row = picking ? (
    <div
      ref={box}
      className={
        "k-hrow k-kinrow k-facts choosing" + (picking.choose!.of ? " worded" : "")
      }
      role="group"
      aria-label={label}
      {...(high ? { style: { "--rh": high + "px" } as CSSProperties } : {})}
      onKeyDown={(e) => e.key === "Escape" && shut()}
    >
      <Choices fact={picking} onShut={shut} />
    </div>
  ) : (
    <div ref={box} className="k-hrow k-kinrow k-facts" role="group" aria-label={label}>
      {facts.map((f) =>
        f.href ? (
          <a key={f.key} data-f={f.key} className="k-fact k-plain" href={f.href}>
            <span className="k-factlabel">{f.label}</span>
            <span className="k-factv">{f.shown}</span>
          </a>
        ) : (
          <span
            key={f.key}
            data-f={f.key}
            className={
              "k-fact" +
              (f.edit || f.text || f.choose ? " k-editable" : "") +
              (f.doubt ? " doubt" : "") +
              drawnClass(f) +
              (f.about && about === f.key ? " on" : "")
            }
            // a tap on a tile with a «cos'è»; a tile whose tap changes it says it in its row of
            // choices (Q-506 (a), Q-507 (C)): no hold explains (R6)
            {...(f.about && !f.choose && !f.edit && !f.text
              ? { onClick: () => setAbout((k) => (k === f.key ? null : f.key)) }
              : {})}
          >
            {f.drawn && (
              <span className="k-factart" aria-hidden>
                <Glyph of={f.drawn.glyph} size="l" />
              </span>
            )}
            <span className="k-factlabel">{f.label}</span>
            {f.choose ? (
              <ChoiceHold
                label={f.label}
                shown={f.shown}
                choose={f.choose}
                tap
                onHold={() => openChoices(f.key)}
                {...(cycles(f.choose) && !f.choose.of
                  ? {}
                  : { onOpen: () => openChoices(f.key) })}
              />
            ) : f.edit ? (
              <MeasureNumber
                value={f.edit.value}
                shown={<span className="k-factv">{f.shown}</span>}
                label={f.label}
                save={f.edit.save}
                grouped={f.edit.grouped}
                tap
                {...(f.edit.open ? { open: true } : {})}
                {...(f.edit.digits !== undefined ? { digits: f.edit.digits } : {})}
              />
            ) : f.text ? (
              <TypedText label={f.label} shown={f.shown} text={f.text} />
            ) : (
              <span className="k-factv">{f.shown}</span>
            )}
            {f.note && <span className="k-factnote">{f.note}</span>}
          </span>
        ),
      )}
    </div>
  );
  return (
    <>
      {row}
      {open && (
        <AboutTile
          of={open.of}
          title={open.title}
          shut={{ run: () => setAbout(null), keep: rowBefore() }}
        />
      )}
      {chosen.toast}
    </>
  );
}

/** A tile's words typed where they are, on the engine and the look of its number (PAT-13). */
function TypedText({
  label,
  shown,
  text,
}: {
  label: string;
  shown: string;
  text: NonNullable<Fact["text"]>;
}) {
  const aria = label + ": " + WORDS.verbs.edit;
  const edit = useValueEdit(nameEditor({ ...text, aria }), {
    tap: true,
    of: ":scope > *",
  });
  return (
    <>
      <button
        ref={edit.host}
        type="button"
        className={"k-misnum k-tap" + (edit.holding ? " holding" : "")}
        aria-label={aria}
        {...edit.press()}
      >
        <span className="k-factv">{shown}</span>
      </button>
      {edit.field}
    </>
  );
}

/** Its states in order, «—» first when it can be unset. */
function statesOf(choose: NonNullable<Fact["choose"]>): string[] {
  return [
    ...(choose.none !== undefined ? [""] : []),
    ...choose.options.map((o) => o.value),
  ];
}

/**
 * Up to four states (a yes/no, «Insieme · Un lato · Per lato · —»): a tap goes to the next, no
 * drop-down (his W-124, «se ce ne sono più di quattro, fai una tendina»).
 */
export function cycles(choose: NonNullable<Fact["choose"]>): boolean {
  return statesOf(choose).length <= 4;
}

/** The classes of a tile's drawing behind (W-125 A). */
function drawnClass(f: Fact): string {
  return f.drawn ? " drawn fam-" + f.drawn.fam + (f.drawn.quiet ? " quiet" : "") : "";
}

/**
 * A long choice's row of choices (R5): its own tile first, pinned, a tap on it shuts the row
 * unchanged; then every choice a tile, the one on marked; a tap saves and shuts, a refusal
 * stays on the pinned tile (its edge tomato, its words the title).
 */
function Choices({ fact: f, onShut }: { fact: Fact; onShut: () => void }) {
  const choose = f.choose!;
  // each choice's «cos'è», read before it is picked (Q-507 (C))
  const what = useAboutFamily(choose.of);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pick = async (v: string) => {
    if (busy) return;
    if (v === choose.value) return onShut();
    setBusy(true);
    const refused = await choose.save(v);
    setBusy(false);
    setError(refused);
    if (!refused) onShut();
  };
  return (
    <>
      <button
        type="button"
        className={"k-fact k-factopen" + drawnClass(f)}
        aria-expanded
        aria-label={f.label + ": " + f.shown}
        aria-invalid={!!error}
        {...(error ? { title: error } : {})}
        onClick={onShut}
      >
        {f.drawn && (
          <span className="k-factart" aria-hidden>
            <Glyph of={f.drawn.glyph} size="l" />
          </span>
        )}
        <span className="k-factlabel">{f.label}</span>
        <span className="k-factv">{f.shown}</span>
      </button>
      {[
        ...(choose.none !== undefined ? [{ value: "", label: choose.none }] : []),
        ...choose.options,
      ].map((o) => (
        <button
          key={o.value}
          type="button"
          className={"k-fact k-choice" + (o.value === choose.value ? " on" : "")}
          aria-pressed={o.value === choose.value}
          disabled={busy}
          onClick={() => void pick(o.value)}
        >
          <span className="k-factv">{o.label}</span>
          {what(o.value) && <span className="k-choicewhat">{what(o.value)!.what}</span>}
        </button>
      ))}
    </>
  );
}

/**
 * A choice shown as words (Q-51 (a)). Up to four states (`cycles`, W-124): a tap saves the next
 * one, the hold is `onHold`'s. More: `onOpen` shows its choices where the caller puts them — a
 * fact's tile on its tap (`tap`, R6: its row of choices, R5), an ingredient's brand on its hold
 * (`face` its words' class; the list under its line, PAT-111).
 */
function ChoiceHold({
  label,
  shown,
  choose,
  face = "k-factv",
  tap: byTap = false,
  onOpen,
  onHold,
}: {
  label: string;
  shown: string;
  choose: NonNullable<Fact["choose"]>;
  face?: string;
  /** More than four states: the caller shows the choices (a row of tiles, the kit's list). */
  onOpen?: () => void;
  /** A tile that changes on its tap: what its hold does (its row of choices, W-251). */
  onHold?: () => void;
  /** A long choice opens on a tap, not a hold (a fact's tile, R6). */
  tap?: boolean;
}) {
  const tap = !onOpen && cycles(choose);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const flip = useHold(tap || byTap ? onHold : undefined);
  const { holding, handlers } = useHold(byTap ? undefined : onOpen);
  if (tap) {
    const states = statesOf(choose);
    const next = states[(states.indexOf(choose.value) + 1) % states.length]!;
    return (
      <button
        type="button"
        className={"k-misnum k-hold" + (flip.holding ? " holding" : "")}
        aria-label={label + ": " + shown}
        aria-busy={busy}
        aria-invalid={!!error}
        {...(error ? { title: error } : {})}
        disabled={busy}
        {...flip.handlers}
        onClick={async () => {
          setBusy(true);
          setError(await choose.save(next));
          setBusy(false);
        }}
      >
        <span className={face}>{shown}</span>
      </button>
    );
  }
  return (
    <button
      type="button"
      className={
        byTap
          ? "k-misnum k-tap" + (flip.holding ? " holding" : "")
          : "k-misnum k-hold" + (holding ? " holding" : "")
      }
      aria-label={label + ": " + shown}
      {...(byTap ? flip.handlers : handlers)}
      // held: the keyboard's Enter is an edit too (detail 0), a finger's tap is not
      onClick={(e) => (byTap || e.detail === 0) && onOpen?.()}
    >
      <span className={face}>{shown}</span>
    </button>
  );
}
