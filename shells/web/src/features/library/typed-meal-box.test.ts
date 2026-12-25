// W-56 (FD-92): a typed pasto open in the Elenco has the two keys an ingrediente has there, so its
// kinds can be typed, though no pasto holds it.
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { food } from "@/i18n/food";
import { Library } from "./Library";
import type { LibraryRow, MealInBox } from "./library";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
}));

const W = food.brands.halves;
const typed = (usedIn: NonNullable<MealInBox["usedIn"]>): LibraryRow => ({
  key: "recipe:m",
  name: "Panino",
  sub: "",
  uses: 1,
  values: { kcal: 500, fibre: 6 },
  obj: { type: "recipe", id: "m", typeName: "Pasto", verbs: [], newHref: "" },
  meal: {
    id: "m",
    estimate: true,
    data: { macros: [], limits: [] },
    details: { stats: [], lines: [], foot: "" } as unknown as MealInBox["details"],
    parts: [],
    usedIn,
  },
});
const drawn = (r: LibraryRow) =>
  renderToStaticMarkup(
    createElement(Library, {
      foods: [],
      meals: [r],
      exercises: [],
      view: "meals",
      find: r.name,
      server: {} as ComponentProps<typeof Library>["server"],
    }),
  );
const keys = (html: string) =>
  [...html.matchAll(/<button[^>]*k-xorhalf[^>]*>([^<]*)</g)].map((m) => m[1]);

it("a typed pasto in the Elenco has «Nutrienti» and «Usato in», held by a pasto or by none", () => {
  const held = [{ key: "recipe:x", name: "Cena", quantity: 1, href: "/x" }];
  expect(keys(drawn(typed(held)))).toEqual([W.made, W.parts]);
  expect(keys(drawn(typed([])))).toEqual([W.made, W.parts]);
});
