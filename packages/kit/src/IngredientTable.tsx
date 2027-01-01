"use client";
/**
 * IngredientTable (his §172; PAT-13, PAT-103): a whole's parts as a table of two columns — the
 * names, and the amounts, which a tap or a hold turns into a field with its cursor over the number
 * (no − +; `MeasureNumber`, W-251); Enter or leaving saves, Esc puts it back. A row swiped left is taken
 * out. A line that is itself a whole (a pasto held by another, Q-630 (a)) is drawn by its caller —
 * the Library's own shut row — and its amount is «× k»; where it has ricette they are its choices. The first row adds one. The kit knows no type (PAT-81): rows, words and callbacks.
 */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import type { CriteriaData } from "./Score";
import { RowScore } from "./Box";
import type { ChoiceList, ChoiceOption, ChoiceSort } from "./ChoiceList";
import { useInside } from "./inside-late";
import { inGrams } from "./typed-number";
import { MeasureNumber } from "./MeasureNumber";
import { factorsBy } from "./prep-factors";
import { Glyph } from "./Glyph";
import { PRICE_LIT, usePartLight } from "./part-light";
import { useKeepPull } from "./keep-pull";
import { lineKeys } from "./keys";
import { DRAG, dragShift, type Drag } from "./swipe-axis";

export type IngredientRow = {
  key: string;
  /**
   * The line itself, where `key` says what is on it and so changes with a pick (a saved meal's
   * food and brand): the same before and after, its row stays as it is, open and lit (Q-411).
   * What the callbacks are given, and no two rows share it: two lines of one food can share `key`,
   * the part they light (W-260).
   */
  line?: string;
  name: string;
  meta?: string;
  /**
   * Its brand · confezione changed in place (his §311; Q-409 (c), W-145): a tap on its name's
   * tile lights the line and shows its choices in one row under it; a tap picks.
   */
  metaChoose?: {
    value: string;
    options: readonly ChoiceOption[];
    /** The drop-down's own band (Q-292 (a): €/kg, score). */
    sorts?: readonly ChoiceSort[];
    save: (value: string) => Promise<string | null>;
    label: string;
    /** Open from the start (a pasto just put in; the gallery's held state). */
    open?: boolean;
    /** Its preps, under the tiles (change 2026-12-04-stato §3b). */
    stati?: Parameters<typeof ChoiceList>[0]["stati"];
  };
  /** Its amount as shown («120 g»), its number and unit for the field. */
  amount: string;
  value: number;
  unit: string;
  /**
   * A line that is a whole of its own (a pasto in a pasto): its shut row (`ShutBox`), drawn by the
   * caller in the name's place; a tap on it goes to that thing. Its amount is typed as the others.
   * With choices of its own (`metaChoose`: a pasto's ricette, Q-695 (a)) the tap opens and shuts
   * them under it, and its page is behind the one on: `open`, its row while they are seen, whose
   * chip says which; `href`, its page.
   */
  held?: { node: ReactNode; onOpen: () => void; open?: ReactNode; href?: string };
  /** Its food's score, small, as a shut row's (Q-184 (a), VIS-43); none: no cell. */
  score?: CriteriaData;
  /** What it costs in the meal («0,48 €») and its share of the price, % — the € tile on fills
   * its cell by it (Q-237 (a)). */
  cost?: { text: string; w: number };
  /** Whether its amount can be changed here. */
  editable: boolean;
  /**
   * Its own page: the row ends in a tile with the Library's icon that opens it (his §241 (g):
   * «una sezione verticale di tile… che se cliccata manda a quell'ingrediente»). The name's tap
   * still lights it in the bars (A4).
   */
  href?: string;
};

type Words = {
  add: string;
  edit: (name: string) => string;
  remove: string;
  /** The open tile's label for a reader («Apri Fiocchi d'avena»); «Apri …» without it. */
  open?: (name: string) => string;
};

const lineOf = (r: Pick<IngredientRow, "key" | "line">) => r.line ?? r.key;

