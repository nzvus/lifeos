// PL-40, W-42: a planned row's ring — a blocco logged in place, any other row its own flow.
import { describe, expect, it } from "vitest";
import { tapPlanned } from "./plan-tap";

const DAY = "2026-12-23";

function tap(r: Partial<Parameters<typeof tapPlanned>[0]>) {
  const went: string[] = [];
  const picked: unknown[][] = [];
  const said: string[] = [];
  tapPlanned(
    { title: "Porridge", minute: 480, ...r },
    DAY,
    {
      pick: async (...a) => (picked.push(a), { id: "e1", undo: null }) as never,
      revert: async () => true,
    },
    (t) => said.push(t.text),
    null as never,
    (to) => went.push(to),
  );
  return { went, picked, said };
}

describe("a planned row's ring tapped", () => {
  it("a row with no blocco opens its flow by the app's move, no page load (DT-62)", () => {
    expect(tap({ href: "/cibo/pasto/1" })).toEqual({
      went: ["/cibo/pasto/1"],
      picked: [],
      said: [],
    });
    expect(tap({}).went).toEqual([]);
  });
  it("a blocco of a kind is logged in place, no move (W-42)", () => {
    const { went, picked } = tap({ block: { id: "b1", kind: "water" }, href: "/x" });
    expect(went).toEqual([]);
    expect(picked).toEqual([["kind:water", DAY, 480, "b1", { id: expect.any(String) }]]);
  });
  it("a coming day's row of a repeat writes nothing and says when it is ticked (PL-44)", () => {
    expect(tap({ block: { id: "b1", kind: "meal", repeats: true } })).toEqual({
      went: [],
      picked: [],
      said: ["«Porridge» si conferma quel giorno"],
    });
  });
});
