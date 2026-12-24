/** Why a proposed set asks what it asks (W-211; TR-30…TR-32): every case by made-up sets, each
 * proposal made by the app's own advice, never typed beside its answer. */
import { describe, expect, it } from "vitest";
import { adviseExercise } from "@lifeos/core/training/advice";
import type { HistorySession } from "@lifeos/core/training/history";
import { ABOUT_TERMS } from "@/i18n/about";
import { training } from "@/i18n/training";
import { rangeText, warmText, whyTexts } from "./set-why";

type Made = { reps?: number; kg?: number; rir?: number; s?: number };
const session = (day: string, sets: readonly Made[]): HistorySession => ({
  day,
  sessionId: day,
  before: 0,
  place: 0,
  sets: sets.map((x) => ({
    reps: x.reps ?? null,
    loadKg: x.kg === undefined ? null : String(x.kg),
    rir: x.rir ?? null,
    warmup: false,
    side: null,
    durationS: x.s ?? null,
    startedAt: null,
    endedAt: null,
  })),
});
const x = (reps: number, kg?: number, rir?: number): Made => ({
  reps,
  ...(kg !== undefined ? { kg } : {}),
  ...(rir !== undefined ? { rir } : {}),
});

/** The words of the next session's sets, after these past ones (oldest first). */
function said(
  pattern: string | null,
  past: readonly (readonly Made[])[],
  o: { step?: number; dumbbells?: boolean } = {},
) {
  const history = past.map((s, i) => session("2026-01-0" + (i + 1), s));
  const a = adviseExercise({
    pattern,
    unilateral: false,
    history,
    timing: { secPerRep: 3.5, transitionS: 90, warmupRestS: 60 } as never,
    ...(o.step ? { step: () => o.step! } : {}),
  });
  return whyTexts({
    pattern,
    proposed: a.proposed,
    lastSets: a.last.map((t) => ({
      reps: t.reps,
      loadKg: t.loadKg,
      ...(t.rir !== null ? { rir: t.rir } : {}),
      ...(t.durationS !== null ? { durationS: t.durationS } : {}),
    })),
    dumbbells: !!o.dumbbells,
  }).map((t) => t.text.replace(/\u00a0/g, " "));
}