/**
 * The one row lit where two are the same part (`key`): the row last touched, `at`; a row with a
 * part of its own is lit whenever its part is.
 */
export function rowLit(
  r: Pick<IngredientRow, "key" | "line">,
  rows: readonly Pick<IngredientRow, "key" | "line">[],
  lit: string | null | undefined,
  at: string | null,
): boolean {
  if (lit !== r.key) return false;
  return lineOf(r) === at || !rows.some((x) => x.key === r.key && lineOf(x) === at);
}

/** The name cell's background for its share of the price (Q-237 (a)): the price colour, the rest plain. */
export function priceBackground(w: number): string {
  const at = Math.max(0, Math.min(100, w)).toFixed(1);
  return `linear-gradient(to right, var(--price-fill) ${at}%, transparent ${at}%)`;
}

export function IngredientTable({
  rows,
  onSet,
  onRemove,
  onAdd,
  finding,
  aside,
  words,
}: {
  rows: IngredientRow[];
  /** A line taken off by the ones here, dim under the add tile: a tap puts it back (W-56). */
  aside?: { name: string; shown: string; label: string; onBack: () => void };
  /** An amount typed: a refusal in words, or null (nothing answered: it is saved). */
  onSet: (line: string, value: number) => Promise<string | null> | void;
  onRemove: (line: string) => void;
  /** No add tile without it: a read-only table (an entry on the timeline, his §199). */
  onAdd?: () => void;
  /**
   * The search the add tile opens, under it, in a small window that scrolls inside (his §180); a
   * tap on the tile again shuts it.
   */
  finding?: ReactNode;
  words: Words;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  // a touched or edited ingredient lights its pieces in the box's bars (A4)
  const light = usePartLight();
  const [at, setAt] = useState<string | null>(null);
  return (
    // one column for the scores down the table, a row without one keeping its icon (Q-184 (a))
    <div
      className={"k-itable" + (rows.some((r) => r.score) ? " voted" : "")}
      role="table"
    >
      {onAdd && (
        <button
          type="button"
          className="k-irow k-iadd"
          aria-expanded={!!finding}
          onClick={onAdd}
        >
          <Glyph of={{ ui: "add" }} decorative />
          <span>{words.add}</span>
        </button>
      )}
      {finding && <div className="k-findwin">{finding}</div>}
      {aside && (
        <button
          type="button"
          className="k-irow k-iadd k-iaside"
          aria-label={aside.label}
          onClick={aside.onBack}
        >
          <Glyph of={{ ui: "refresh" }} decorative />
          <span className="k-clip">{aside.name}</span>
          <span>{aside.shown}</span>
        </button>
      )}
      {rows.map((r) => {
        const line = lineOf(r);
        const lit = rowLit(r, rows, light?.lit, at);
        return (
          <Row
            key={line}
            r={r}
            editing={editing === line}
            lit={lit}
            priced={light?.lit === PRICE_LIT}
            onLight={() => {
              setAt(line);
              light?.set(lit ? null : r.key);
            }}
            onEdit={(on) => {
              setEditing((k) => (on ? line : k === line ? null : k));
              if (!on) return;
              setAt(line);
              light?.set(r.key);
            }}
            onSet={(v) => onSet(line, v)}
            onRemove={() => onRemove(line)}
            words={words}
          />
        );
      })}
    </div>
  );
}

function Row({
  r,
  editing,
  lit,
  priced,
  onLight,
  onEdit,
  onSet,
  onRemove,
  words,
}: {
  r: IngredientRow;
  editing: boolean;
  /** Its pieces lit in the box's bars (A4). */
  lit: boolean;
  /** The box's € tile on: its cell filled by its share of the price (Q-237 (a)). */
  priced: boolean;
  onLight: () => void;
  onEdit: (on: boolean) => void;
  onSet: (v: number) => Promise<string | null> | void;
  onRemove: () => void;
  words: Words;
}) {
  const [dx, setDx] = useState(0);
  // lit, its preps's factors go to the box's micro columns, open list or not (Q-334 A)
  const light = usePartLight();
  // another key on the same line (`line`): the light goes on with it, before it is painted
  const wasKey = useRef(r.key);
  useLayoutEffect(() => {
    const was = wasKey.current;
    wasKey.current = r.key;
    if (was !== r.key && light?.lit === was) light.set(r.key);
  }, [r.key, light]);
  const publish = light?.setFactors;
  const st = r.metaChoose?.stati;
  const sig = lit && st ? JSON.stringify(factorsBy(st.options, st.value)) : null;
  // the drawings of its preps on, first in its second line, open or shut (Q-414, his W-148)
  const marks = st
    ? st.options.filter((o) => st.value.includes(o.key)).map((o) => o.drawing)
    : [];
  useEffect(() => {
    if (!sig || !publish) return;
    publish({ of: r.key, by: JSON.parse(sig) });
    return () => publish(null);
  }, [sig, publish, r.key]);
  // what he just picked, on the line at once: its words and its voto (W-251)
  const [picked, setPicked] = useState<{ to: string; from: string } | null>(null);
  const own = r.metaChoose;
  const now =
    own && picked && picked.from === own.value
      ? own.options.find((o) => o.value === picked.to)
      : undefined;
  const meta = now?.label ?? r.meta;
  const score = now?.score ?? r.score;
  // its brand · confezione as one row under the whole line, open while the line is lit by a tap
  // on its name (Q-409 (c)); an amount typed lights it too, and opens nothing
  const [choosing, setChoosing] = useState(!!r.metaChoose?.open);
  const shut = useCallback(() => setChoosing(false), []);
  // a held whole is no one piece of the bars: it lights none, its choices follow its own tap
  const choices =
    !!r.metaChoose && choosing && (!!r.held || lit || !light || !!r.metaChoose.open);
  const inside = useInside(choices);
  // opened by his hand on a line at the end of a band that scrolls inside: the row comes into view
  const swipe = useRef<HTMLDivElement>(null);
  const byHand = useRef(false);
  useEffect(() => {
    if (!choices || !byHand.current) return;
    swipe.current?.nextElementSibling?.scrollIntoView?.({ block: "nearest" });
  }, [choices]);
  // where the finger landed, and the axis once it is clear: a scroll never moves the row (his §241 (b))
  const start = useRef<Drag | null>(null);
  useKeepPull(swipe, start);
  // the € tile on: its share of the price in the price colour
  const bg = priced && r.cost ? priceBackground(r.cost.w) : undefined;
  const door = r.held?.href ?? r.href;
  const openName = words.open ? words.open(r.name) : "Apri " + r.name;
  const style: CSSProperties = dx ? { transform: `translateX(${dx}px)` } : {};
  return (
    // the line and the rows under it, one thing (Q-411 A, his 5 Dec night: «un'espansione…
    // tramite il bordo»): open, the line's changing edge (R3) goes around them all
    <div
      className={"k-iriga" + (r.held ? " whole" : "") + (choices ? " choosing" : "")}
      role="presentation"
    >
      <div
        ref={swipe}
        className={"k-iswipe" + (lit ? " lit" : "") + (choices ? " choosing" : "")}
        role="row"
        onKeyDown={(e) => {
          if (e.key === "Escape") shut();
          // Del: what the slide to the left does (W-258)
          else lineKeys({ off: r.editable ? onRemove : undefined })(e);
        }}
        {...(r.editable ? { "aria-keyshortcuts": "Delete" } : {})}
      >
        {/* only while the line is off it: at rest it is words under words */}
        {r.editable && dx !== 0 && (
          <span className="k-iunder" aria-hidden="true">
            {words.remove}
          </span>
        )}
        <div
          className={"k-irow" + (r.held ? " held" : r.href ? " go" : "")}
          style={style}
          onPointerDown={(e) => {
            // a row's swipe is its own, one it has none of too: never the entry's around it, which
            // would take the whole entry off the day (his §261, W-56)
            if (editing) return;
            e.stopPropagation();
            if (r.editable) start.current = { x: e.clientX, y: e.clientY, axis: null };
          }}
          onPointerMove={(e) => {
            if (start.current) e.stopPropagation();
            const x = dragShift(start.current, e);
            if (x !== null) setDx(x);
          }}
          onPointerUp={(e) => {
            if (start.current) e.stopPropagation();
            if ((start.current?.dx ?? 0) <= -DRAG) onRemove();
            start.current = null;
            setDx(0);
          }}
          onPointerCancel={() => {
            start.current = null;
            setDx(0);
          }}
        >
          {r.held ? (
            <span role="cell">
              <button
                type="button"
                className="k-pick"
                {...(r.metaChoose
                  ? { "aria-expanded": choices }
                  : { "aria-label": openName })}
                onClick={() => {
                  if (!r.metaChoose) return r.held!.onOpen();
                  byHand.current = true;
                  setChoosing(!choices);
                }}
              >
                {(choices && r.held.open) || r.held.node}
              </button>
            </span>
          ) : (
            <span
              // a brand under the name, a second small line (Q-262 (a), rule 04): both read whole
              className={
                "k-iname" +
                (meta || marks.length > 0 ? " two" : "") +
                (r.metaChoose ? " k-editable" : "")
              }
              role="cell"
              aria-pressed={lit}
              {...(r.metaChoose ? { "aria-expanded": choices } : {})}
              onClick={() => {
                byHand.current = true;
                if (r.metaChoose) setChoosing(light ? !lit : !choosing);
                onLight();
              }}
              {...(bg ? { style: { background: bg } } : {})}
            >
              <span className="k-clip">{r.name}</span>
              {(meta || marks.length > 0) && (
                <span className="k-meta k-clip">
                  {marks.length > 0 && (
                    <span className="k-metadraw" aria-hidden>
                      {marks.map((d) => (
                        <Glyph key={d} of={{ stato: d }} size="xs" />
                      ))}
                    </span>
                  )}
                  {meta}
                </span>
              )}
            </span>
          )}
          {/* changed on a tap: the corner at rest, its own edge while typed (PAT-13 R3, R4) */}
          <span className={"k-iqty" + (r.editable ? " k-editable" : "")} role="cell">
            {r.editable ? (
              <MeasureNumber
                className="k-iamount"
                value={r.value}
                shown={r.amount}
                label={r.name}
                aria={words.edit(r.name)}
                digits={2}
                above
                grouped={inGrams(r.unit)}
                save={async (v) => (await onSet(v)) ?? null}
                tap
                onOpen={() => onEdit(true)}
                onDone={() => onEdit(false)}
              />
            ) : (
              <span className="k-iamount fixed">{r.amount}</span>
            )}
          </span>
          {score && !r.href && (
            <span className="k-ivoto" role="cell">
              <RowScore score={score} />
            </span>
          )}
          {r.href && (
            <a
              className="k-igo"
              role="cell"
              href={r.href}
              aria-label={
                openName + (score?.value != null ? ", voto " + score.value : "")
              }
            >
              {/* its food's score on the tile that opens it (Q-184 (a)): three columns kept at 320 */}
              {score ? (
                <RowScore score={score} />
              ) : (
                <Glyph of={{ place: "libreria" }} decorative />
              )}
            </a>
          )}
        </div>
      </div>
      {/* under the line, outside its swipe: the «Togli» underlay stays the row's height */}
      {choices && inside && r.metaChoose && (
        <inside.ChoiceList
          row
          label={r.metaChoose.label}
          value={r.metaChoose.value}
          options={r.metaChoose.options}
          save={r.metaChoose.save}
          {...(r.metaChoose.sorts ? { sorts: r.metaChoose.sorts } : {})}
          // its key: its preps light it, their factors in the box's micro columns (Q-334 A)
          {...(r.metaChoose.stati
            ? { stati: { ...r.metaChoose.stati, part: r.key } }
            : {})}
          {...(door ? { door: { href: door, label: openName } } : {})}
          onPick={(to) => setPicked({ to, from: r.metaChoose!.value })}
          onShut={shut}
        />
      )}
    </div>
  );
}
