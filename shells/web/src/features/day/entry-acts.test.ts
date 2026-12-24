// PAT-15 (his 5 Dec, W-137, W-138): a planned has no «Fatto · Salta» row; its one key is on its rail.
import { describe, expect, it } from "vitest";
import { libraryAct, railKey } from "./entry-acts";

const entry = { id: "v1", title: "Creatina" };
const stay = () => {
  throw new Error("no move asked");
};

describe("a voce's keys by its state (PAT-15)", () => {
  it("a previsto: no key in its row, not even where it comes from (Q-402 (a)); a tick on its rail marks it fatto", () => {
    const said: string[] = [];
    const key = railKey(entry, "planned", (s) => said.push(s), stay)!;
    expect([key.mark, key.word]).toEqual(["tick", "Fatto"]);
    key.onClick();
    expect(said).toEqual(["done"]);
  });
  it("a sessione previsto: a play on its rail, «Inizia», or «Riprendi» once begun", () => {
    const s = { ...entry, title: "Push", href: "/corpo/sessione/s1", session: true };
    expect(railKey(s, "planned", () => {}, stay)).toMatchObject({
      mark: "play",
      word: "Inizia",
    });
    expect(railKey({ ...s, running: true }, "planned", () => {}, stay)).toMatchObject({
      mark: "play",
      word: "Riprendi",
    });
  });
  it("its play opens the gym by the app's move, no page load (DT-62)", () => {
    const went: string[] = [];
    const s = { ...entry, href: "/corpo/sessione/s1", session: true };
    railKey(s, "planned", stay, (to) => went.push(to))!.onClick();
    expect(went).toEqual(["/corpo/sessione/s1"]);
  });
  it("no «Salta» anywhere; a fatto and a saltato have no rail key; a saltato has no «Ripristina» (Q-406 (a))", () => {
    expect(railKey(entry, "done", () => {}, stay)).toBeNull();
    expect(railKey(entry, "skipped", () => {}, stay)).toBeNull();
  });
});

describe("«Nell'Elenco» (W-56, Q-568 (a))", () => {
  it("only on a type the verbs' table gives it; what it asks is drawn under it only while it asks", () => {
    const tap = () => {};
    expect(libraryAct("meal", tap)).toEqual([
      { key: "toLibrary", label: "Nell’Elenco", icon: "library", onClick: tap },
    ]);
    expect(libraryAct("meal", tap, "the tiles")[0]).toMatchObject({
      opened: "the tiles",
    });
    expect(libraryAct("meal", undefined)).toEqual([]);
    expect(libraryAct("water", tap)).toEqual([]);
    expect(libraryAct(undefined, tap)).toEqual([]);
  });
});
