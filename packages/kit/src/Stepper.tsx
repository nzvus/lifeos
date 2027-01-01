"use client";
import { useAway } from "./away";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { timeEditor, useValueEdit, type ValueEditor } from "./value-edit";
import { inGrams, typedNumber } from "./typed-number";
import { useWaits } from "./waits";
import { WORDS } from "./words";
/**
 * Stepper (PAT-61): a number with − / + either side, his decimal comma kept (`stepBy`). The
 * markup of `Field`'s stepper, shared with «Ogni quanto» (Recurrence). Controlled: the caller
 * holds the value.
 */
type StepperProps = {
  id: string;
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  unit?: string | undefined;
  step?: number | undefined;
  /** «1.000» is a thousand here (`typedNumber`). */
  grouped?: boolean | undefined;
  invalid?: boolean | undefined;
};

/** "75,6" + 0,5 → "76,1": the stepper keeps the person's decimal comma, and the four
 * decimals a column holds. */
export function stepBy(v: string, by: number, grouped = false): string {
  const x = v.trim() === "" ? 0 : typedNumber(v, grouped);
  if (x === null) return v;
  const next = Math.max(0, Math.round((x + by) * 1e4) / 1e4);
  return String(next).replace(".", ",");
}

export function Stepper(p: StepperProps) {
  const step = p.step ?? 1;
  return (
    <div className="k-step">
      <button
        type="button"
        aria-label={p.label + ": meno " + step}
        onClick={() => p.onChange(stepBy(p.value, -step, p.grouped))}
      >
        −
      </button>
      <span className="v">
        <input
          id={p.id}
          name={p.name}
          className="k-stepin"
          inputMode="decimal"
          autoComplete="off"
          value={p.value}
          placeholder="–"
          onChange={(e) => p.onChange(e.target.value)}
          aria-invalid={p.invalid ? true : undefined}
        />
        {p.unit && <span className="u">{p.unit}</span>}
      </span>
      <button
        type="button"
        aria-label={p.label + ": più " + step}
        onClick={() => p.onChange(stepBy(p.value, step, p.grouped))}
      >
        +
      </button>
    </div>
  );
}

/** A tile's number typed in place (W-48): the number as typed («1,5», «250»), and what it sets. */
export type StepTyped = {
  value: string;
  /** Its unit, which may be typed after it. */
  unit?: string | undefined;
  /** «1.000» is a thousand here (`typedNumber`). */
  grouped?: boolean | undefined;
  /** Seconds: «1:30» and «90 s» are read. */
  time?: boolean | undefined;
  /** The least it takes: 0 is typed only where this is 0. */
  least?: number | undefined;
  /** Not known stored: the same number sets it again (`ValueEditor`). */
  again?: boolean | undefined;
  onSet: (n: number) => void;
};

/** What an ml tile also reads, in ml. */
const IN_ML = new Map([
  ["l", 1000],
  ["cl", 10],
]);

/**
 * A typed number, his way (W-48): «1,5» or «1.5», and the tile's own unit after it («250 ml», in
 * ml «0,5 l» and «33 cl» too); any other word is refused (W-279). «1:30» is 90 where the tile is a
 * `time`. Null when it is no such number, or not above 0 (0 itself where the tile's `least` is 0).
 * In g and ml «1.000» is a thousand, as where the tile says it is `grouped`; in l never.
 */
export function readTyped(
  text: string,
  unit?: string,
  grouped = inGrams(unit),
  { time, least }: Pick<StepTyped, "time" | "least"> = {},
): number | null {
  const t = text.trim();
  const clock = time && /^(\d+):([0-5]\d)$/.exec(t);
  const [, digits, word] = /^(.*?)\s*([a-z]*)$/is.exec(t)!;
  const said = word!.toLowerCase();
  const own = said === "" || said === (time ? "s" : unit);
  const by = own ? 1 : (unit === "ml" && IN_ML.get(said)) || NaN;
  const n = clock
    ? Number(clock[1]) * 60 + Number(clock[2])
    : (typedNumber(digits!, grouped && said !== "l") ?? NaN) * by;
  return n > 0 || (n === 0 && least === 0) ? n : null;
}

