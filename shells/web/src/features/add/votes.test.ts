import { describe, expect, it } from "vitest";
import { heldMemory, holdList } from "@lifeos/core/held";
import type { AddThing } from "./things-view";
import { apart, whole } from "./votes";

const NAMES = ["densità", "limiti", "valore", "sazietà", "carboidrati"];
/** 200 foods, each judged on some of five criteria, a food in ten with its parts' shares. */
const things = (judge: (i: number, k: number) => number): AddThing[] =>
  Array.from({ length: 200 }, (_, i) => ({
    key: "item:" + i,
    type: "food",
    id: String(i),
    name: "Cibo " + i,
    uses: [],
    ahead: true,
    entry: {
      fam: "food",
      title: "Cibo " + i,
      ...(i % 20 === 0
        ? {}
        : {
            score: {
              value: Math.round(100 * judge(i, 0)),
              parts: NAMES.filter((_, k) => (i + k) % 5 !== 0).map((name, k) => ({
                name,
                key: name,
                why: "Che cosa misura, contro che cosa, e da dove vengono i numeri. ".repeat(
                  3,
                ),
                place: k,
                short: name.slice(0, 7),
                icon: "alert-triangle",
                against: "rispetto a una regola fissa",
                refs: ["fixed"],
                score: judge(i, k),
                weight: 0.25,
                ...(i % 10 === 1 ? { split: { ["item:" + i]: 0.4, other: 0.6 } } : {}),
              })),
              missing: [NAMES[i % 5] + " (mancano i dati)"],
              how: "/oggi/andamento/come-valutiamo?modello=food",
            },
          }),
    },
  })) as unknown as AddThing[];
const judge = (by: number) => (i: number, k: number) =>
  ((i * 7 + k * 13) % 97) / (97 * by);

describe("the add's scores apart from its things (DT-62, W-185)", () => {
  it("joined again, every thing as it was", () => {
    const all = things(judge(1));
    const a = JSON.parse(JSON.stringify(apart(all))) as ReturnType<typeof apart>;
    expect(whole(a.things, a.words, a.votes)).toEqual(all);
  });

  it("the day's targets moved: every score's numbers are sent, a tenth of the things' bytes", () => {
    const memory = heldMemory();
    const send = (list: readonly unknown[], has: string[]) =>
      holdList(list, { flight: true, has: new Set(has) }, memory);
    const lists = (by: number) => {
      const a = apart(things(judge(by)));
      return [a.things, a.words, a.votes];
    };
    const had = lists(1).map((l) => send(l, []).m);
    const now = lists(1.1).map((l) => send(l, had));
    const size = (v: unknown) => Buffer.byteLength(JSON.stringify(v));
    expect(now[0]!.add, "a thing sent again").toBeUndefined();
    expect(now[1]!.add, "a criterion's words sent again").toBeUndefined();
    expect(size(now) * 10).toBeLessThan(size(things(judge(1.1))));
  });
});
