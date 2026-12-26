// «Finire l'allenamento?»: the muscles under 10 sets a week, two seen and «+N» for the rest (PAT-40).
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { FinishSheet } from "./FinishSheet";

const sheet = (n: number) =>
  renderToStaticMarkup(
    createElement(FinishSheet, {
      exercises: [],
      toAdd: Array.from({ length: n }, (_, i) => "muscolo " + i),
      routine: null,
      onSaveRoutine: async () => true,
      minutes: null,
      busy: false,
      onBack: () => {},
      onFinish: () => {},
    }),
  );

it("says how many muscles more are under 10 sets, and none when there are two", () => {
  const html = sheet(6);
  expect(html).toContain("muscolo 1<");
  expect(html).not.toContain("muscolo 2<");
  expect(html).toContain(">+4</button>");
  expect(sheet(2)).not.toContain("k-listnext");
});
