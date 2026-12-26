// «Finire l'allenamento?»: the muscles under 10 sets a week as the card's rows, two seen and «+N»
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
const sheet = (weeks: number[], done: number[] = []) =>
  renderToStaticMarkup(
    createElement(FinishSheet, {
      exercises: done.map((n) => ({
        done: Array.from({ length: n }, () => ({ warmup: false })),
      })) as unknown as GymExercise[],
      cube: { parts: done.map((_, i) => part(i)) } as unknown as CubeData,
      week: weeks.map((sets, i) => ({
        name: "muscolo " + i,
        sets,
        band: [10, 20] as [number, number],
      })),
      onPick: () => {},
      routine: null,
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
    /k-blockrow.*Settimana.*>\+4<\/button><\/div><div class="k-bandrows"/,
  );
  expect(html).not.toContain("<li");
  expect(sheet([1, 2])).not.toContain("k-listnext");
  expect(sheet([10, 12])).not.toContain("Settimana");
});

it("the exercises with no set are the gym's chips, off, by their whole names", () => {
  const html = sheet([], [2, 0, 0]);
  expect(html.match(/class="k-livechip mu-chest off"/g)).toHaveLength(2);
  expect(html).not.toContain("Esercizio 0");
  expect(html).toContain(">Esercizio 1<");
  expect(html).not.toContain("Esercizio 1, Esercizio 2");
  expect(sheet([], [1])).not.toContain("k-livechip");
});
