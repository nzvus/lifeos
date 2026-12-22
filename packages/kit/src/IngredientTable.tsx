"use client";
/**
 * IngredientTable (his §172; PAT-13, PAT-103): a whole's parts as a table of two columns — the
 * names, and the amounts, which a tap turns into a field with its cursor (no −
 * +, the cell never widens); Enter or leaving saves, Esc puts it back. A row swiped left is taken
 * out. A line that is itself a whole (a pasto held by another, Q-630 (a)) is drawn by its caller —
 * the Library's own shut row — and its amount is «× k». The first row adds one. The kit knows no type (PAT-81): rows, words and callbacks.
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
import { ChoiceList, type ChoiceOption, type ChoiceSort } from "./ChoiceList";
import { factorsBy } from "./PrepTiles";
import { Glyph } from "./Glyph";
import { PRICE_LIT, usePartLight } from "./part-light";
import { dragShift, type Drag } from "./swipe-axis";

export type IngredientRow = {
  key: string;
  /**
   * The line itself, where `key` says what is on it and so changes with a pick (a saved meal's
   * food and brand): the same before and after, its row stays as it is, open and lit (Q-411).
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
    /** Already open (the gallery's held state). */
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
   */
  held?: { node: ReactNode; onOpen: () => void };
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
  words,
}: {
  rows: IngredientRow[];
  onSet: (key: string, value: number) => void;
  onRemove: (key: string) => void;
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
      {rows.map((r) => (
        <Row
          key={r.line ?? r.key}
          r={r}
          editing={editing === r.key}
          lit={light?.lit === r.key}
          priced={light?.lit === PRICE_LIT}
          onLight={() => light?.set(light.lit === r.key ? null : r.key)}
          onEdit={(on) => {
            setEditing(on ? r.key : null);
            if (on) light?.set(r.key);
          }}
          onSet={(v) => onSet(r.key, v)}
          onRemove={() => onRemove(r.key)}
          words={words}
        />
      ))}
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
  onSet: (v: number) => void;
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
  // its brand · confezione as one row under the whole line, open while the line is lit by a tap
  // on its name (Q-409 (c)); an amount typed lights it too, and opens nothing
  const [choosing, setChoosing] = useState(!!r.metaChoose?.open);
  const shut = useCallback(() => setChoosing(false), []);
  const choices = !!r.metaChoose && choosing && (lit || !light || !!r.metaChoose.open);
  // opened by his hand on a line at the end of a band that scrolls inside: the row comes into view
  const swipe = useRef<HTMLDivElement>(null);
  const byHand = useRef(false);
  useEffect(() => {
    if (!choices || !byHand.current) return;
    swipe.current?.nextElementSibling?.scrollIntoView?.({ block: "nearest" });
  }, [choices]);
  // where the finger landed, and the axis once it is clear: a scroll never moves the row (his §241 (b))
  const start = useRef<Drag | null>(null);
  const commit = (raw: string) => {
    onEdit(false);
    const v = Number(raw.replace(",", ".").trim());
    if (Number.isFinite(v) && v > 0 && v !== r.value) onSet(v);
  };
  // the € tile on: its share of the price in the price colour
  const bg = priced && r.cost ? priceBackground(r.cost.w) : undefined;
  const style: CSSProperties = dx ? { transform: `translateX(${dx}px)` } : {};
  return (
    // the line and the rows under it, one thing (Q-411 A, his 5 Dec night: «un'espansione…
    // tramite il bordo»): open, the line's changing edge (R3) goes around them all
    <div className={"k-iriga" + (choices ? " choosing" : "")} role="presentation">
      <div
        ref={swipe}
        className={"k-iswipe" + (lit ? " lit" : "") + (choices ? " choosing" : "")}
        role="row"
        onKeyDown={(e) => e.key === "Escape" && shut()}
      >
        {r.editable && (
          <span className="k-iunder" aria-hidden="true">
            {words.remove}
          </span>
        )}
        <div
          className={"k-irow" + (r.held ? " held" : r.href ? " go" : "")}
          style={style}
          onPointerDown={(e) => {
            if (r.editable && !editing) {
              start.current = { x: e.clientX, y: e.clientY, axis: null };
              // a row's swipe is its own: never the entry's around it (on the day, his §261)
              e.stopPropagation();
            }
          }}
          onPointerMove={(e) => {
            if (start.current) e.stopPropagation();
            const x = dragShift(start.current, e);
            if (x !== null) setDx(x);
          }}
          onPointerUp={(e) => {
            if (start.current) e.stopPropagation();
            if ((start.current?.dx ?? 0) < -72) onRemove();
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
                aria-label={words.open ? words.open(r.name) : "Apri " + r.name}
                onClick={r.held.onOpen}
              >
                {r.held.node}
              </button>
            </span>
          ) : (
            <span
              // a brand under the name, a second small line (Q-262 (a), rule 04): both read whole
              className={
                "k-iname" +
                (r.meta || marks.length > 0 ? " two" : "") +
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
              {(r.meta || marks.length > 0) && (
                <span className="k-meta k-clip">
                  {marks.length > 0 && (
                    <span className="k-metadraw" aria-hidden>
                      {marks.map((d) => (
                        <Glyph key={d} of={{ stato: d }} size="xs" />
                      ))}
                    </span>
                  )}
                  {r.meta}
                </span>
              )}
            </span>
          )}
          {/* changed on a tap: the corner at rest, its own edge while typed (PAT-13 R3, R4) */}
          <span className={"k-iqty" + (r.editable ? " k-editable" : "")} role="cell">
            {editing ? (
              <input
                className="k-iinput"
                type="text"
                inputMode="decimal"
                aria-label={words.edit(r.name)}
                defaultValue={String(r.value).replace(".", ",")}
                autoFocus
                // only the typing cursor, at the end (his §174: «la barretta di default»)
                onFocus={(e) => {
                  const n = e.currentTarget.value.length;
                  e.currentTarget.setSelectionRange(n, n);
                }}
                onBlur={(e) => commit(e.currentTarget.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commit(e.currentTarget.value);
                  if (e.key === "Escape") onEdit(false);
                }}
              />
            ) : r.editable ? (
              <button
                type="button"
                className="k-iamount"
                aria-label={words.edit(r.name)}
                onClick={() => onEdit(true)}
              >
                {r.amount}
              </button>
            ) : (
              <span className="k-iamount fixed">{r.amount}</span>
            )}
          </span>
          {r.score && !r.href && (
            <span className="k-ivoto" role="cell">
              <RowScore score={r.score} />
            </span>
          )}
          {r.href && (
            <a
              className="k-igo"
              role="cell"
              href={r.href}
              aria-label={
                (words.open ? words.open(r.name) : "Apri " + r.name) +
                (r.score?.value != null ? ", voto " + r.score.value : "")
              }
            >
              {/* its food's score on the tile that opens it (Q-184 (a)): three columns kept at 320 */}
              {r.score ? (
                <RowScore score={r.score} />
              ) : (
                <Glyph of={{ place: "libreria" }} decorative />
              )}
            </a>
          )}
        </div>
      </div>
      {/* under the line, outside its swipe: the «Togli» underlay stays the row's height */}
      {choices && r.metaChoose && (
        <ChoiceList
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
          onShut={shut}
        />
      )}
    </div>
  );
}
