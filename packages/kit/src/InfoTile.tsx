/**
 * InfoTile (VIS-111, his §236: «every informational line is a tile»): a hint, a refusal, what a
 * search found — never bare text between tiles. `title`: its first words, stronger («Da
 * controllare»); `doubt`: outlined in the warning colour, a note on values that do not sit
 * together (FD-08, his §227). The kit knows no type (PAT-81): the words come from the caller.
 */
export type InfoTileData = { text: string; title?: string; doubt?: boolean };

export function InfoTile({ text, title, doubt }: InfoTileData) {
  return (
    <p
      className={"k-infotile" + (doubt ? " doubt" : "")}
      {...(doubt ? { role: "note" } : {})}
    >
      {title && <b>{title}</b>}
      {title ? ": " + text : text}
    </p>
  );
}
