/**
 * The add's things with their scores apart (DT-62; W-183, W-185): a session moves the day's targets
 * (BD-31), so the numbers of about half the foods' scores change, never their words. The things go
 * with no score, each criterion's words once for all the things, and each score as its numbers:
 * a changed score costs its numbers alone. Joined on the phone. Pure.
 */
import type { BoxEntry } from "@lifeos/kit";
import type { AddThing } from "./things-view";

type Score = NonNullable<BoxEntry["score"]>;
type Part = Score["parts"][number];
/** What a score says without its numbers: a criterion's words, or the score's own. */
export type VoteWords = Omit<Part, "score"> | Omit<Score, "value" | "parts">;
/** A thing's key, its value, its score's words, then each criterion's words and number. */
export type Vote = readonly [
  key: string,
  value: number | null,
  words: number,
  ...parts: (readonly [words: number, score: number])[],
];

export type Apart = { things: AddThing[]; words: VoteWords[]; votes: Vote[] };

export function apart(things: readonly AddThing[]): Apart {
  // the words in the order of their text, so the same words have the same place at every answer
  const texts = new Map<string, VoteWords>();
  const note = (w: VoteWords) => {
    const text = JSON.stringify(w);
    if (!texts.has(text)) texts.set(text, w);
    return text;
  };
  const judged = things.flatMap((t) => {
    if (!t.entry.score) return [];
    const { value, parts, ...own } = t.entry.score;
    return [
      {
        key: t.key,
        value,
        own: note(own),
        parts: parts.map(({ score, ...w }) => ({ w: note(w), score })),
      },
    ];
  });
  const order = [...texts.keys()].sort();
  const place = new Map(order.map((text, i) => [text, i]));
  return {
    things: things.map((t) => {
      if (!t.entry.score) return t;
      const { score: _apart, ...entry } = t.entry;
      return { ...t, entry };
    }),
    words: order.map((text) => texts.get(text)!),
    votes: judged.map((j) => [
      j.key,
      j.value,
      place.get(j.own)!,
      ...j.parts.map((p) => [place.get(p.w)!, p.score] as const),
    ]),
  };
}

/** The things as they were before `apart`. */
export function whole(
  things: readonly AddThing[],
  words: readonly VoteWords[],
  votes: readonly Vote[],
): readonly AddThing[] {
  if (votes.length === 0) return things;
  const by = new Map(votes.map((v) => [v[0], v]));
  return things.map((t) => {
    const vote = by.get(t.key);
    if (!vote) return t;
    const [, value, own, ...parts] = vote;
    const score = {
      ...words[own],
      value,
      parts: parts.map(([w, n]) => ({ ...words[w], score: n })),
    } as Score;
    return { ...t, entry: { ...t.entry, score } };
  });
}
