import { describe, expect, it } from "vitest";
import { REGISTRY } from "@lifeos/core/engines/judgements";
import { modelPage } from "@/features/progress/models";
import { criterionNote, OWN_NOTE, OWN_NUMBERS, whyOf } from "./judgements";

describe("a criterion's colour is its place in its model (PAT-51, VIS-113; Q-318 (a))", () => {
  it("every criterion of every model carries its index in the model", () => {
    for (const m of REGISTRY)
      m.parts.forEach((p, i) => expect(criterionNote(m.id, p.key).place).toBe(i));
  });
  it("an unknown criterion has no place: the voto falls back to its row", () => {
    expect(criterionNote("food", "nope").place).toBeUndefined();
  });
});

describe("whose numbers a criterion stands on is said where it is explained (W-162, MOD-43)", () => {
  it("«dell’app*» on each criterion with the app's own numbers, on no other, in the open voto and on «Come valutiamo» alike", () => {
    for (const m of REGISTRY) {
      const page = modelPage(m);
      m.parts.forEach((p, i) => {
        const why = criterionNote(m.id, p.key).why!;
        expect(why.includes(OWN_NUMBERS), m.id + "." + p.key).toBe(!!p.own);
        expect(page.parts[i]!.why).toBe(why);
      });
      expect(page.sources.includes(OWN_NOTE), m.id).toBe(m.parts.some((p) => p.own));
    }
  });
  it("a moment's own words say it too: a meal before a session is read on the same numbers", () => {
    expect(whyOf("food", "satiety", "Un pasto leggero.")).toBe(
      "Un pasto leggero. " + OWN_NUMBERS,
    );
    expect(whyOf("food", "limits", "Meno è meglio.")).toBe("Meno è meglio.");
  });
  it("a criterion left on his usual says why: no source gives a number (Q-632 (a), Q-446 (a))", () => {
    for (const [m, k] of [
      ["food", "portion"],
      ["food", "value"],
      ["sleep", "regularity"],
    ] as const)
      expect(whyOf(m, k), k).toContain("Nessuna fonte");
  });
});
