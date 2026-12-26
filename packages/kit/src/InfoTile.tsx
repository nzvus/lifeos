"use client";
/**
 * InfoTile (VIS-111, his §236: «every informational line is a tile»): a hint, a refusal, what a
 * search found — never bare text between tiles. One shape for all (PAT-51; his 26 Dec «metti in
 * grassetto all'inizio senza andare a capo»): the name in bold, its `note` quieter, a colon, then
 * the text on the same line (`Run`, the one place it is written). `doubt`: outlined in the
 * warning colour, a note on values that do not sit together (FD-08, his §227). `why`: where the
 * line comes from, a small «?» at its end (his 30 Nov on a live session's «?»: «lo estenderei…
 * il voto più basso e quindi tipo consigli», Q-121 (a); PAT-51). The kit knows no type (PAT-81):
 * the words come from the caller.
 *
 * `explain`: an explained fact (a score's criterion, a group, a nutrient, a prep; Q-235 (a),
 * Q-304 (a), W-51), with its name — its colour as a strip on the left, two lines at most;
 * a tap on it shows the whole text and its source in place (rule 05; his 3 Dec: «se lo tocco
 * ancora si estende… fino a mostrare il testo completo»), a tap again folds it. No «?» (his
 * W-150: «completamente inutile»): its `why` is not drawn. Where a tap shows more it carries the
 * corner «a tap opens» (Q-462 (A)) in its colour; where it already shows all, none.
 * `explain.open`: whole from the start («Come valutiamo»); only there may the name be missing,
 * where the head right above says it (a slider's; rule 03).
 */
import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Glyph } from "./Glyph";
import { useShutOutside, type Shut } from "./shut-outside";
import { usePageWords, type PageWords } from "./about-words";
import { marked } from "./terms";

/** An explained fact: its colour, its source, shown whole from the start. */
type Explain = {
  tone?: string;
  source?: string;
  open?: boolean;
  /** Under the text, inside the same tile: a number's source (`ChoiceList` `inside`). */
  more?: ReactNode;
};

type Said = {
  text: string;
  /** The thing's name, first and in bold. */
  title?: string | undefined;
  /** Quieter, after the name: «· 12 su 20 · rispetto alla tua media»; a judged number in it
   * carries its VIS-21 mark and colour (Q-473 (C)). */
  note?: ReactNode;
};

export type InfoTileData = Omit<Said, "title"> & {
  doubt?: boolean;
  /** How it is judged: its page, and the link's name for a screen reader. */
  why?: { href: string; label: string };
  /** Opened by a tap or a hold: a tap outside it shuts it (Q-472 (b)). */
  shut?: Shut;
} & (
    | { title?: string; explain?: undefined }
    // an explained fact always says whose words they are (his 26 Dec)
    | { title: string; explain: Explain }
    // but where it stands whole under a head that says it
    | { title?: undefined; explain: Explain & { open: true } }
  );

export function InfoTile(d: InfoTileData) {
  return d.explain ? <Explained {...d} explain={d.explain} /> : <Plain {...d} />;
}

/** The one shape: «**name** · note: text», one run of words that breaks only where a line ends;
 * a choice with its words is one too (`ChoiceList`). */
export function Run({ title, note, text, terms }: Said & { terms?: PageWords["terms"] }) {
  return (
    <span className="ln">
      {title && <b className="nm">{title}</b>}
      {note && <span className="nt"> {note}</span>}
      {title && text ? ": " : ""}
      {terms ? marked(text, terms) : text}
    </span>
  );
}

/** A drawing alone in a tile of the same ground (`Unknown`, the gallery's states): no words. */
export function DrawnTile({ children, state }: { children: ReactNode; state?: string }) {
  return (
    <div className="k-infotile" data-state={state}>
      {children}
    </div>
  );
}

function Plain({ why, doubt, ...said }: InfoTileData) {
  return (
    <p
      className={"k-infotile" + (doubt ? " doubt" : "")}
      {...(doubt ? { role: "note" } : {})}
    >
      <Run {...said} />
      {why && (
        <a className="k-infowhy" href={why.href} aria-label={why.label}>
          <Glyph of={{ ui: "why" }} size="s" decorative />
        </a>
      )}
    </p>
  );
}

function Explained({
  text,
  title,
  note,
  explain,
  shut,
}: Said & { explain: Explain; shut?: Shut }) {
  const tile = useRef<HTMLDivElement>(null);
  useShutOutside(tile, shut);
  const { terms } = usePageWords();
  const [whole, setWhole] = useState(!!explain.open);
  // does a tap show more: a source, or words the two lines cut
  const txt = useRef<HTMLButtonElement>(null);
  const [more, setMore] = useState(!explain.open && !!explain.source);
  useLayoutEffect(() => {
    const t = txt.current;
    if (!t || whole) return;
    const cut = (e: Element | null) =>
      !!e && (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1);
    const look = () => setMore(!!explain.source || cut(t.querySelector(".ln")));
    look();
    const watch = new ResizeObserver(look);
    watch.observe(t);
    return () => watch.disconnect();
  }, [whole, text, title, note, explain.source]);
  const said = (
    <>
      <Run title={title} note={note} text={text} terms={terms} />
      {whole && explain.source && <span className="src">{explain.source}</span>}
    </>
  );
  return (
    <div
      ref={tile}
      className={
        "k-infotile explain" +
        (whole ? " whole" : "") +
        (explain.more ? " holds" : more ? " k-opens" : "")
      }
      style={explain.tone ? ({ "--id": explain.tone } as CSSProperties) : undefined}
    >
      {explain.open ? (
        <div className="txt">{said}</div>
      ) : (
        <button
          ref={txt}
          type="button"
          className={"txt" + (explain.more && more ? " k-opens" : "")}
          aria-expanded={whole}
          onClick={() => setWhole((w) => !w)}
        >
          {said}
        </button>
      )}
      {explain.more}
    </div>
  );
}
