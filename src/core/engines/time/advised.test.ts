// MOD-60 change, Q-503 (a), Q-504 (a): «the advised» hours, read from the registry on a day's anchors.
import { describe, expect, it } from "vitest";
import { lastDoseAt } from "../../food/compounds";
import { isProteinSnack } from "../../food/snack";
import { kindRegistry } from "../../kinds";
import { advisedSpans, type DayAnchors } from "./advised";

// His 10 Dec (export (5)), Europe/Rome = UTC+1: woke 06:30, Pull 07:35–08:33, usual bed 00:43.
const t = (hhmm: string, day = "2026-12-10") => new Date(`${day}T${hhmm}:00+01:00`);
const bed = t("00:43", "2026-12-11");
const day: DayAnchors = {
  wake: t("06:30"),
  bed,
  sessions: [{ start: t("07:35"), end: t("08:33") }],
  lastDose: lastDoseAt(bed, 107),
};
const kinds = kindRegistry();
const hm = (d: Date) =>
  d.toLocaleTimeString("it-IT", {
    timeZone: "Europe/Rome",
    hour: "2-digit",
    minute: "2-digit",
  });
const spans = (kind: string, tags: string[] = [], len = 0, a = day) =>
  advisedSpans(kinds.get(kind).advised, new Set(tags), a, len).map(
    (s) => `${s.rule} ${hm(s.from)}–${hm(s.to)} ${s.strength}`,
  );

describe("MOD-60 the advised hours, his 10 Dec", () => {
  it("a pasto: before and after the sessione, and up to bed − 2 h (D, E, G)", () => {
    expect(spans("meal")).toEqual([
      "D 06:30–07:35 stima", // session − 3 h, cut at his wake
      "E 08:33–10:33 position",
      "G 06:30–22:43 stima",
    ]);
  });
  it("Q-504 (a): a protein snack reads only the hour before bed (H)", () => {
    expect(spans("meal", ["proteinSnack"])).toEqual(["H 23:43–00:43 position"]);
  });
  it("coffee up to bed − 9 h (F, the existing lastDoseAt); a strong dose − 13 h", () => {
    expect(spans("intake", ["caffeine"])).toEqual(["F 06:30–15:43 meta-analysis"]);
    const strong = { ...day, lastDose: lastDoseAt(bed, 217) };
    expect(spans("intake", ["caffeine"], 0, strong)).toEqual([
      "F 06:30–11:43 meta-analysis",
    ]);
    expect(spans("intake")).toEqual([]); // creatina: no band (Candow 2022)
  });
  it("weigh-in, water, sessione (C, I, J)", () => {
    expect(spans("weigh_in")).toEqual(["C 06:30–07:30 convention"]);
    expect(spans("water")).toEqual(["I 06:30–22:43 convention"]);
    expect(spans("session", [], 58)).toEqual(["J 06:30–21:45 stima"]);
  });
  it("a sonno: bed at his regular hour (A), wake bed + 7–9 h (B)", () => {
    expect(spans("sleep")).toEqual(["A 00:13–01:13 stima"]);
    expect(spans("sleep", ["end"])).toEqual(["B 07:43–09:43 guideline"]);
  });
  it("no anchor, no band: a day with no sessione has no D or E", () => {
    expect(spans("meal", [], 0, { ...day, sessions: [] })).toEqual([
      "G 06:30–22:43 stima",
    ]);
    expect(spans("water", [], 0, { ...day, bed: null })).toEqual([]);
  });
});

describe("Q-504 (a) the protein snack's line, on his pasti", () => {
  it("≥ 30 g protein and ≥ half the kcal from protein", () => {
    expect(isProteinSnack(38.3, 262)).toBe(true); // MERLUZZO al sugo
    expect(isProteinSnack(31.3, 533)).toBe(false); // Porridge proteico
    expect(isProteinSnack(41.9, 340)).toBe(false); // with ceci: 49 %
    expect(isProteinSnack(25, 100)).toBe(false);
  });
});
