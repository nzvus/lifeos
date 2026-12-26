"use client";
/**
 * GrownPart — what a grown tile shows (PAT-13; front-map `kinds.md` 9, the user's 26 Dec, way B:
 * «non mi piace nemmeno il testo libero», «mi sta bene che venga unito tutta l'area»): one area
 * with the tile above it, and inside it only tiles. A dark one is read (`ReadTile`), a light one is
 * touched, the chosen one is ink (`ChoiceList` `inside`). A tile takes the width of its words: two
 * short ones share a line, a long one has its own; a line is always full (rule 04).
 */
import type { ReactNode } from "react";
import { useAbout } from "./About";
import { usePageWords } from "./about-words";
import { afterName } from "./after-name";
import { ChoiceList } from "./ChoiceList";
import type { Grown } from "./grown";
import { sourceWord, type NumberSource } from "./number-source";
import { marked } from "./terms";
import { WORDS } from "./words";

export function GrownPart({
  grown,
  label,
  children,
}: {
  /** The tile it hangs from; none: an area of its own (a measure's, in the half «Nutrienti»). */
  grown?: Grown;
  label: string;
  children: ReactNode;
}) {
  return (
    <div
      className={"k-grownpart" + (grown ? "" : " alone")}
      role="group"
      aria-label={label}
      {...grown?.part}
    >
      {children}
    </div>
  );
}

/** One thing to read: its name in bold, then what it says on the same line (`kinds.md` 4). */
export function ReadTile({ name, children }: { name: string; children: ReactNode }) {
  return (
    <span className="k-readtile">
      <b>{name}</b> {children}
    </span>
  );
}

/** A thing's «cos'è» as tiles: each half of it, what it counts in, whose words they are. */
export function AboutTiles({
  of,
  title,
  whole = false,
}: {
  of: string;
  /** None: the name its words carry. */
  title?: string;
  /** Its numbers are not per 100 g here: not said (W-56). */
  whole?: boolean;
}) {
  const a = useAbout(of);
  const { terms } = usePageWords();
  if (!a) return null;
  const what = whole ? a.what.replace(WORDS.per100, "") : a.what;
  const says: readonly (readonly [name: string, text: string])[] = [
    ...(a.says ?? [[title ?? a.name ?? "", what] as const]),
    [WORDS.touches.toLowerCase(), a.touches],
  ];
  return (
    <>
      {says
        .filter(([, text]) => text)
        .map(([name, text]) => (
          <ReadTile key={name} name={name}>
            {marked(afterName(text), terms)}
          </ReadTile>
        ))}
      {/* a source is a title: written as it is */}
      {a.source && <ReadTile name={WORDS.aboutSource}>{a.source}</ReadTile>}
    </>
  );
}

/** Where a number comes from: its word where neither its head nor a choice says it, its choices. */
export function SourceTiles({
  from,
  headSays = false,
  onShut,
}: {
  from: NumberSource | undefined;
  headSays?: boolean;
  onShut: () => void;
}) {
  const word = headSays ? undefined : sourceWord(from);
  return (
    <>
      {word && <ReadTile name={WORDS.numberFrom}>{word}</ReadTile>}
      {from?.choose && <ChoiceList inside {...from.choose} onShut={onShut} />}
    </>
  );
}
