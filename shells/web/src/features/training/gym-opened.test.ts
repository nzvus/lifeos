import { describe, expect, it } from "vitest";
import type { CubeData } from "@lifeos/kit";
import { asOpened, changedOf } from "./gym-opened";
import type { GymExercise } from "./gym-types";

type Part = CubeData["parts"][number];
const ex = (entryId: string, kg: string, more: Partial<GymExercise> = {}) =>
  ({
    entryId,
    name: entryId,
    proposed: [{ reps: 8, loadKg: kg, durationS: null }],
    ...more,
  }) as GymExercise;
const part = (key: string, label: string) => ({ key, label }) as unknown as Part;

describe("the exercise on screen, proposed as the next one begun (TR-20, W-221)", () => {
  const a = ex("a", "20");
  const b = ex("b", "15", {
    opened: {
      exercise: { proposed: [{ reps: 8, loadKg: "18", durationS: null }] },
      part: part("b", "18"),
    },
  });
  const parts = [part("a", "20"), part("b", "15")];
  it("sends only what differs", () => {
    expect(changedOf(ex("b", "15"), ex("b", "18"))).toEqual({
      proposed: [{ reps: 8, loadKg: "18", durationS: null }],
    });
    expect(changedOf(a, ex("a", "20"))).toEqual({});
  });
  it("the open one takes its own numbers and its own bars; the others stay as planned", () => {
    const open = asOpened([a, b], parts, "b");
    expect(open.exercises.map((e) => e.proposed[0]!.loadKg)).toEqual(["20", "18"]);
    expect(open.parts).toEqual([parts[0], part("b", "18")]);
    for (const id of ["a", null, "gone"])
      expect(asOpened([a, b], parts, id)).toEqual({ exercises: [a, b], parts });
  });
});
