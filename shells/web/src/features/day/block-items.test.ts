import { describe, expect, it } from "vitest";
import type { PlannedBlock } from "@lifeos/core/plans";
import { blockItems } from "./block-items";

const row = (kind: string, itemId: string, catalog: string) =>
  blockItems({
    day: "2026-12-05",
    planned: [
      {
        key: "step:c1",
        block: null,
        step: { cycleId: "c1", label: "Cena" },
        itemId,
        kind,
        minute: 20 * 60,
        part: null,
        durationMin: null,
      } satisfies PlannedBlock,
    ],
    items: new Map([[itemId, { name: "Porridge", catalog, kind, live: true }]]),
    nowMinute: null,
    familyOf: () => "food",
    kindName: (k) => k,
    objectOf: (c, id) => ({ fam: "food", href: "/cibo/" + c + "/" + id }),
  })[0]!;

describe("blockItems (PL-40)", () => {
  it("a Piano pasto opens its pasto salvato's page, not the old form (Q-284 (a))", () => {
    expect(row("meal", "r1", "recipe").href).toBe("/cibo/recipe/r1");
  });
  it("a scheda still opens the gym", () => {
    expect(row("session", "s1", "routine").href).toBe("/palestra");
  });
  it("a blocco of a kind logs in place: its id, no page (W-42, Q-178 (a))", () => {
    const [r] = blockItems({
      day: "2026-12-05",
      planned: [
        {
          key: "block:b1",
          block: {
            id: "b1",
            name: "Studio",
            area: "Mente",
            items: [],
            kind: "activity",
            defaults: { category: "study" },
            when: { kind: "time", atMin: 9 * 60 },
            durationMin: 60,
            recurrence: { type: "daily" },
          } as unknown as NonNullable<PlannedBlock["block"]>,
          step: null,
          itemId: null,
          kind: "activity",
          minute: 9 * 60,
          part: null,
          durationMin: 60,
        },
      ],
      items: new Map(),
      nowMinute: null,
      familyOf: () => "habit",
      kindName: (k) => k,
      objectOf: () => null,
    });
    expect(r!.block).toEqual({ id: "b1", kind: "activity" });
    expect(r!.href).toBeUndefined();
  });
});
