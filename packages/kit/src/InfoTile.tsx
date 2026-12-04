"use client";
/**
 * InfoTile (VIS-111, his §236: «every informational line is a tile»): a hint, a refusal, what a
 * search found — never bare text between tiles. `title`: its first words, stronger («Da
 * controllare»); `doubt`: outlined in the warning colour, a note on values that do not sit
 * together (FD-08, his §227). `why`: where the line comes from, a small «?» at its end (his
 * 30 Nov on a live sessione's «?»: «lo estenderei… il voto più basso e quindi tipo consigli»,
 * Q-121 (a); PAT-51). The kit knows no type (PAT-81): the words come from the caller.
 *
 * `explain`: an explained fact (a voto's criterion, later a gruppo, a nutrient, a stato; Q-235 (a),
 * Q-304 (a), W-51) — the look approved on the voto's picked criterion (W-41): its colour as a strip
 * on the left, the title on a line of its own with its `note` quieter, the text one line; a tap on
 * it shows the whole text and its source in place (rule 05; his 3 Dec: «se lo tocco ancora si
 * estende… fino a mostrare il testo completo»), a tap again folds it; the «?» a full-height strip
 * on the right, to its own part of «Come valutiamo». `explain.open`: shown whole from the start
 * (on «Come valutiamo» itself), with no fold.
 */
import { useState, type CSSProperties } from "react";
import { Glyph } from "./Glyph";

export type InfoTileData = {
  text: string;
  title?: string;
  doubt?: boolean;
  /** How it is judged: its page, and the link's name for a screen reader. */
  why?: { href: string; label: string };
  /** After the title, quieter: «· 12 su 20 · rispetto alla tua media». */
  note?: string;
  /** An explained fact: its colour, its source, shown whole from the start. */
  explain?: { tone?: string; source?: string; open?: boolean };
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
  why,
  explain,
}: InfoTileData & { explain: NonNullable<InfoTileData["explain"]> }) {
  const [whole, setWhole] = useState(!!explain.open);
  const said = (
    <>
      {title && (
        <span className="hd">
          {title}
          {note && <span> {note}</span>}
        </span>
      )}
      <span className="ln">{text}</span>
      {whole && explain.source && <span className="src">{explain.source}</span>}
    </>
  );
  return (
    <div
      className={"k-infotile explain" + (whole ? " whole" : "")}
      style={explain.tone ? ({ "--id": explain.tone } as CSSProperties) : undefined}
    >
      {explain.open ? (
        <div className="txt">{said}</div>
      ) : (
        <button
          type="button"
          className="txt"
          aria-expanded={whole}
          onClick={() => setWhole((w) => !w)}
        >
          {said}
        </button>
      )}
      {why && (
        <a className="k-chip k-infoq" href={why.href} aria-label={why.label}>
          ?
        </a>
      )}
    </div>
  );
}
