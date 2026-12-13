import { describe, expect, it } from "vitest";
import { disusedIds, type Life } from "../catalog/disused";
import { disusedTraining } from "./disused";

const TODAY = "2026-12-04";
const never: Life = { uses: 0, last: null, made: "2026-10-02" };
const often: Life = { uses: 20, last: "2026-11-30", made: "2026-10-23" };
const fresh: Life = { uses: 0, last: null, made: "2026-11-20" };

describe("disusato for the gym's types (MOD-20, W-78)", () => {
  it("a thing of any type by its life alone; one with no life read is never disusato", () => {
    expect([
      ...disusedIds(
        [
          { id: "old", life: never },
          { id: "used", life: often },
          { id: "new", life: fresh },
          { id: "unread" },
        ],
        TODAY,
      ),
    ]).toEqual(["old"]);
    expect(disusedIds([{ id: "old", life: never }], TODAY, new Set(["old"])).size).toBe(
      0,
    );
  });

  it("a scheda never trained is disusata; one he trains is not", () => {
    const out = disusedTraining(
      [],
      [
        { id: "upper", life: never, exercises: [] },
        { id: "pull", life: often, exercises: [] },
      ],
      TODAY,
    );
    expect([...out]).toEqual(["upper"]);
  });

  it("an esercizio never done stays while a scheda he trains holds it (W-65's twin)", () => {
    const exercises = [
      { id: "row", life: never },
      { id: "squat", life: never },
      { id: "curl", life: often },
    ];
    const out = disusedTraining(
      exercises,
      [
        { id: "pull", life: often, exercises: [{ exerciseId: "row", name: "Row" }] },
        { id: "lower", life: never, exercises: [{ exerciseId: "squat", name: "Squat" }] },
      ],
      TODAY,
    );
    // the routine «lower» is itself disusata: it keeps nothing
    expect([...out].sort()).toEqual(["lower", "squat"]);
  });

  it("his preferiti are never disusati", () => {
    const out = disusedTraining(
      [{ id: "squat", life: never }],
      [{ id: "lower", life: never, exercises: [] }],
      TODAY,
      ["squat", "lower"],
    );
    expect(out.size).toBe(0);
  });
});
