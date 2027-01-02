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
 * One tile, one move (his 26 Dec: «tocchi, la stessa si estende, non è che se ne apre un'altra a
 * fianco»): a tile with more to show — a choice of more than four, one whose choices have words, a
 * «cos'è» — is the same tile grown in its place, what it holds in one area with it
 * (`useGrown`, `GrownPart`), the row's others where they were. No drop-down. It replaces the row that turned into
 * its choices (R5, Q-393 (a)) and the tile opened under the row (Q-304 (a)).
 */
import { useChosen } from "./chosen";
import { useGrown, type Grown } from "./grown";
import { useState, type ReactNode } from "react";
import type { FieldOption } from "./Field";
import { useHold } from "./hold";
import { MeasureNumber } from "./MeasureNumber";
import { useAboutFamily } from "./About";
import type { Inside } from "./inside-late";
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
   * (W-124); more, a tap grows the tile, its choices inside it; a pick saves and shuts it.
   */
  choose?: {
    value: string;
    options: readonly FieldOption[];
    save: (value: string) => Promise<string | null>;
    /** Already grown (the gallery's open state; more than four only). */
    open?: boolean;
    /**
     * A choice that may be not set (his §315): its word, the first choice; a pick saves
     * "" (the caller clears it). None: every pick is a value.
     */
    none?: string;
    /**
     * Its choices' words, `AboutWords`' family («pattern», «group»; Q-506 (a), Q-507 (C)): each
     * choice then carries its «cos'è» on its line, and the tile grows whatever their count — a
     * hold never explains (R6).
     */
    of?: string;
  };
  /** Under the value, quieter: where it comes from («0,25–0,75 · 7 cibi», «tuo · fonte ×0,75»; Q-330 (a)). */
  note?: string;
  /** It does not sit with the others: in the warning colour, «da controllare» (FD-08); the reason is the caller's tile. */
  doubt?: boolean;
  /** Of the whole thing, not one more value: a tile of its own beside the open head's name (`HeadFact`). */
  head?: boolean;
  /**
   * Its value's «cos'è» (`AboutWords`' key, «group:meat»; Q-304 (a)): on a tile shown only, a tap
   * grows it with the whole text inside; on a tile he changes, its choices say it (`choose.of`,
   * Q-507 (C)). `open`: already grown (the gallery's).
   */
  about?: { of: string; title: string; open?: boolean };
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
  const grown = useGrown(
    facts.find(
      (f) => f.about?.open || (f.choose?.open && (!cycles(f.choose) || f.choose.of)),
    )?.key,
  );
  const open = facts.find((f) => f.key === grown.key);
  if (facts.length === 0) return null;
  return (
    <>
      <div
        className={"k-hrow k-kinrow k-facts" + (grown.key !== null ? " grown" : "")}
        role="group"
        aria-label={label}
      >
        {facts.map((f) =>
          f.href ? (
            <a key={f.key} data-f={f.key} className="k-fact k-plain" href={f.href}>
              <span className="k-factlabel">{f.label}</span>
              <span className="k-factv">{f.shown}</span>
            </a>
          ) : (
            <FactTile key={f.key} f={f} grown={grown} refused={chosen.refused(f.key)} />
          ),
        )}
      </div>
      {open && grown.inside && (
        <FactPart key={open.key} f={open} grown={grown} inside={grown.inside} />
      )}
      {chosen.toast}
    </>
  );
}

/** Only shown, with a «cos'è»: a tile he changes says it in its choices (Q-506 (a), Q-507 (C)). */
const saysOf = (f: Fact) =>
  f.about && !f.choose && !f.edit && !f.text ? f.about : undefined;

/** What a grown tile holds: its choices, or its «cos'è». */
function FactPart({
  f,
  grown,
  inside: { AboutTiles, ChoiceList, GrownPart },
}: {
  f: Fact;
  grown: Grown;
  inside: Inside;
}) {
  const what = useAboutFamily(f.choose?.of);
  const says = saysOf(f);
  return (
    <GrownPart grown={grown} label={f.label}>
      {f.choose && (
        <ChoiceList
          inside
          label={f.label}
          value={f.choose.value}
          options={f.choose.options.map((o) => ({ ...o, what: what(o.value)?.what }))}
          {...(f.choose.none !== undefined ? { none: f.choose.none } : {})}
          save={f.choose.save}
          onShut={grown.shut}
        />
      )}
      {says && <AboutTiles of={says.of} title={says.title} />}
    </GrownPart>
  );
}