describe("why a proposed set asks it (W-211)", () => {
  it("reps up at the same load: the weakest set one more, the others as they were", () => {
    expect(said("horizontal_pull", [[x(11, 60), x(10, 60), x(8, 60)]])).toEqual([
      "11 ripetizioni come l’ultima volta: il carico aumenta quando tutte le serie arrivano a 12.",
      "10 ripetizioni come l’ultima volta: il carico aumenta quando tutte le serie arrivano a 12.",
      "9 ripetizioni, una in più: il carico aumenta quando tutte le serie arrivano a 12.",
    ]);
  });

  it("a set already at the top says so, and `hold` still names its one rep more", () => {
    expect(said("horizontal_press", [[x(11, 65), x(10, 65), x(8, 65)]])).toEqual([
      "11 ripetizioni, già in cima: il carico aumenta quando tutte le serie arrivano a 10.",
      "10 ripetizioni, già in cima: il carico aumenta quando tutte le serie arrivano a 10.",
      "9 ripetizioni, una in più: il carico aumenta quando tutte le serie arrivano a 10.",
    ]);
  });

  it("the time before was better: more than one rep over the last", () => {
    const t = said("curl", [
      [x(11, 40), x(10, 40), x(9, 40)],
      [x(9, 40), x(9, 40), x(9, 40)],
    ]);
    expect(t[0]).toMatch(/^11 ripetizioni, 2 in più: /);
    expect(t[1]).toMatch(/^10 ripetizioni, una in più: /);
  });

  it("every set at the top: the load up, and why fewer reps are enough", () => {
    expect(said("curl", [[x(12, 40), x(12, 40), x(12, 40)]], { step: 2.5 })).toEqual(
      Array(3).fill(
        "42,5 kg invece di 40 kg: tutte le serie erano arrivate a 12. Ora bastano 8 ripetizioni.",
      ),
    );
  });

  it("a lighter end does not hold the others back (Q-344 (a)): it stays, they go up", () => {
    const t = said("horizontal_press", [[x(12, 60), x(10, 60), x(9, 55)]], { step: 2.5 });
    expect(t[0]).toMatch(
      /^62,5 kg invece di 60 kg: le più pesanti erano arrivate a 10\. Ora bastano \d+ ripetizioni\.$/,
    );
    expect(t[2]).toBe(
      "55 kg, come l’ultima volta: aumenta solo il carico delle serie prima.",
    );
    // not there yet: the heavier ones alone are named
    expect(
      said("horizontal_press", [[x(12, 60), x(9, 60), x(9, 55)]], { step: 2.5 })[1],
    ).toMatch(/il carico aumenta quando le serie a 60 kg arrivano a 10\.$/);
  });

  it("several loads: at the top is not enough, it takes one load", () => {
    expect(said("curl", [[x(12, 40), x(12, 35), x(12, 30)]])[0]).toBe(
      "12 ripetizioni, già in cima: il carico aumenta quando arrivano tutte a 12 allo stesso peso.",
    );
  });

  it("a step down says from what, why, and that it is half", () => {
    const bad = [x(13, 10), x(10, 10, 0), x(9, 10)];
    expect(said("lateral_raise", [bad, bad], { step: 5 })[0]).toBe(
      "Metà carico, 5 kg invece di 10 kg: per due volte una serie al limite sotto le 12.",
    );
    expect(said("lateral_raise", [bad, bad], { step: 2 })[2]).toMatch(
      /^Meno carico, 8 kg invece di 10 kg: /,
    );
  });

  it("one set too hard: the load stays and no rep is added, said as such", () => {
    expect(said("lateral_raise", [[x(10, 16, 0), x(9, 16), x(8, 16)]])).toEqual([
      "10 ripetizioni, stesso carico: l’ultima volta una serie era al limite sotto le 12.",
      "9 ripetizioni, stesso carico: l’ultima volta una serie era al limite sotto le 12.",
      "8 ripetizioni, stesso carico: l’ultima volta una serie era al limite sotto le 12.",
    ]);
  });

  it("body weight grows by reps, and at the top asks for a load", () => {
    expect(said("leg_raise", [[x(13), x(12), x(11)]])[2]).toBe(
      "12 ripetizioni, una in più: qui salgono le ripetizioni, fino a 15 per serie.",
    );
    expect(said("leg_raise", [[x(15), x(15), x(15)]])[0]).toBe(
      "Erano tutte a 15: aggiungi peso, così bastano 8 ripetizioni.",
    );
    // with a load on it: still by reps
    expect(said("leg_raise", [[x(10, 5), x(9, 5)]])[1]).toMatch(/qui salgono/);
  });

  it("by the clock: how much more than the last time", () => {
    expect(said("plank", [[{ s: 60 }, { s: 50 }]])[0]).toBe(
      "66 s invece di 60 s, 10 % in più.",
    );
    expect(said("run", [[{ s: 95 * 60 }]])[0]).toMatch(/il massimo che l’app propone/);
  });

  it("a session cut short, a first time, no known pattern: never empty, never a made-up reason", () => {
    expect(
      said("curl", [
        [x(10, 40), x(9, 40), x(9, 40)],
        [x(10, 40), x(9, 40)],
      ])[2],
    ).toBe("10 ripetizioni, come la serie prima: l’ultima volta erano 2.");
    expect(said("curl", [])[0]).toMatch(
      /^Si parte dal basso della fascia, con un carico/,
    );
    expect(said("plank", [])[0]).toBe("Si parte dal basso della fascia.");
    expect(said(null, [])[0]).toMatch(/^Un punto di partenza/);
    expect(said(null, [[x(10, 20)]])[0]).toMatch(/non ha una fascia/);
  });

  it("no word of a reason is a nutrient's («il carico sale» came out as salt, with its icon)", () => {
    const say = (f: unknown): string =>
      typeof f === "function"
        ? String((f as (...a: unknown[]) => string)(...[1, 2, 3, 4, 5]))
        : String(f);
    const words = Object.values(training.gym.why).map(say).join(" ").toLowerCase();
    const terms = Object.entries(ABOUT_TERMS).flatMap(([w, t]) =>
      "tone" in t ? [w] : [],
    );
    expect(terms.length).toBeGreaterThan(5);
    for (const w of terms)
      expect(words).not.toMatch(
        new RegExp("(?<!\\p{L})" + w.toLowerCase() + "(?!\\p{L})", "u"),
      );
  });

  it("a pair of dumbbells is written as he lifts it; the range beside the name; a warm-up its share", () => {
    const t = said("curl", [[x(12, 16), x(12, 16)]], { step: 2, dumbbells: true })[0]!;
    expect(t).toMatch(/^2 × 9 kg invece di 2 × 8 kg/);
    expect(rangeText("curl")).toBe("8–12 ripetizioni");
    expect(rangeText("plank")!.replace(/\u00a0/g, " ")).toBe("30–60 s");
    expect(rangeText(null)).toBeNull();
    const first = { proposed: [{ reps: 12, loadKg: "35", durationS: null }] };
    expect(warmText(15, first)!.text.replace(/\u00a0/g, " ")).toBe(
      "15 kg, 43 % della prima serie vera: prepara, non conta nel volume.",
    );
  });
});