/** A stepped number typed over itself; its caller shows it at once and keeps its own bounds. */
const typedEditor = (label: string, t: StepTyped): ValueEditor<string> => ({
  value: t.value,
  text: t.value,
  parse: (raw) =>
    readTyped(raw, t.unit, t.grouped, t) === null
      ? { refused: WORDS.form.number }
      : { ok: raw.trim() },
  save: (raw) => {
    t.onSet(readTyped(raw, t.unit, t.grouped, t)!);
    return Promise.resolve(null);
  },
  said: (raw) => raw,
  aria: label,
  mode: "decimal",
  again: t.again,
});

export type StepEnd = { aria: string; onClick: () => void };

export type StepEndsProps = {
  /** The group's name for a screen reader («Porzioni»). */
  label: string;
  /** The value as shown when it cannot be typed («+250 ml»). */
  shown: string;
  /** A sign before the number, quieter («×», a time). */
  prefix?: string | undefined;
  /** Typeable (W-48, «modificare anche la cifra manualmente»); the place keeps its own bounds. */
  typed?: StepTyped | undefined;
  /** The prefix (a drink's time) tapped: what it opens (the entry's clock, Q-511 (a)). */
  prefixTap?: StepEnd | undefined;
  /** The ends: none when it cannot go further (drawn, disabled). */
  less?: StepEnd | undefined;
  more?: StepEnd | undefined;
  /** A tap outside the group shuts it (a box's opened step). */
  onShut?: (() => void) | undefined;
  /** Says a refusal where it outlives this piece (the tile it shuts into); none: said here. */
  say?: ((why: string) => void) | undefined;
  className?: string | undefined;
  /** An icon behind the number, centred and faint (the live foot's tiles, PAT-63, W-115). */
  lead?: ReactNode;
  /**
   * A tap on the number does this (the live foot: its «cos'è» under the tiles, PAT-112) and a
   * hold types it (`typed`), as a fact tile does (FactRow); `on` while what it opened shows.
   */
  tap?: (() => void) | undefined;
  on?: boolean | undefined;
};

/**
 * The one stepper of a tile (W-48, Q-231 (a) «Dock», PAT-61, PAT-101): − and + are the tile's own
 * ends — no frame, no tile inside —, the number between them typed in place. Used by a box's
 * actions row, the kin rows and the dock; `Stepper` is the same for a form's field.
 */
export function StepEnds(p: StepEndsProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const [draft, setDraft] = useState<string | null>(null);
  // with a tap of its own the number is typed on a hold (W-115), over itself: the tile stays
  const edit = useValueEdit(p.tap && p.typed ? typedEditor(p.label, p.typed) : null, {
    quiet: true,
  });
  const { onShut } = p;
  // the number being typed: saved once, by whichever leaves it first — the field, a touch outside
  // (which shuts the piece before its field is left), the piece or the page (PAT-13)
  const typing = useWaits<string>((text) => {
    const n = readTyped(text, p.typed?.unit, p.typed?.grouped, p.typed);
    setDraft(null);
    if (n !== null) p.typed?.onSet(n);
    // the old one is back: said why, as every value's refusal (PAT-13)
    else (p.say ?? edit.say)(WORDS.form.number);
  });
  const away = () => {
    typing.flush();
    onShut?.();
  };
  // a piece that acts on the open step (its 🗑, its clock: `data-keeps-step`) keeps it open
  useAway(ref, onShut && away, (t) => !!t.closest?.("[data-keeps-step]"));
  const end = (e: StepEnd | undefined, sign: string) => (
    <button
      type="button"
      className="k-stepend"
      aria-label={e?.aria ?? p.label}
      disabled={!e}
      onClick={e?.onClick}
    >
      {sign}
    </button>
  );
  return (
    <span
      ref={ref}
      className={"k-step k-stepends" + (p.className ? " " + p.className : "")}
      role="group"
      aria-label={p.label}
    >
      {end(p.less, "−")}
      <span className="k-num k-stepface" aria-live="polite">
        {p.lead && (
          <span className="k-steplead" aria-hidden="true">
            {p.lead}
          </span>
        )}
        {p.prefix &&
          (p.prefixTap ? (
            <button
              type="button"
              className="k-steppre"
              aria-label={p.prefixTap.aria}
              onClick={p.prefixTap.onClick}
            >
              {p.prefix}
            </button>
          ) : (
            <span className="k-steppre" aria-hidden="true">
              {p.prefix}
            </span>
          ))}
        {p.tap ? (
          <>
            <button
              ref={edit.host}
              type="button"
              className={"k-stepv k-steptap k-hold" + (p.on ? " on" : "")}
              aria-expanded={!!p.on}
              {...edit.press(p.tap)}
            >
              {p.shown}
            </button>
            {edit.field}
          </>
        ) : p.typed ? (
          <>
            <input
              className="k-stepv k-steptype"
              inputMode="decimal"
              autoComplete="off"
              aria-label={p.label}
              // as wide as the number there: a longer one scrolls inside, the tile stays (W-251)
              size={Math.max(2, p.typed.value.length)}
              value={draft ?? p.typed.value}
              onFocus={(e) => e.currentTarget.select()}
              onChange={(e) => {
                setDraft(e.target.value);
                typing.keep(e.target.value);
              }}
              onBlur={() => typing.flush()}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
                if (e.key === "Escape") {
                  typing.drop();
                  setDraft(null);
                  onShut?.();
                }
              }}
            />
            {edit.field}
          </>
        ) : (
          <span className="k-stepv">{p.shown}</span>
        )}
        {p.typed?.unit && !p.tap && <span className="k-stepunit">{p.typed.unit}</span>}
      </span>
      {end(p.more, "+")}
    </span>
  );
}