/** One tile, at rest and grown: the same element at the same place and size. */
function FactTile({
  f,
  grown,
  refused,
}: {
  f: Fact;
  grown: Grown;
  /** Its last pick, not saved: why. */
  refused: string | undefined;
}) {
  const on = grown.key === f.key;
  const says = saysOf(f);
  return (
    <span
      data-f={f.key}
      className={
        "k-fact" +
        (f.edit || f.text || f.choose ? " k-editable" : "") +
        (f.doubt ? " doubt" : "") +
        drawnClass(f) +
        (refused ? " refused" : "") +
        (on ? " k-grown" : "")
      }
      {...(f.choose || says ? grown.tile(f.key) : {})}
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
          refused={refused}
          grown={on}
          onGrow={() => grown.toggle(f.key)}
        />
      ) : f.edit ? (
        <FactNumber
          f={f}
          edit={f.edit}
          shown={<span className="k-factv">{f.shown}</span>}
        />
      ) : f.text ? (
        <TypedText label={f.label} shown={f.shown} text={f.text} />
      ) : says ? (
        <button
          type="button"
          className="k-facthead"
          aria-label={f.label + ": " + f.shown}
          aria-expanded={on}
          onClick={() => grown.toggle(f.key)}
        >
          <span className="k-factv">{f.shown}</span>
        </button>
      ) : (
        <span className="k-factv">{f.shown}</span>
      )}
      {f.note && <span className="k-factnote">{f.note}</span>}
    </span>
  );
}

/** A fact's number typed where it stands: on its tile, or in the head of its box (`PlanBox`). */
export function FactNumber({
  f,
  edit: { open, digits, ...edit },
  shown,
}: {
  f: Fact;
  edit: NonNullable<Fact["edit"]>;
  shown: ReactNode;
}) {
  return (
    <MeasureNumber
      {...edit}
      label={f.label}
      shown={shown}
      tap
      {...(open ? { open } : {})}
      {...(digits !== undefined ? { digits } : {})}
    />
  );
}

/** A fact beside its box's name (W-159): its name small over its number, the whole tile typed. */
export function HeadFact({ f }: { f: Fact }) {
  return (
    <span className="k-headfact">
      <FactTile f={f} grown={useGrown()} refused={undefined} />
    </span>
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
        className={"k-misnum k-tap"}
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
 * A choice's value, the head of its tile (Q-51 (a)). Up to four states with no words (`cycles`,
 * W-124): a tap saves the next one, a hold grows the tile with them all (W-251). Else a tap, or a
 * hold, grows it, and the same tap shuts it.
 */
function ChoiceHold({
  label,
  shown,
  choose,
  refused,
  grown,
  onGrow,
}: {
  /** Why the last pick was not saved: said on it, its tile's edge red. */
  refused: string | undefined;
  label: string;
  shown: string;
  choose: NonNullable<Fact["choose"]>;
  grown: boolean;
  onGrow: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const hold = useHold(onGrow);
  const flips = cycles(choose) && !choose.of && !grown;
  const states = statesOf(choose);
  const next = states[(states.indexOf(choose.value) + 1) % states.length]!;
  return (
    <button
      type="button"
      className={"k-misnum " + (flips ? "k-hold" : "k-tap")}
      aria-label={label + ": " + shown}
      aria-invalid={!!refused}
      title={refused}
      {...(flips ? { "aria-busy": busy } : { "aria-expanded": grown })}
      disabled={busy}
      {...hold}
      onClick={async () => {
        if (!flips) return onGrow();
        setBusy(true);
        await choose.save(next);
        setBusy(false);
      }}
    >
      <span className="k-factv">{shown}</span>
    </button>
  );
}
