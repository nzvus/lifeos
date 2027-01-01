import { describe, expect, it } from "vitest";
import { advisedRuns, type ClockSpan } from "./ClockPicker";
import { rowSaid, type RowSign } from "./row-says";

const read = (x: RowSign) => {
  const { title, text } = rowSaid(x);
  return (title + ": " + text).replace(/\u00a0/g, " ");
};

describe("the day's rows say their signs (PAT-115, W-267)", () => {
  it("a planned: its hour, and gone unmarked only where its place says so", () => {
    expect(read({ sign: "planned", time: "13:00" })).toBe(
      "Previsto: alle 13:00, non ancora segnato.",
    );
    expect(read({ sign: "planned", time: "13:00", late: true })).toBe(
      "Previsto: alle 13:00, l’ora è passata e non è segnato.",
    );
  });
  it("no hour is said so; an hour its place shows is not said again", () => {
    expect(read({ sign: "planned", time: null, late: true })).toBe(
      "Previsto: senza orario, non ancora segnato.",
    );
    expect(read({ sign: "planned", time: null, part: "evening" })).toBe(
      "Previsto: di sera, non ancora segnato.",
    );
    expect(read({ sign: "planned" })).toBe("Previsto: non ancora segnato.");
  });
  it("an hour moved waits to be saved; one that runs is not over", () => {
    expect(read({ sign: "planned", time: "08:30", moved: true })).toBe(
      "Previsto: alle 08:30, da salvare con la spunta.",
    );
    expect(read({ sign: "running", time: "18:05" })).toBe(
      "In corso: dalle 18:05, non è finito.",
    );
    expect(read({ sign: "running", time: null })).toBe("In corso: non è finito.");
  });
  it("the star and the bin: what they are and what they change", () => {
    expect(read({ sign: "fav" })).toMatch(/^Preferito: .*più giorni/);
    expect(read({ sign: "bin" })).toMatch(/^Archiviato: .*resta\.$/);
  });
  it("a folded part counts its planned, of how many", () => {
    expect(read({ sign: "part", planned: 2, of: 3 })).toBe(
      "2 previste su 3: non ancora segnate.",
    );
    expect(read({ sign: "part", planned: 1, of: 1 })).toBe(
      "1 prevista: non ancora segnata.",
    );
  });
  it("now, and hours with nothing", () => {
    expect(read({ sign: "now", time: "14:32" })).toMatch(/^Adesso, 14:32: sopra la riga/);
    expect(read({ sign: "empty", label: "2 h 08 senza niente", add: "Pranzo" })).toBe(
      "2 h 08 senza niente: tocca «Pranzo» per aggiungere qui.",
    );
  });
});

describe("the day's whole food (BD-46)", () => {
  const day = (x: Partial<Extract<RowSign, { sign: "day" }>>) =>
    read({
      ...{ sign: "day", eaten: 1620, low: 1620, high: 1620 },
      ...{ rough: false, kept: false, ...x },
    });
  it("untouched, and closed whole", () => {
    expect(day({})).toBe(
      "Segnato 1.620 kcal: Se è tutto tocca la spunta, se manca qualcosa tira la barra.",
    );
    expect(day({ kept: true })).toBe(
      "Segnato 1.620 kcal: È tutto quello che hai mangiato.",
    );
  });
  it("roughly: its two ends, what is logged, and only once said what it changes", () => {
    const range = { low: 1800, high: 2400, rough: true };
    expect(day({ ...range, kept: true })).toBe(
      "Detto a grandi linee 1.800–2.400 kcal: Segnato 1.620 kcal. I conti della giornata usano il valore a metà.",
    );
    expect(day(range)).toContain("Da confermare con la spunta.");
    expect(day(range)).not.toContain("metà");
  });
  it("roughly and one number: never «1.800–1.800», never called all logged", () => {
    const one = day({ low: 1800, high: 1800, rough: true, kept: true });
    expect(one).toBe("Detto a grandi linee 1.800 kcal: Segnato 1.620 kcal.");
    expect(day({ rough: true, kept: true })).not.toContain("tutto");
  });
});

describe("«Ripeti», the clock, a variant not written", () => {
  it("what the repeat now takes, and that it is not saved yet", () => {
    expect(read({ sign: "amounts", here: true, saved: false })).toBe(
      "Con le quantità di qui: si ripete, da salvare con la spunta.",
    );
    expect(read({ sign: "amounts", here: false, saved: true })).toBe(
      "Con le quantità di prima: si ripete.",
    );
    const when = { sign: "when", hour: "08:10" } as const;
    expect(read({ ...when, part: "morning", saved: false })).toBe(
      "Mattina: si ripete al mattino, senza un’ora precisa, da salvare con la spunta.",
    );
    expect(read({ ...when, part: null, saved: true })).toBe(
      "Alle 08:10: si ripete a quest’ora.",
    );
  });
  const advised = (at: number, spans: ClockSpan[], from = 0) =>
    read({ sign: "advised", at, from: from * 60, runs: advisedRuns(spans, from) });
  const meal: ClockSpan[] = [
    { from: 390, to: 455, sure: false },
    { from: 513, to: 633, sure: true },
    { from: 390, to: 1363, sure: false },
  ];
  it("the advised hours as they are drawn, a sure one over a stima, and the hour chosen", () => {
    const hours =
      "Ore consigliate: 08:33–10:33 con prove solide, 06:30–08:33 e 10:33–22:43 a stima. ";
    expect(advised(540, meal)).toBe(hours + "09:00 è dentro, con prove solide.");
    expect(advised(780, meal)).toBe(hours + "13:00 è dentro, a stima.");
    expect(advised(1380, meal)).toBe(hours + "23:00 è fuori.");
  });
  it("over midnight one run, on every ruler", () => {
    const night: ClockSpan[] = [{ from: 1423, to: 43, sure: true }];
    for (const from of [0, 6, 12, 18]) {
      expect(advised(10, night, from)).toBe(
        "Ore consigliate: 23:43–00:43 con prove solide. 00:10 è dentro, con prove solide.",
      );
      expect(advised(43, night, from)).toContain("00:43 è fuori");
    }
  });
  it("a variant not written yet", () =>
    expect(read({ sign: "new", of: "packs", name: "500 g" })).toBe(
      "500 g: una confezione non ancora salvata, resta solo se confermi.",
    ));
});
