"use client";
/**
 * What a marca, a confezione, a ricetta and a stato grow into (W-273 (3), PAT-13; the user's pick of
 * 27 Dec, way A «one thin line»): one line under the tile, on its own colour. Light is typed or
 * pressed, dark is only read. The shut tile says icon and name; its numbers are here. Late, as every
 * grown part (`inside.ts`).
 */
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import { usePageWords } from "./about-words";
import { GrownPart, ReadTile } from "./GrownPart";
import { Glyph } from "./Glyph";
import type { GlyphOf } from "./glyph";
import type { Grown } from "./grown";
import type { PrepOption } from "./PrepTiles";
import { marked } from "./terms";
import { nameEditor, numberEditor, useValueEdit, type ValueEditor } from "./value-edit";
import { sayPage } from "./Toast";
import { useChosen } from "./chosen";
import type { Saved, VariantTile } from "./VariantRow";
import { WORDS } from "./words";

/** How long a refusal stands on the page: said again there if its tile has gone meanwhile. */
const SAID_MS = 3000;

/**
 * The editor of a field that may go with its part at the very tap that leaves it: what it refused
 * is then said by the page, and what it saved is drawn by the shut tile (`onSaved`).
 */
function useOutliving<T>(
  e: ValueEditor<T>,
  onSaved: ((now: T | null) => void) | undefined,
): ValueEditor<T> {
  const said = useRef<{ why: string; at: number } | null>(null);
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      if (said.current && Date.now() - said.current.at < SAID_MS)
        sayPage(said.current.why);
    };
  }, []);
  const refuse = (why: string) => {
    said.current = { why, at: Date.now() };
    if (gone.current) sayPage(why);
  };
  return {
    ...e,
    parse: (raw) => {
      const p = e.parse(raw);
      if ("refused" in p) refuse(p.refused);
      return p;
    },
    save: async (value) => {
      onSaved?.(value);
      const why = await e.save(value).catch(() => WORDS.form.unanswered);
      if (why) {
        onSaved?.(null);
        refuse(why);
      }
      return why;
    },
  };
}

/** A value typed where it stands: the whole tile is its target. */
function TypedTile<T>({
  editor: own,
  shown,
  onSaved,
  name = false,
  open = false,
}: {
  editor: ValueEditor<T>;
  shown: string;
  /** The text as it will be, from the typing on; null: refused, the old one is true. */
  onSaved?: (now: string | null) => void;
  /** A name takes the room its line has, and rolls where it has none. */
  name?: boolean;
  /** Its field open at once: its tile was held. */
  open?: boolean;
}) {
  const editor = useOutliving(
    own,
    onSaved &&
      ((now) =>
        // its number alone changes, the unit stays («1,36 €»)
        onSaved(
          now === null
            ? null
            : own.mode === "text"
              ? own.said(now)
              : shown.replace(/[\d.,]+|—/, own.said(now)),
        )),
  );
  const edit = useValueEdit(editor, { tap: true, of: ":scope > *", open });
  // its field gone, the focus is the tile's again: the next Esc shuts the part
  const tile = useRef<HTMLSpanElement>(null);
  const typed = useRef(false);
  useLayoutEffect(() => {
    if (typed.current && !edit.editing && document.activeElement === document.body)
      tile.current?.querySelector("button")?.focus({ preventScroll: true });
    typed.current = edit.editing;
  }, [edit.editing]);
  return (
    <span ref={tile} className={"k-growntype" + (name ? " name" : "")}>
      <button
        ref={edit.host}
        type="button"
        className="k-misnum k-tap"
        aria-label={editor.aria}
        {...edit.press()}
      >
        <span className="k-growntext">{shown}</span>
      </button>
      {edit.field}
    </span>
  );
}

/** A key at a line's end: its icon, its words for a screen reader. */
function EndKey({
  of,
  label,
  onClick,
  className = "",
  expanded,
  quiet = false,
}: {
  of: GlyphOf;
  label: string;
  onClick: () => void;
  className?: string;
  expanded?: boolean;
  /** Its press takes no focus: a half-typed name is not saved by it. */
  quiet?: boolean;
}) {
  return (
    <button
      type="button"
      className={"k-grownask" + className + (expanded ? " on" : "")}
      aria-label={label}
      {...(expanded !== undefined ? { "aria-expanded": expanded } : {})}
      {...(quiet ? { onMouseDown: (e: MouseEvent) => e.preventDefault() } : {})}
      onClick={onClick}
    >
      <Glyph of={of} size="m" decorative />
    </button>
  );
}

function Line({
  grown,
  label,
  tint,
  children,
  under,
}: {
  grown: Grown;
  label: string;
  tint?: string | undefined;
  children: ReactNode;
  under?: ReactNode;
}) {
  return (
    <GrownPart grown={grown} label={label} {...(tint ? { tint } : {})}>
      <div className="k-grownline thing">{children}</div>
      {under}
    </GrownPart>
  );
}

