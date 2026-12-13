// PAT-15 (his 5 Dec, W-137, W-138): a previsto has no «Fatto · Salta» row; its one key is on its rail.
import { describe, expect, it } from "vitest";
import { railKey } from "./entry-acts";

const entry = { id: "v1", title: "Creatina" };

describe("a voce's keys by its state (PAT-15)", () => {
  it("a previsto: no key in its row, not even where it comes from (Q-402 (a)); a tick on its rail marks it fatto", () => {
    const said: string[] = [];
    const key = railKey(entry, "planned", (s) => said.push(s))!;
    expect([key.mark, key.word]).toEqual(["tick", "Fatto"]);
    key.onClick();
    expect(said).toEqual(["done"]);
  });
  it("a sessione previsto: a play on its rail, «Inizia», or «Riprendi» once begun", () => {
    const s = { ...entry, title: "Push", href: "/corpo/sessione/s1", session: true };
    expect(railKey(s, "planned", () => {})).toMatchObject({
      mark: "play",
      word: "Inizia",
    });
    expect(railKey({ ...s, running: true }, "planned", () => {})).toMatchObject({
      mark: "play",
      word: "Riprendi",
    });
  });
  it("no «Salta» anywhere; a fatto and a saltato have no rail key; a saltato has no «Ripristina» (Q-406 (a))", () => {
    expect(railKey(entry, "done", () => {})).toBeNull();
    expect(railKey(entry, "skipped", () => {})).toBeNull();
  });
});
