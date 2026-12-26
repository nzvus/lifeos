"use client";
/**
 * About — what a thing is and what it changes, shown in place on a tap of its tile (Q-304 (a),
 * Q-316 (a); change 2026-12-04-stato §4, task 6). The words are the app's (PAT-81: the kit knows
 * no type), given once to the whole page by `AboutWords`, keyed `<family>:<key>` («group:meat»,
 * «nutrient:protein»); a piece asks for its key. One look: the explained fact's tile (`InfoTile`
 * `explain`, W-51) — shut, its name in bold and two lines; tapped, the whole text and its source.
 */
import { useEffect, useState, type ReactNode } from "react";
import { Held, holdWords, usePageWords } from "./about-words";
import { InfoTile } from "./InfoTile";
import type { Shut } from "./shut-outside";
import { WORDS } from "./words";
import type { Term } from "./terms";

/** `how`: where it is judged, the «?» at the tile's right end (W-116, InfoTile `why`). */
/** `name`: the thing's own, said first in bold where the caller gives no `title`. */
export type AboutText = {
  name?: string;
  what: string;
  touches: string;
  source?: string;
  how?: string;
};

const NO_TERMS: Readonly<Record<string, Term>> = {};

export function AboutWords({
  words,
  terms = NO_TERMS,
  children,
}: {
  words: Readonly<Record<string, AboutText>>;
  terms?: Readonly<Record<string, Term>>;
  children: ReactNode;
}) {
  const [held] = useState(() => holdWords({ words, terms }));
  useEffect(() => held.set({ words, terms }), [held, words, terms]);
  return <Held.Provider value={held}>{children}</Held.Provider>;
}

/** The text of `<family>:<key>`, if the app gave one. */
export function useAbout(of: string | undefined): AboutText | undefined {
  const { words } = usePageWords();
  return of ? words[of] : undefined;
}

/** The texts of one family («pattern»): each key's, if the app gave one (a row of choices, Q-507 (C)). */
export function useAboutFamily(family: string | undefined) {
  const { words } = usePageWords();
  return (key: string): AboutText | undefined =>
    family && key ? words[family + ":" + key] : undefined;
}

/** A thing's «cos'è · cosa tocca» as the explained fact's tile; nothing when it has no text. */
export function AboutTile({
  of,
  title,
  tone,
  shut,
  whole = false,
  open = false,
  note,
  more,
}: {
  /** Quieter, after its name: where its number comes from. */
  note?: string | undefined;
  /** Under its text, inside the tile (InfoTile `explain.more`). */
  more?: ReactNode;
  /** Whole from the start: inside the tile that grew to show it (`useGrown`). */
  open?: boolean;
  /** Its numbers are not per 100 g here (a meal, a day, a food typed whole): not said (W-56). */
  whole?: boolean;
  /** A tap outside it shuts it (Q-472 (b)): the caller's state, and the row its key stands in. */
  shut?: Shut;
  of: string;
  /** None: the name its words carry (a nutrient's, «Vitamina C»). */
  title?: string;
  tone?: string;
}) {
  const a = useAbout(of);
  if (!a) return null;
  const name = title ?? a.name ?? "";
  return (
    <InfoTile
      key={of}
      title={name}
      {...(note ? { note } : {})}
      text={
        (whole ? a.what.replace(WORDS.per100, "") : a.what) +
        " " +
        WORDS.touches +
        ": " +
        a.touches
      }
      explain={{
        ...(tone ? { tone } : {}),
        ...(a.source ? { source: a.source } : {}),
        ...(open ? { open } : {}),
        ...(more ? { more } : {}),
      }}
      {...(shut ? { shut } : {})}
      // every info tile ends with its «?» (W-116; W-41's look): to where it is judged
      {...(a.how ? { why: { href: a.how, label: WORDS.how + ": " + name } } : {})}
    />
  );
}
