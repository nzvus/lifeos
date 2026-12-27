import { describe, expect, it } from "vitest";
import { F } from "@lifeos/kit";
import type { PlannedBlock } from "@lifeos/core/plans";
import { blockItems } from "./block-items";

const boundaryMin = 240;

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
    boundaryMin,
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
      boundaryMin,
      items: new Map(),
      nowMinute: null,
      familyOf: () => "habit",
      kindName: (k) => k,
      objectOf: () => null,
    });
    expect(r!.block).toEqual({ id: "b1", kind: "activity" });
    expect(r!.href).toBeUndefined();
  });
  it("how long it lasts is said as the day says a night's length, never «485 min»", () => {
    const night = {
      ...{
        id: "n",
        name: "Sonno",
        area: "Corpo",
        items: [],
        kind: "sleep",
        defaults: {},
      },
      ...{ when: { kind: "time", atMin: 420 }, durationMin: 485 },
      ...{ recurrence: { type: "daily" }, from: "2026-12-04" },
    } as unknown as NonNullable<PlannedBlock["block"]>;
    const [r] = blockItems({
      day: "2026-12-05",
      planned: [
        {
          ...{ key: "block:n", block: night, step: null, itemId: null, kind: "sleep" },
          ...{ minute: 420, part: null, durationMin: 485 },
        },
      ],
      ...{ boundaryMin, items: new Map(), nowMinute: null },
      ...{
        familyOf: () => "sleep" as const,
        kindName: () => "Sonno",
        objectOf: () => null,
      },
    });
    expect(r!.meta).toBe(F.hm(485));
  });

  it("a blocco with a number in its name is drawn by its thing's, not by the number", () => {
    const of = (name: string, title: string | undefined, itemId: string | null) =>
      blockItems({
        day: "2026-12-05",
        planned: [
          {
            ...{ key: "block:b1", step: null, itemId, part: null, minute: 600 },
            ...{ kind: itemId ? "session" : "meal", durationMin: null },
            block: {
              ...{ id: "b1", name, title, items: [], kind: itemId ? null : "meal" },
              ...{ defaults: {}, when: { kind: "time", atMin: 600 } },
            } as unknown as NonNullable<PlannedBlock["block"]>,
          },
        ],
        items: new Map([
          ["r", { name: "Gambe", catalog: "routine", kind: "session", live: true }],
        ]),
        ...{ boundaryMin, nowMinute: null },
        ...{ familyOf: () => "food", kindName: () => "Pasto", objectOf: () => null },
      })[0]!;
    expect(of("Mela 2", "Mela", null).title).toBe("Mela");
    expect(of("Merenda", undefined, null).title).toBe("Merenda");
    expect(of("Gambe 2", "Gambe", "r")).toMatchObject({ title: "Gambe", meta: "" });
  });

  it("a kind alone that comes back is ticked on its day, its name said once (W-283)", () => {
    const of = (from: string | null) =>
      blockItems({
        day: "2026-12-05",
        planned: [
          {
            ...{ key: "block:b1", step: null, itemId: null, part: null, minute: 600 },
            ...{ kind: "water", durationMin: null },
            block: {
              ...{ id: "b1", name: "Acqua", items: [], kind: "water", from },
              ...{ defaults: {}, when: { kind: "time", atMin: 600 } },
            } as unknown as NonNullable<PlannedBlock["block"]>,
          },
        ],
        ...{ boundaryMin, items: new Map(), nowMinute: null },
        ...{ familyOf: () => "drink", kindName: () => "Acqua", objectOf: () => null },
      })[0]!;
    expect(of("2026-12-01")).toMatchObject({
      ...{ title: "Acqua", meta: "", comesBack: true },
      block: { id: "b1", kind: "water", repeats: true },
    });
    expect(of(null).block).toEqual({ id: "b1", kind: "water" });
  });

  it("a clock time before the day's boundary stands in the day's night, still ahead of now", () => {
    const at = (atMin: number, nowMinute: number | null) =>
      blockItems({
        day: "2026-12-05",
        planned: [
          {
            ...{ key: "block:b1", step: null, itemId: null, kind: "snack", part: null },
            block: {
              ...{ id: "b1", name: "Mela", items: [], kind: "snack", defaults: {} },
              when: { kind: "time", atMin },
            } as unknown as NonNullable<PlannedBlock["block"]>,
            ...{ minute: atMin, durationMin: null },
          },
        ],
        ...{ boundaryMin, items: new Map(), nowMinute },
        ...{ familyOf: () => "food", kindName: (k) => k, objectOf: () => null },
      }).map((r) => r.minute);
    expect([0, 90, 235, 240, 600].map((m) => at(m, null))).toEqual([
      ...[[1440], [1530], [1675]],
      ...[[240], [600]],
    ]);
    expect([at(90, 1200), at(600, 1200)]).toEqual([[1530], []]);
  });
});