/** A thing's variant in its box: its name or its weight, its price, the mean of them all, its bin. */
export function VariantPart({
  grown,
  v,
  rename,
  typing,
  all,
  onSaved,
}: {
  grown: Grown;
  v: VariantTile;
  /** The name's field, for a screen reader. */
  rename: string;
  typing: boolean;
  onSaved: (s: Saved | null) => void;
  /** Takes the pick off: what is seen then, and how. */
  all?: { label: string; of: GlyphOf; run: () => void } | undefined;
}) {
  const edited = (label: string) => label + ": " + WORDS.verbs.edit;
  const saving = (at: Saved["at"], from: string) => (now: string | null) =>
    onSaved(now === null ? null : { key: v.key, at, from, now });
  return (
    <Line grown={grown} label={v.label} tint={v.tint}>
      {v.size ? (
        <TypedTile
          editor={numberEditor({
            ...v.size,
            aria: edited(v.size.label),
            digits: 0,
            above: true,
          })}
          onSaved={saving("label", v.label)}
          shown={v.label}
        />
      ) : v.onRename ? (
        <TypedTile
          name
          open={typing}
          editor={nameEditor({ value: v.label, aria: rename, save: v.onRename })}
          onSaved={saving("label", v.label)}
          shown={v.label}
        />
      ) : (
        <ReadTile>{v.label}</ReadTile>
      )}
      {v.edit ? (
        <TypedTile
          editor={numberEditor({ ...v.edit, aria: edited(v.edit.label) })}
          {...(v.meta ? { onSaved: saving("meta", v.meta) } : {})}
          shown={v.meta ?? v.edit.none}
        />
      ) : (
        v.meta && <ReadTile>{v.meta}</ReadTile>
      )}
      {v.more?.map((x) => (
        <ReadTile key={x}>{x}</ReadTile>
      ))}
      {all && (
        <EndKey
          of={all.of}
          label={all.label}
          onClick={() => {
            grown.shut();
            all.run();
          }}
        />
      )}
      {v.onRemove && (
        <EndKey
          of={{ ui: "delete" }}
          className=" k-binkey"
          label={WORDS.verbs.delete + " " + v.label}
          quiet
          onClick={() => {
            // at once, no way out drawn: a name half typed goes with it, never saved on the way
            grown.set(null);
            v.onRemove!();
          }}
        />
      )}
    </Line>
  );
}

/** The marca · confezione a line has, only read: it is changed in its food, one key away. */
export function ReadPart({
  grown,
  label,
  tint,
  facts,
  door,
}: {
  grown: Grown;
  label: string;
  tint?: string | undefined;
  facts: readonly string[];
  door?: { href: string; label: string } | undefined;
}) {
  return (
    <Line grown={grown} label={label} tint={tint}>
      {facts.map((x) => (
        <ReadTile key={x}>{x}</ReadTile>
      ))}
      {door && (
        <a className="k-grownask" href={door.href} aria-label={door.label}>
          <Glyph of={{ place: "libreria" }} size="m" decorative />
        </a>
      )}
    </Line>
  );
}

/**
 * A stato: what it is, and behind one small key whose words they are and how it is judged; off for
 * this food in the food's box, «Togli» on a line; a lock's choices under its words, two can be on.
 */
export function PrepPart({
  grown,
  o,
  published,
  onTake,
}: {
  grown: Grown;
  o: PrepOption;
  /** The box's columns say what it changes: here the sentence alone (rule 03). */
  published: boolean;
  /** Takes it off the line. */
  onTake?: (() => void) | undefined;
}) {
  const [asked, ask] = useState(false);
  // drawn at the tap, and the next tap adds to it before the page has answered
  const chosen = useChosen();
  const was = (o.chips?.options ?? []).filter((c) => c.on).map((c) => c.key);
  const now = chosen.now("chips", was.join()).split(",").filter(Boolean);
  const { terms } = usePageWords();
  const a = o.about;
  if (!a) return null;
  return (
    <Line
      grown={grown}
      label={o.label}
      under={
        <>
          {asked && a.source && <ReadTile name={WORDS.aboutSource}>{a.source}</ReadTile>}
          {asked && a.how && (
            <a className="k-grownkey" href={a.how}>
              {WORDS.how}
            </a>
          )}
          {o.chips && (
            <div className="k-grownline" role="group" aria-label={o.chips.title}>
              {o.chips.options.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  className={"k-grownkey" + (now.includes(c.key) ? " on" : "")}
                  aria-pressed={now.includes(c.key)}
                  onClick={() => {
                    const next = o
                      .chips!.options.map((x) => x.key)
                      .filter((k) => now.includes(k) !== (k === c.key));
                    chosen.pick("chips", was.join(), next.join(), async () => {
                      o.chips!.set(next);
                      return null;
                    });
                  }}
                >
                  <Glyph of={{ stato: c.drawing }} size="s" decorative />
                  {c.label}
                </button>
              ))}
            </div>
          )}
        </>
      }
    >
      <ReadTile>
        {marked(a.what + (published || !a.touches ? "" : " " + a.touches), terms)}
      </ReadTile>
      {/* on a line only what takes it off (as drawn): whose words they are is in its food */}
      {!onTake && (a.source || a.how) && (
        <EndKey
          of={{ ui: "about" }}
          label={WORDS.whatIs(o.label)}
          expanded={asked}
          onClick={() => ask(!asked)}
        />
      )}
      {o.onHold && (
        <EndKey
          of={{ ui: "eye" }}
          label={(o.off ? WORDS.prepOn : WORDS.prepOff) + ": " + o.label}
          expanded={!!o.off}
          onClick={o.onHold}
        />
      )}
      {onTake && (
        <button type="button" className="k-grownkey" onClick={onTake}>
          {WORDS.composer.remove}
        </button>
      )}
    </Line>
  );
}
