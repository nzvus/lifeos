import { describe, expect, it } from "vitest";
import { intakeMoves } from "./intake-moves";

// FD-64 (Q-132 (a), Q-145 (a)): his assunzioni into one shape; his 30 Nov export's cases.
describe("his assunzioni into one shape (FD-64)", () => {
  const items = [
    { id: "creatina", catalog: "food" },
    { id: "noci", catalog: "food" },
    { id: "magnesio", catalog: "food" },
    { id: "CREATINA", catalog: "recipe" },
  ];
  const values = [
    { itemId: "creatina", field: "creatine", num: "100", bool: null },
    { itemId: "magnesio", field: "intake", num: null, bool: true },
  ];
  const e = (id: string, kind: string, itemId: string | null = null) => ({
    id,
    kind,
    itemId,
    deletedAt: null,
  });

  it("an assunzione pointing to a pasto salvato forgets it; one pointing to none stays", () => {
    const r = intakeMoves({
      entries: [e("a", "intake", "CREATINA"), e("b", "intake")],
      lines: [
        { entryId: "a", itemId: "creatina" },
        { entryId: "b", itemId: "creatina" },
      ],
      items,
      values,
      entryValues: [],
    });
    expect(r.unlink).toEqual(["a"]);
    expect(r.toIntake).toEqual([]);
  });

  it("a pasto of only assunzioni, its ruolo set by the app, becomes one; his ruolo keeps it a pasto", () => {
    const auto = (id: string) => [
      { entryId: id, field: "role", text: "breakfast" },
      { entryId: id, field: "roleSource", text: "auto" },
      { entryId: id, field: "plannedStart", text: null },
    ];
    const r = intakeMoves({
      entries: [
        e("p", "meal", "CREATINA"),
        e("q", "meal"),
        e("n", "meal"),
        e("m", "meal"),
      ],
      lines: [
        { entryId: "p", itemId: "creatina" },
        { entryId: "q", itemId: "magnesio" },
        { entryId: "n", itemId: "noci" },
        { entryId: "m", itemId: "creatina" },
        { entryId: "m", itemId: "noci" },
      ],
      items,
      values,
      entryValues: [
        ...auto("p"),
        { entryId: "q", field: "role", text: "snack" },
        { entryId: "q", field: "roleSource", text: "manual" },
        ...auto("n"),
      ],
    });
    expect(r.toIntake).toEqual(["p"]);
    expect(r.unlink).toEqual(["p"]);
    expect(r.kept).toEqual([{ id: "q", why: "a ruolo he chose" }]);
  });
});
