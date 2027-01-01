// «Finire l'allenamento?»: what was done and the scheda in tiles, no line of text; the muscles under 10 sets a week as the card's rows, two seen and «+N»
// for the rest (PAT-40); the exercises with no set as the gym's chips, left out (VIS-111).
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import type { CubeData } from "@lifeos/kit";
import { FinishSheet } from "./FinishSheet";
import type { GymExercise } from "./Gym";

const part = (n: number) => ({
  key: "e" + n + ":" + n,
  name: "Esercizio " + n,
  groups: ["petto"],
  hue: "chest",
  sets: [],
  plan: [{ work: 0, label: "" }],
  last: [],
  over: [],
});
const sheet = (weeks: number[], done: number[] = [], routine?: string, warm = 0) =>
  renderToStaticMarkup(
    createElement(FinishSheet, {
      exercises: done.map((n, i) => ({
        done: Array.from({ length: n }, (_, k) => ({ warmup: i === 0 && k < warm })),
      })) as unknown as GymExercise[],
      cube: { parts: done.map((_, i) => part(i)) } as unknown as CubeData,
      week: weeks.map((sets, i) => ({
        name: "muscolo " + i,
        sets,
        band: [10, 20] as [number, number],
      })),
      onPick: () => {},
      routine: routine ? { name: routine } : null,
      onSaveRoutine: async () => true,
      minutes: null,
      busy: false,
      onBack: () => {},
      onFinish: () => {},
    }),
  );

it("the week's muscles under 10 sets are the card's rows, the rest behind the head's «+N»", () => {
  const html = sheet([1, 2, 3, 4, 5, 9, 10, 21]);
  expect(html.match(/class="row"/g)).toHaveLength(2);
  expect(html).toContain("muscolo 1<");
  expect(html).not.toContain("muscolo 2<");
  // beside the head, never a bar under the rows; ten and more are not under the band
  expect(html).toMatch(
    /k-blockrow.*Muscoli.*>\+4<\/button><\/div><button[^>]* k-bandrows"/s,
  );
  // the head says what the rows are, their numbers and the band they are held against
  expect(html).toMatch(/>Muscoli<\/span><span class="u">serie 10–20\nin 7 giorni</);
  expect(html).not.toContain("<li");
  expect(sheet([1, 2])).not.toContain("k-listnext");
  expect(sheet([10, 12])).not.toContain("Muscoli");
});

it("the exercises with no set are the gym's chips, off, by their whole names", () => {
  const html = sheet([], [2, 0, 0]);
  expect(html.match(/class="k-livechip mu-chest off"/g)).toHaveLength(2);
  expect(html).not.toContain("Esercizio 0");
  // said once, with how many
  expect(html).toMatch(/>Saltati<\/span><span class="u">2</);
  expect(html).toContain(">Esercizio 1<");
  expect(html).not.toContain("Esercizio 1, Esercizio 2");
  expect(sheet([], [1])).not.toContain("k-livechip");
});

it("what was done is facts, warm-ups only when there are some (VIS-111)", () => {
  const facts = (html: string) =>
    [...html.matchAll(/k-factlabel">([^<]*)<\/span><span class="k-factv">([^<]*)</g)].map(
      (m) => m[1] + " " + m[2],
    );
  expect(facts(sheet([], [3, 2, 0]))).toEqual(["serie 5", "esercizi 2"]);
  expect(facts(sheet([], [3, 2, 0], undefined, 2))).toEqual([
    "serie 3",
    "esercizi 2",
    "riscaldamento 2",
  ]);
  expect(facts(sheet([], [0, 0]))).toEqual(["serie 0", "esercizi 0"]);
  expect(sheet([1, 2, 3], [3, 0], "Pull")).not.toMatch(/<p[ >]/);
});

it("the scheda today differs from: its name and its key in one row, over the lists (VIS-110)", () => {
  const html = sheet([1, 2, 3], [3, 0], "Pull");
  expect(html).toMatch(/k-blockrow.*Pull.*<button[^>]*>Aggiorna con oggi</);
  expect(html.indexOf("Aggiorna con oggi<")).toBeLessThan(html.indexOf("Saltati<"));
  expect(sheet([1], [3])).not.toContain("Aggiorna");
});

it("nothing done: nothing of today to update the scheda from, so neither its key nor its name", () => {
  const html = sheet([1, 2, 3], [0, 0], "Pull");
  expect(html).not.toContain("Aggiorna");
  expect(html).not.toContain("Pull");
  // a warm-up is something done
  expect(sheet([], [1, 0], "Pull", 1)).toContain("Aggiorna con oggi<");
});
