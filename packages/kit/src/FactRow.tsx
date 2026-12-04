"use client";
/**
 * FactRow (PAT-30, PAT-13; his §217–§218: «quando selezioni una nuova marca, poi devi poter
 * modificare i suoi dati, e per farlo devi mostrarli»): a thing's other values as one sideways row
 * of tiles in its box — its name small above, its value — each one he can change edited where it
 * is (`MisuraNumber`). The kit knows no type (PAT-81): labels, values and saves from the caller.
 */
import { useEffect, useRef, useState } from "react";
import type { FieldOption } from "./Field";
import { useHold } from "./hold";
import { MisuraNumber } from "./MisuraNumber";
import { AboutTile } from "./About";

export type Fact = {
  key: string;
  label: string;
  /** As shown («6,8 g», «2,90 €/kg», «—» when unknown). */
  shown: string;
  /** Changed in place: its number and its save (a refusal, or null). */
  edit?: {
    /** NaN: not known yet, the field starts empty. */
    value: number;
    save: (value: number) => Promise<string | null>;
    /** Decimals the field starts with (default 1; a factor: 2). */
    digits?: number;
    /** Already a field: the number to type first (a stima just made, Q-277 (a)). */
    open?: boolean;
  };
  /**
   * A choice changed in place (his Q-51 (a), §311): held, the tile's value is the drop-down
   * (`.k-select`, VIS-85: a list he extends is a drop-down) where it was; a pick saves.
   */
  choose?: {
    value: string;
    options: readonly FieldOption[];
    save: (value: string) => Promise<string | null>;
    /** Already the drop-down (the gallery's held state). */
    open?: boolean;
    /**
     * A choice that may be not set (his §315): its word, the list's first choice; a pick saves
     * "" (the caller clears it). None: every pick is a value.
     */
    none?: string;
  };
  /** Under the value, quieter: where it comes from («0,25–0,75 · 7 cibi», «tuo · fonte ×0,75»; Q-330 (a)). */
  note?: string;
  /** It does not sit with the others: outlined «da controllare» (FD-08); the reason is the caller's tile. */
  doubt?: boolean;
  /**
   * Its value's «cos'è» (`AboutWords`' key, «group:meat»; Q-304 (a)): a tap on the tile shows it
   * under the row, a tap again folds it; a hold still changes the value.
   */
  about?: { of: string; title: string };
};

export function FactRow({ facts, label }: { facts: readonly Fact[]; label: string }) {
  const [about, setAbout] = useState<string | null>(null);
  if (facts.length === 0) return null;
  const open = facts.find((f) => f.key === about)?.about;
  const row = (
    <div className="k-hrow k-kinrow k-facts" role="group" aria-label={label}>
      {facts.map((f) => (
        <span
          key={f.key}
          className={
            "k-fact" +
            (f.doubt ? " doubt" : "") +
            (f.about && about === f.key ? " on" : "")
          }
          // a tap on a tile with a «cos'è» (a hold is swallowed by `useHold` before it gets here)
          {...(f.about
            ? { onClick: () => setAbout((k) => (k === f.key ? null : f.key)) }
            : {})}
        >
          <span className="k-factlabel">{f.label}</span>
          {f.choose ? (
            <ChoiceHold label={f.label} shown={f.shown} choose={f.choose} />
          ) : f.edit ? (
            <MisuraNumber
              value={f.edit.value}
              shown={<span className="k-factv">{f.shown}</span>}
              label={f.label}
              save={f.edit.save}
              {...(f.edit.open ? { open: true } : {})}
              {...(f.edit.digits !== undefined ? { digits: f.edit.digits } : {})}
            />
          ) : (
            <span className="k-factv">{f.shown}</span>
          )}
          {f.note && <span className="k-factnote">{f.note}</span>}
        </span>
      ))}
    </div>
  );
  return open ? (
    <>
      {row}
      <AboutTile of={open.of} title={open.title} />
    </>
  ) : (
    row
  );
}

/**
 * A choice shown as words (Q-51 (a)): a hold, the drop-down in its place; a pick saves, leaving
 * shuts. A fact's value, or an ingredient's marca (`face` its words' class).
 */
export function ChoiceHold({
  label,
  shown,
  choose,
  face = "k-factv",
  onOpen,
}: {
  label: string;
  shown: string;
  choose: NonNullable<Fact["choose"]>;
  face?: string;
  /**
   * The hold opens the kit's own drop-down where the caller puts it (PAT-111: under its riga);
   * none: the system list in its place.
   */
  onOpen?: () => void;
}) {
  const [editing, setEditing] = useState(!!choose.open && !onOpen);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // opened by his hold (not drawn open, the gallery's): then focused and brought into view
  const held = useRef(false);
  const { holding, handlers } = useHold(() => {
    if (onOpen) return onOpen();
    held.current = true;
    setEditing(true);
  });
  const sel = useRef<HTMLSelectElement>(null);
  // a tile at the end of a sideways row: the drop-down comes whole into view
  useEffect(() => {
    if (!editing || !held.current) return;
    sel.current?.focus();
    sel.current?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [editing]);
  if (!editing)
    return (
      <button
        type="button"
        className={"k-misnum k-hold" + (holding ? " holding" : "")}
        aria-label={label + ": " + shown}
        {...handlers}
        // the keyboard's Enter is an edit too (detail 0), a finger's tap is not
        onClick={(e) => {
          if (e.detail !== 0) return;
          if (onOpen) return onOpen();
          held.current = true;
          setEditing(true);
        }}
      >
        <span className={face}>{shown}</span>
      </button>
    );
  return (
    <select
      ref={sel}
      className="k-select k-factsel"
      aria-label={label}
      aria-invalid={!!error}
      {...(error ? { title: error } : {})}
      disabled={busy}
      defaultValue={choose.value}
      onChange={async (e) => {
        const v = e.currentTarget.value;
        if (v === choose.value) return setEditing(false);
        setBusy(true);
        const refused = await choose.save(v);
        setBusy(false);
        setError(refused);
        if (!refused) setEditing(false);
      }}
      onBlur={() => !busy && setEditing(false)}
      onKeyDown={(e) => e.key === "Escape" && setEditing(false)}
    >
      {choose.none !== undefined && <option value="">{choose.none}</option>}
      {choose.options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