/** A stepped value of the row (PAT-101): its tile opens into the kit's one stepper (W-48). */
export type StepAction = {
  /** `prefix`: a sign before the number, drawn quieter («×», his §215). */
  step: { value: string; minus: string; plus: string; prefix?: string };
  onMinus: () => void;
  onPlus: () => void;
  typed?: StepTyped;
  /** Its prefix is a time he changes: held, it is typed where it is («08:42»). */
  prefixSave?: (time: string) => Promise<string | null>;
  /** Told when its tile opens and shuts (the water's open drink, Q-511 (a)). */
  onOpen?: (open: boolean) => void;
  /** Its prefix tapped while open (a drink's time → the entry's clock, Q-511 (a)). */
  prefixTap?: { aria: string; onClick: () => void };
  /** What it opens under the row (the clock), kept open by its own taps. */
  opened?: ReactNode;
};

/**
 * A value he steps (porzioni), drawn as a parent's multiplier (his §163, §203): a bare number
 * that opens in place into − n + (PAT-13; W-48: the number typed), and shuts on a tap outside it.
 * Held, the part under the finger is typed where it is, the tile as it was (W-251).
 */
export function StepTile({ a }: { a: { key: string; label: string } & StepAction }) {
  const [open, setOpenState] = useState(false);
  const { onOpen } = a;
  const setOpen = useCallback(
    (o: boolean) => {
      setOpenState(o);
      onOpen?.(o);
    },
    [onOpen],
  );
  const [onPrefix, setOnPrefix] = useState(false);
  const time = onPrefix && a.prefixSave && a.step.prefix ? a.step.prefix : null;
  const edit = useValueEdit(
    time !== null
      ? timeEditor({
          value: time,
          aria: a.prefixTap?.aria ?? a.label,
          save: a.prefixSave!,
        })
      : a.typed
        ? typedEditor(a.label, a.typed)
        : null,
    { of: time !== null ? ".k-steppre" : ".k-stepv", quiet: time === null },
  );
  const press = edit.press(() => setOpen(true));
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
    <>
      <StepEnds
        label={a.label}
        shown={a.step.value}
        prefix={a.step.prefix}
        prefixTap={a.prefixTap}
        typed={a.typed}
        less={{ aria: a.step.minus, onClick: a.onMinus }}
        more={{ aria: a.step.plus, onClick: a.onPlus }}
        onShut={() => setOpen(false)}
        say={edit.say}
      />
      {/* only its toast: a refused number is said here, where it stays once the step is shut */}
      {edit.field}
    </>
  ) : (
    <>
      <button
        ref={edit.host}
        type="button"
        className="k-btn act k-stepnum"
        aria-label={a.label + " " + a.step.value}
        aria-expanded={false}
        {...press}
        onPointerDown={(e) => {
          // by where it lands: the tile's touch area lies over its words
          const pre = e.currentTarget
            .querySelector(".k-steppre")
            ?.getBoundingClientRect();
          if (!edit.editing) setOnPrefix(!!pre && e.clientX <= pre.right + 1);
          press.onPointerDown?.(e);
        }}
      >
        {num}
      </button>
      {edit.field}
    </>
  );
}
