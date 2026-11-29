/**
 * InfoTile (VIS-111, his §236: «every informational line is a tile»): a hint, a refusal, what a
 * search found — never bare text between tiles. `title`: its first words, stronger («Da
 * controllare»); `doubt`: outlined in the warning colour, a note on values that do not sit
 * together (FD-08, his §227). `why`: where the line comes from, a small «?» at its end (his
 * 30 Nov on a live sessione's «?»: «lo estenderei… il voto più basso e quindi tipo consigli»,
 * Q-121 (a); PAT-51). The kit knows no type (PAT-81): the words come from the caller.
 */
import { Glyph } from "./Glyph";

export type InfoTileData = {
  text: string;
  title?: string;
  doubt?: boolean;
  /** How it is judged: its page, and the link's name for a screen reader. */
  why?: { href: string; label: string };
};

export function InfoTile({ text, title, doubt, why }: InfoTileData) {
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
