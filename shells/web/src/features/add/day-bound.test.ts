import { describe, expect, it } from "vitest";
import { withScores } from "./day-bound";
import type { AddThing } from "./things-view";

const thing = (key: string, score?: { value: number }): AddThing =>
  ({
    key,
    type: "kind",
    id: key.slice(5),
    name: key,
    uses: [],
    entry: { fam: "drink", title: key, ...(score ? { score } : {}) },
    ahead: false,
  }) as unknown as AddThing;

describe("the add's things the same on every day (DT-62; change send-changed task 6)", () => {
  it("the day's voto joins a kind with none, on the phone (Q-291 (a))", () => {
    const score = { value: 71 } as never;
    const [water, sleep] = withScores(
      [thing("kind:water"), thing("kind:sleep")],
      [["kind:water", score]],
    );
    expect(water!.entry.score).toBe(score);
    expect(sleep!.entry.score).toBeUndefined();
  });
  it("a thing's own voto stays; no voti, the same list", () => {
    const own = thing("kind:water", { value: 40 });
    expect(
      withScores([own], [["kind:water", { value: 71 } as never]])[0]!.entry.score,
    ).toEqual({
      value: 40,
    });
    const list = [own];
    expect(withScores(list, undefined)).toBe(list);
    expect(withScores(list, [])).toBe(list);
  });
});
