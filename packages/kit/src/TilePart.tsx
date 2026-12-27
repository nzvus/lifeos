"use client";
/**
 * What a marca, a confezione, a ricetta and a stato grow into (W-273 (3), PAT-13; the user's pick of
 * 27 Dec, way A «one thin line»): one line under the tile, on its own colour. Light is typed or
 * pressed, dark is only read. The shut tile says icon and name; its numbers are here. Late, as every
 * grown part (`inside.ts`).
 */
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { usePageWords } from "./about-words";
import { GrownPart, ReadTile } from "./GrownPart";
import { Glyph } from "./Glyph";
import type { GlyphOf } from "./glyph";
import type { Grown } from "./grown";
import type { PrepOption } from "./PrepTiles";
import { marked } from "./terms";
import { nameEditor, numberEditor, useValueEdit, type ValueEditor } from "./value-edit";
import type { VariantTile } from "./VariantRow";
import { WORDS } from "./words";

/** A value typed where it stands: the whole tile is its target. */
function TypedTile<T>({
  editor,
  shown,
  name = false,
  open = false,
}: {
  editor: ValueEditor<T>;
  shown: string;
  /** A name takes the room its line has, and rolls where it has none. */
  name?: boolean;
  /** Its field open at once: its tile was held. */
  open?: boolean;
}) {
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
}: {
  of: GlyphOf;
  label: string;
  onClick: () => void;
  className?: string;
  expanded?: boolean;
}) {
  return (
    <button
      type="button"
      className={"k-grownask" + className + (expanded ? " on" : "")}
      aria-label={label}
      {...(expanded !== undefined ? { "aria-expanded": expanded } : {})}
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
}: {
  grown: Grown;
  v: VariantTile;
  /** The name's field, for a screen reader. */
  rename: string;
  typing: boolean;
  /** Takes the pick off: what is seen then, and how. */
  all?: { label: string; run: () => void } | undefined;
}) {
  const edited = (label: string) => label + ": " + WORDS.verbs.edit;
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
          shown={v.label}
        />
      ) : v.onRename ? (
        <TypedTile
          name
          open={typing}
          editor={nameEditor({ value: v.label, aria: rename, save: v.onRename })}
          shown={v.label}
        />
      ) : (
        <ReadTile>{v.label}</ReadTile>
      )}
      {v.edit ? (
        <TypedTile
          editor={numberEditor({ ...v.edit, aria: edited(v.edit.label) })}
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
          of={{ ui: "mean" }}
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
          onClick={() => {
            grown.shut();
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
                  className={"k-grownkey" + (c.on ? " on" : "")}
                  aria-pressed={c.on}
                  onClick={() => o.chips!.toggle(c.key)}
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
