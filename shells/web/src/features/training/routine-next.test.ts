import { describe, expect, it } from "vitest";
import { NEXT, nextSession } from "./routine-next";
import { drawnAsCube, drawnAsRoutine } from "./session-score";

/** A routine's box also shows what it will ask next time (Q-435 (a), W-129 (24)). */
describe("a scheda's next sessione (Q-435, W-129 (24))", () => {
  const routine = {
    id: "r1",
    name: "Pull",
    exercises: [
      { exerciseId: "a", name: "Lat pulldown" },
      { exerciseId: "b", name: "Pulley row" },
    ],
  };

  it("is the voce the scheda would start: its esercizi in order, no serie, read as a scheda of the day", () => {
    const s = nextSession(routine, "2026-12-10");
    expect(s.day).toBe("2026-12-10");
    expect(s.item).toMatchObject({ id: "r1", name: "Pull" });
    expect(s.children.map((c) => c.item?.id)).toEqual(["a", "b"]);
    expect(s.children.every((c) => c.sets.length === 0)).toBe(true);
    // every set proposed and hatched, no score (`readSessionViews`)
    expect(drawnAsRoutine(s)).toBe(true);
    expect(drawnAsCube(s)).toBe(false);
  });

  it("its key in the row is never a sessione's id", () => {
    expect(NEXT).not.toMatch(/^[0-9a-f-]{36}$/);
  });
});
