import { describe, expect, it } from "vitest";
import {
  pickOffSaid,
  valueSaid,
  type SignRef,
  type SignState,
  type SignValue,
} from "./sign-says";

/** As it reads, a no-break space as a space. */
const read = (x: { title: string; text: string }) =>
  (x.title + ": " + x.text).replace(/\u00a0/g, " ");
const one = (state: SignState, v: number | null, more: Partial<SignValue> = {}) =>
  read(valueSaid({ unit: "kcal", parts: [{ state, v }], ...more }));

describe("a sign tapped says itself with its own numbers (PAT-115; W-284 (5), Q-696 (a))", () => {
  it("done and planned in one sum, against the day's use and its doubt", () => {
    const said = valueSaid({
      unit: "kcal",
      done: "mangiato",
      parts: [
        { state: "done", v: 1620 },
        { state: "planned", v: 781 },
      ],
      total: 2401,
      against: [{ by: "worked", name: "il consumo", v: 1910, sd: 160, gap: 490 }],
      going: true,
    });
    expect(read(said)).toBe(
      "In tutto 2.401 kcal: Mangiato 1.620 kcal e previsto 781 kcal. 490 sopra il consumo, stimato 1.910 kcal, 160 kcal in più o in meno. La giornata non è finita.",
    );
  });
  it("each state alone is the name; not known is said so", () => {
    expect(one("done", 1620, { done: "mangiato" })).toBe("Mangiato 1.620 kcal: ");
    expect(one("planned", 781)).toContain("Previsto 781 kcal");
    expect(one("late", 781)).toContain("non segnato, l’ora è passata, 781 kcal");
    expect(one("expected", 300)).toContain("Atteso 300 kcal");
    expect(one("half", 300)).toContain("Fatto in parte 300 kcal");
    expect(one("skipped", 300)).toContain("Saltato 300 kcal");
    expect(one("done", null)).toContain("Fatto non so");
    const parts = [
      { state: "done", v: 90 },
      { state: "planned", v: null },
    ] as const;
    expect(read(valueSaid({ unit: "kcal", parts, total: null }))).toBe(
      "In tutto non so: Fatto 90 kcal e previsto non so.",
    );
  });
  it("a stima, a rough day, a proposal moved, a price of then and of now", () => {
    const about = [{ state: "done", v: 600, about: true }] as const;
    expect(read(valueSaid({ unit: "kcal", parts: about }))).toContain(
      "Fatto a stima 600 kcal",
    );
    expect(one("done", 900, { rough: [1800, 2200] })).toBe(
      "Detto a grandi linee 1.800–2.200 kcal: Fatto 900 kcal.",
    );
    const load = [{ state: "expected", v: 37.5 }] as const;
    expect(read(valueSaid({ unit: "kg", parts: load, was: 40 }))).toBe(
      "Atteso 37,5 kg: Era 40 kg.",
    );
    const price = {
      unit: "€",
      parts: [{ state: "done", v: 3.19 }],
      done: "pagato",
    } as const;
    expect(read(valueSaid({ ...price, today: 3.49 }))).toBe(
      "Pagato 3,19 €: Oggi 3,49 €.",
    );
    expect(read(valueSaid({ ...price, today: null }))).toBe(
      "Pagato 3,19 €: Oggi non so.",
    );
  });
  it("says whose the reference is: a goal set, one worked out, a norm, the usual, none", () => {
    const against = (r: SignRef) =>
      read(valueSaid({ unit: "h", parts: [{ state: "done", v: 6.5 }], against: [r] }));
    expect(against({ by: "goal", v: 8, gap: -1.5 })).toBe(
      "Fatto 6,5 h: 1,5 sotto il tuo obiettivo, 8 h.",
    );
    expect(against({ by: "worked", v: 7 })).toContain("Il valore calcolato 7 h");
    expect(against({ by: "norm", v: [7, 9] })).toContain("La fascia consigliata 7–9 h");
    expect(against({ by: "usual", v: 6.5, gap: 0 })).toContain("Pari a: il tuo solito");
    expect(against({ by: "worked", name: "il consumo", v: null })).toContain(
      "Il consumo non si sa",
    );
  });
  it("no number that was not given, no sign that is not there, on random places", () => {
    let seed = 7;
    const next = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    const states = ["done", "planned", "late", "expected", "half", "skipped"] as const;
    for (let i = 0; i < 2000; i++) {
      const parts = Array.from({ length: 1 + next(3) }, () => ({
        state: states[next(6)]!,
        v: next(5) ? next(900) : null,
      }));
      const total = 1000 + next(900);
      const said = read(valueSaid({ unit: "kcal", parts, total }));
      const given = new Set<number | null>([total, ...parts.map((p) => p.v)]);
      for (const m of said.matchAll(/\d[\d.]*(?= kcal)/g))
        expect(given.has(Number(m[0].replace(/\./g, "")))).toBe(true);
      const has = (s: SignState) => parts.some((p) => p.state === s);
      expect(/saltato/i.test(said)).toBe(has("skipped"));
      expect(/atteso/i.test(said)).toBe(has("expected"));
      expect(/passata/.test(said)).toBe(has("late"));
      expect(/stima|finita|sopra|sotto/.test(said)).toBe(false);
    }
  });
});

describe("the key that takes a pick off says what is seen then (W-273 (10), PAT-115)", () => {
  const borgo = { name: "Borgo", shown: "91\u00a0kcal" };
  const orto = { name: "Orto", shown: "97\u00a0kcal" };
  it("the mean of its marche, each with its own number, the unit once", () => {
    const three = [borgo, { name: "Cascina", shown: "104\u00a0kcal" }, orto];
    expect(read(pickOffSaid("brands", three))).toBe(
      "Media di 3 marche: Borgo 91, Cascina 104 e Orto 97 kcal. Conta di più quella che usi di più. Tocca una marca per vederla sola.",
    );
  });
  it("one not known is said so, and then each keeps its unit", () => {
    expect(read(pickOffSaid("brands", [borgo, { name: "Orto" }]))).toContain(
      "Borgo 91 kcal e Orto non so.",
    );
  });
  it("one marca only, or confezioni: no mean is claimed", () => {
    expect(read(pickOffSaid("brands", [borgo]))).toBe(
      "Valori del cibo: nessuna marca scelta (Borgo 91 kcal). Tocca una marca per vederla sola.",
    );
    expect(read(pickOffSaid("packs", [{ name: "500 g" }, { name: "1 kg" }]))).toBe(
      "Valori della marca: nessuna confezione scelta (500 g e 1 kg). Tocca una confezione per vederla sola.",
    );
  });
  it("a dish's ricette", () => {
    expect(pickOffSaid("meals", [borgo, orto]).title).toBe("Media di 2 ricette");
  });
});
