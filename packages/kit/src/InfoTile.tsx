"use client";
/**
 * InfoTile (VIS-111, his §236: «every informational line is a tile»): a hint, a refusal, what a
 * search found — never bare text between tiles. `title`: its first words, stronger («Da
 * controllare»); `doubt`: outlined in the warning colour, a note on values that do not sit
 * together (FD-08, his §227). `why`: where the line comes from, a small «?» at its end (his
 * 30 Nov on a live session's «?»: «lo estenderei… il voto più basso e quindi tipo consigli»,
 * Q-121 (a); PAT-51). The kit knows no type (PAT-81): the words come from the caller.
 *
 * `explain`: an explained fact (a score's criterion, later a group, a nutrient, a prep; Q-235 (a),
 * Q-304 (a), W-51) — the look approved on the score's picked criterion (W-41): its colour as a strip
 * on the left, the title on a line of its own with its `note` quieter, the text two lines (Q-471
 * (A); his W-131 «il design dei consigli è rotto»); a tap on it shows the whole text and its
 * source in place (rule 05; his 3 Dec: «se lo tocco ancora si estende… fino a mostrare il testo
 * completo»), a tap again folds it. No «?» (his W-150: «completamente inutile»): its `why` is not
 * drawn. Where a tap shows more it carries the corner «a tap opens» (Q-462 (A)) in its colour;
 * where it already shows all, none. `explain.open`: whole from the start («Come valutiamo»).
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
import { usePageWords } from "./about-words";
import { marked } from "./terms";

export type InfoTileData = {
  text: string;
  title?: string;
  doubt?: boolean;
  /** How it is judged: its page, and the link's name for a screen reader. */
  why?: { href: string; label: string };
  /** After the title, quieter: «· 12 su 20 · rispetto alla tua media»; a judged number in it
   * carries its VIS-21 mark and colour (Q-473 (C)). */
  note?: ReactNode;
  /** An explained fact: its colour, its source, shown whole from the start. */
  explain?: { tone?: string; source?: string; open?: boolean };
  /** Opened by a tap or a hold: a tap outside it shuts it (Q-472 (b)). */
  shut?: Shut;
};

export function InfoTile(d: InfoTileData) {
  return d.explain ? <Explained {...d} explain={d.explain} /> : <Plain {...d} />;
}

function Plain({ text, title, doubt, why }: InfoTileData) {
  // a title and its text are one run of words: apart, a long line broke as two columns
  const said = title ? (
    <span>
      <b>{title}</b>
      {": " + text}
    </span>
  ) : why ? (
    <span>{text}</span>
  ) : (
    text
  );
  return (
    <p
      className={"k-infotile" + (doubt ? " doubt" : "")}
      {...(doubt ? { role: "note" } : {})}
    >
      {said}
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
}: InfoTileData & { explain: NonNullable<InfoTileData["explain"]> }) {
  const tile = useRef<HTMLDivElement>(null);
  useShutOutside(tile, shut);
  const { terms } = usePageWords();
  const [whole, setWhole] = useState(!!explain.open);
  // does a tap show more: a source, or words the two lines or the title's line cut
  const txt = useRef<HTMLButtonElement>(null);
  const [more, setMore] = useState(!explain.open && !!explain.source);
  useLayoutEffect(() => {
    const t = txt.current;
    if (!t || whole) return;
    const cut = (e: Element | null) =>
      !!e && (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1);
    const look = () =>
      setMore(
        !!explain.source || cut(t.querySelector(".ln")) || cut(t.querySelector(".hd")),
      );
    look();
    const watch = new ResizeObserver(look);
    watch.observe(t);
    return () => watch.disconnect();
  }, [whole, text, title, note, explain.source]);
  const said = (
    <>
      {title && (
        <span className="hd">
          {title}
          {note && <span> {note}</span>}
        </span>
      )}
      <span className="ln">{marked(text, terms)}</span>
      {whole && explain.source && <span className="src">{explain.source}</span>}
    </>
  );
  return (
    <div
      ref={tile}
      className={
        "k-infotile explain" + (whole ? " whole" : "") + (more ? " k-opens" : "")
      }
      style={explain.tone ? ({ "--id": explain.tone } as CSSProperties) : undefined}
    >
      {explain.open ? (
        <div className="txt">{said}</div>
      ) : (
        <button
          ref={txt}
          type="button"
          className="txt"
          aria-expanded={whole}
          onClick={() => setWhole((w) => !w)}
        >
          {said}
        </button>
      )}
    </div>
  );
}
