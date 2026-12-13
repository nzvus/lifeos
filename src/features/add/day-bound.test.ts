import { describe, expect, it } from "vitest";
import { formOn, withVoti } from "./day-bound";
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
    const voto = { value: 71 } as never;
    const [water, sleep] = withVoti(
      [thing("kind:water"), thing("kind:sleep")],
      [["kind:water", voto]],
    );
    expect(water!.entry.score).toBe(voto);
    expect(sleep!.entry.score).toBeUndefined();
  });
  it("a thing's own voto stays; no voti, the same list", () => {
    const own = thing("kind:water", { value: 40 });
    expect(
      withVoti([own], [["kind:water", { value: 71 } as never]])[0]!.entry.score,
    ).toEqual({
      value: 40,
    });
    const list = [own];
    expect(withVoti(list, undefined)).toBe(list);
    expect(withVoti(list, [])).toBe(list);
  });
  it("a kind's form opens on the day shown", () => {
    expect(formOn("/aggiungi/water", "2026-12-11")).toBe(
      "/aggiungi/water?giorno=2026-12-11",
    );
    expect(formOn("/aggiungi/x?a=1", "2026-12-11")).toBe(
      "/aggiungi/x?a=1&giorno=2026-12-11",
    );
  });
});
