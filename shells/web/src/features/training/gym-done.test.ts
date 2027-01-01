// The page of a session over draws no «?» (Q-649 (a), W-273 (8)): its advice says what to do, and the
// door to «Come valutiamo» is by the voto of the session's box, on its day.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { GymDone } from "./GymDone";

const HOW = "/oggi/andamento/come-valutiamo?modello=session";
const cube = {
  parts: [],
  groups: [],
  sessions: [],
  words: { done: "fatto", plan: "previsto", last: "l'ultima volta", ton: "t" },
};

it("the advice is a line, and nothing on the page goes to «Come valutiamo»", () => {
  const html = renderToStaticMarkup(
    createElement(GymDone, {
      entry: {
        key: "s",
        fam: "train",
        title: "Pull",
        score: {
          value: 80,
          parts: [{ name: "recuperi", key: "rests", score: 0.5, weight: 0.4 }],
          missing: [],
          how: HOW,
        },
      },
      before: [],
      toAdd: [],
      minutes: 45,
      count: "1 di 1",
      cube,
      start: null,
      mark: null,
      onPick: () => {},
      onSet: () => {},
      error: null,
      main: { label: "Riprendi", onClick: () => {} },
      verbs: [],
      children: null,
    } as unknown as Parameters<typeof GymDone>[0]),
  );
  expect(html).toMatch(/<p class="k-infotile">(?:(?!<\/p>|<a ).)*tieni le pause/);
  expect(html).not.toContain(HOW);
});
