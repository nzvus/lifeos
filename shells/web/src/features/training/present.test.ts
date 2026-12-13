import { F } from "@lifeos/kit";
import { describe, expect, it } from "vitest";
import { setText, timed, usesDumbbells, bestE1rm } from "./present";

const nb = (s: string) => s.replace(/ /g, " ");
const set = (
  reps: number | null,
  loadKg: string | null,
  durationS: number | null = null,
) => ({
  reps,
  loadKg,
  durationS,
  warmup: false,
});

describe("gym mode's words", () => {
  it("writes a set as lifted", () => {
    expect(nb(setText({ ...set(8, "60.00"), rir: 2 }, true))).toBe("8 × 60 kg · RIR 2");
    expect(setText(set(12, null))).toBe("12");
    expect(nb(setText(set(null, null, 45)))).toBe("45 s");
    expect(nb(setText(set(null, null, 1800)))).toBe("30 min");
  });

  it("times a plank", () => {
    expect([timed("plank"), timed("curl"), timed(null)]).toEqual([true, false, false]);
  });
});

describe("dumbbells", () => {
  it("are known from the equipment or the name, and shown per dumbbell", () => {
    expect(usesDumbbells("Incline db press", null)).toBe(true);
    expect(usesDumbbells("Alzate laterali", "dumbbell")).toBe(true);
    expect(usesDumbbells("Lat pulldown", "cable")).toBe(false);
    expect(
      setText({
        reps: 10,
        loadKg: "25",
        durationS: null,
        loadEntry: "per_dumbbell",
      }).replace(/\u00a0/g, " "),
    ).toBe("10 × 2 × 12,5 kg");
  });
});

describe("the session's words", () => {
  it("context as tiles, only what was logged; the score with what is left out", async () => {
    const { sessionBox, muscleSplit } = await import("./present");
    const { score, SESSION } = await import("@lifeos/core/engines/judgements");
    const { contextFacts } = await import("./present");
    // ATT-144, VIS-111: what came before as tiles, only what was logged, the low ones outlined
    expect(
      contextFacts({
        sleptMin: 390,
        kcal24h: 1871,
        carbs3h: null,
        coffees3h: 1,
        creatineDays: null,
        readiness: null,
      }).map((f) => [f.label, nb(f.shown), !!f.doubt]),
    ).toEqual([
      ["sonno", nb(F.hm(390)), true],
      ["kcal nelle 24 h", nb(F.num(1871, "")), false],
      ["caffè prima", "1", false],
    ]);
    const box = sessionBox(
      score(SESSION, { progression: 1, volume: 0.5, effort: null, rests: null }),
      42,
      muscleSplit([
        { muscles: ["chest", "triceps"], sets: 6 },
        { muscles: ["side_delts"], sets: 3 },
        { muscles: ["triceps"], sets: 3 },
        { muscles: [], sets: 4 },
      ]),
      false,
    );
    expect(box.score).toMatchObject({
      // v2 (MOD-43): (30 × 1 + 25 × 0,5) / 55 = 77; tenuta, costanza not given, left out and said.
      value: 77,
      missing: [
        "sforzo (nessun RIR)",
        "recuperi (non cronometrati)",
        "tenuta (meno di due serie allo stesso carico)",
        "costanza (nessuna sessione nelle 12 settimane prima)",
      ],
    });
    expect(box.score!.parts.map((x) => x.name)).toEqual(["progressione", "volume"]);
    expect(box.title).toBe("La sessione finora");
    expect(box.pills!.map((x) => x.t.replace(/\u00a0/g, " "))).toEqual([
      "petto 50 %",
      "spalle 25 %",
      "braccia 25 %",
    ]);
    expect(box.strip![0]).toEqual({ w: 50, c: "var(--muscle-chest)" });
  });
});

describe("«forza stimata»", () => {
  const set = (reps: number, kg: string, rir: number | null = null, warmup = false) => ({
    reps,
    loadKg: kg,
    durationS: null,
    warmup,
    rir,
  });
  it("the best e1RM of the working sets (TR-21)", () => {
    // 10 × 30 kg: 30 × (1 + 10/30) = 40; the RIR typed changes nothing (TR-21).
    expect(bestE1rm([set(10, "30", 2), set(20, "10", null, true)])).toBe(40);
    expect(bestE1rm([set(10, "30", null)])).toBe(40);
  });
});
