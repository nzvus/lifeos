// PAT-15 (his 5 Dec, W-137, W-138): a previsto has no «Fatto · Salta» row; its one key is on its rail.
import { describe, expect, it } from "vitest";
import { entryActs, railKey } from "./entry-acts";

const voce = { id: "v1", title: "Creatina" };
const origin = { t: "solo questo giorno", href: "/oggi/blocco/b1" };

describe("a voce's keys by its state (PAT-15)", () => {
  it("a previsto: no key in its row but where it comes from; a tick on its rail marks it fatto", () => {
    const said: string[] = [];
    expect(entryActs(voce, "planned", () => {})).toEqual([]);
    expect(
      entryActs({ ...voce, origin }, "planned", () => {}).map((a) => a.label),
    ).toEqual(["solo questo giorno"]);
    const key = railKey(voce, "planned", (s) => said.push(s))!;
    expect([key.mark, key.word]).toEqual(["tick", "Fatto"]);
    key.onClick();
    expect(said).toEqual(["done"]);
  });
  it("a sessione previsto: a play on its rail, «Inizia», or «Riprendi» once begun", () => {
    const s = { ...voce, title: "Push", href: "/corpo/sessione/s1", session: true };
    expect(entryActs(s, "planned", () => {})).toEqual([]);
    expect(railKey(s, "planned", () => {})).toMatchObject({
      mark: "play",
      word: "Inizia",
    });
    expect(railKey({ ...s, running: true }, "planned", () => {})).toMatchObject({
      mark: "play",
      word: "Riprendi",
    });
  });
  it("no «Salta» anywhere; a fatto and a saltato have no rail key; a saltato keeps «Ripristina»", () => {
    for (const st of ["planned", "done", "skipped"] as const)
      expect(entryActs(voce, st, () => {}).map((a) => a.label)).not.toContain("Salta");
    expect(railKey(voce, "done", () => {})).toBeNull();
    expect(railKey(voce, "skipped", () => {})).toBeNull();
    expect(entryActs(voce, "skipped", () => {}).map((a) => a.label)).toEqual([
      "Ripristina",
    ]);
  });
});
