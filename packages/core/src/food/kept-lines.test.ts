/**
 * A line's kinds and micros are remembered by its texts (W-237 A1): asked in any order, again and
 * beside others, each is what a line never met gives, and what the plain sum of its parts gives.
 */
import Big from "big.js";
import { describe, expect, it, vi } from "vitest";
import { MICROS } from "../engines/targets";
import { seeded } from "../verbs/property";
import { EDIBLE_FIELD } from "./edible";
import {
  FIBRE_TYPES,
  KINDS,
  lineEstimates,
  macroKinds,
  MACROS,
  type KindLine,
} from "./kinds";
import { dayMicros } from "./micros";
import { foodParts, lineCuts, type DailyRefs } from "./score";
import { lineTotals } from "./totals";

/** The two as they were written before anything was remembered. */
function kindsPlain(lines: readonly KindLine[], servings: string | null) {
  const V1: Record<string, string> = {
    insoluble: "insoluble",
    beta_glucan: "betaglucan",
  };
  const out: Record<string, Record<string, number>> = {};
  for (const m of MACROS) out[m] = {};
  const times = new Big(servings ?? "1");
  for (const l of lines)
    for (const m of MACROS) {
      const per = l.values[m];
      if (per === undefined) continue;
      const grams = new Big(per).times(l.quantity).times(times).div(100);
      if (grams.lte(0)) continue;
      let est = KINDS[m].map(
        (k) => [k, Number(l.estimates?.[`${m}_${k}`] ?? 0)] as const,
      );
      const listed = (l.estimates?.[FIBRE_TYPES] ?? "")
        .split(",")
        .flatMap((t) => (V1[t.trim()] ? [V1[t.trim()]!] : []));
      if (m === "fibre" && est.every(([, v]) => v <= 0) && listed.length > 0)
        est = listed.map((k) => [k, 1] as const);
      const sum = est.reduce((a, [, v]) => a + Math.max(0, v), 0);
      const add = (k: string, g: number) => (out[m]![k] = (out[m]![k] ?? 0) + g);
      // a kind said to be 0 is known (FD-06)
      for (const [k, v] of est)
        if (v === 0 && l.estimates?.[`${m}_${k}`] !== undefined) add(k, 0);
      if (sum <= 0) add("none", grams.toNumber());
      else
        for (const [k, v] of est) if (v > 0) add(k, grams.times(v).div(sum).toNumber());
    }
  return out;
}
function microsPlain(lines: readonly KindLine[], servings: string | null) {
  const sums = new Map<string, Big>();
  const add = (m: string, v: Big) => sums.set(m, (sums.get(m) ?? new Big(0)).plus(v));
  for (const l of lines) {
    const grams = new Big(l.quantity).times(new Big(servings ?? "1"));
    for (const m of MICROS) {
      const per = l.estimates?.[m];
      if (m !== "na" && per !== undefined) add(m, new Big(per).times(grams).div(100));
    }
    const salt = l.values["salt"];
    if (salt !== undefined) add("na", new Big(salt).times(grams).div(100).times(400));
  }
  return Object.fromEntries([...sums].map(([m, v]) => [m, v.toNumber()]));
}

function totalsPlain(lines: readonly KindLine[], servings: string | null) {
  const sums = new Map<string, Big>();
  for (const l of lines)
    for (const [f, v] of Object.entries(l.values)) {
      const x = new Big(v).times(new Big(l.quantity).times(servings ?? "1")).div(100);
      sums.set(f, (sums.get(f) ?? new Big(0)).plus(x));
    }
  return Object.fromEntries([...sums].map(([f, v]) => [f, v.toString()]));
}

describe("a line's kinds and micros, remembered", () => {
  it("and its totals are those of the plain sum, on 6.000 random asks of few lines", () => {
    const r = seeded(238);
    const num = () => `${r.int(0, 60)}${r.pick(["", ".5", ".37"])}`;
    const some = (fields: readonly string[], p: number) =>
      Object.fromEntries(fields.flatMap((f) => (r.next() < p ? [[f, num()]] : [])));
    // few values, so many lines share some and not others
    const lines: KindLine[] = Array.from({ length: 60 }, () => ({
      quantity: r.pick(["100", "80", "33.3"]),
      values: some([...MACROS, "salt"], 0.8),
      ...(r.next() < 0.9
        ? {
            estimates: {
              ...some(
                MACROS.flatMap((m) => KINDS[m].map((k) => `${m}_${k}`)),
                0.5,
              ),
              ...some(MICROS, 0.5),
              ...(r.next() < 0.4
                ? { [FIBRE_TYPES]: "insoluble, beta_glucan,psyllium" }
                : {}),
            },
          }
        : {}),
    }));
    // a frozen one's text is made once (`frozen-text.ts`), any other's each time
    for (const [i, l] of lines.entries())
      if (i % 2 && l.estimates) Object.freeze(l.estimates);
    for (let i = 0; i < 6_000; i += 1) {
      const asked = Array.from({ length: r.int(1, 3) }, () => r.pick(lines));
      const servings = r.pick([null, "1", "2", "0.5"]);
      expect(macroKinds(asked, servings)).toEqual(kindsPlain(asked, servings));
      const totals = lineTotals(asked, servings);
      expect(totals).toEqual(totalsPlain(asked, servings));
      expect(Object.keys(totals)).toEqual(Object.keys(totalsPlain(asked, servings)));
      totals["kcal"] = "changed";
      const got = dayMicros([{ servings, lines: asked }]);
      const plain = microsPlain(asked, servings);
      expect(got).toEqual(plain);
      expect(Object.keys(got), "in their order").toEqual(Object.keys(plain));
      // what a caller does to its answer stays its own
      for (const k of Object.keys(got)) (got as Record<string, number>)[k] = -1;
    }
  });

  it("and its parts judged for any day are those of a line met for the first time", async () => {
    const r = seeded(240);
    const num = () => `${r.int(0, 60)}${r.pick(["", ".5"])}`;
    const some = (fields: readonly string[], p: number) =>
      Object.fromEntries(fields.flatMap((f) => (r.next() < p ? [[f, num()]] : [])));
    const lines = Array.from({ length: 50 }, (_, i) => ({
      ...(i % 3 ? { key: `l${i}` } : {}),
      quantity: r.pick(["100", "33.3"]),
      values: some(["kcal", ...MACROS, "salt", "saturatedFat", "cents"], 0.85),
      estimates: {
        ...some(
          MACROS.flatMap((m) => KINDS[m].map((k) => `${m}_${k}`)),
          0.8,
        ),
        ...some(MICROS, 0.9),
        ...(r.next() < 0.7 ? { group: r.pick(["veg", "grain", "meat"]) } : {}),
      },
    }));
    const days: DailyRefs[] = [2000, 2778, 0].map((kcal, i) => ({
      kcal,
      protein: 60 * i,
      fibre: 30,
      micros: Object.fromEntries(MICROS.map((m) => [m, r.int(0, 50)])),
      ...(i ? { valueRef: 2 * i } : {}),
    }));
    let judged = 0;
    for (let round = 0; round < 12; round += 1) {
      vi.resetModules();
      const fresh = await import("./score");
      for (let i = 0; i < 12; i += 1) {
        const asked = Array.from({ length: r.int(1, 4) }, () => r.pick(lines));
        const at = [asked, r.pick([null, "2"]), r.pick(days)] as const;
        const parts = foodParts(...at);
        expect(parts).toEqual(fresh.foodParts(...at));
        expect(lineCuts(...at, parts)).toEqual(fresh.lineCuts(...at));
        if (parts?.density != null) judged += 1;
      }
    }
    expect(judged).toBeGreaterThan(30);
  });

  it("its estimates under its marca's are the same frozen as not, and one changed is read again", () => {
    const r = seeded(239);
    const one = (): Record<string, string> =>
      Object.fromEntries([
        ...MICROS.flatMap((m) => (r.next() < 0.4 ? [[m, String(r.int(1, 90))]] : [])),
        ...(r.next() < 0.5 ? [[EDIBLE_FIELD, String(r.int(40, 99))]] : []),
      ]);
    const open = new Map(Array.from({ length: 12 }, (_, i) => [`f${i}`, one()]));
    const shut = new Map([...open].map(([k, v]) => [k, Object.freeze({ ...v })]));
    const id = () => (r.next() < 0.2 ? null : `f${r.int(0, 13)}`);
    for (let i = 0; i < 3_000; i += 1) {
      const line = { itemId: id(), productId: id() };
      const eaten = r.next() < 0.3;
      expect(lineEstimates(line, shut, eaten)).toEqual(lineEstimates(line, open, eaten));
    }
    const food = { [MICROS[0]!]: "1" };
    const at = new Map([["f", food]]);
    const line = { itemId: "f" };
    expect(lineEstimates(line, at)).toEqual({ [MICROS[0]!]: "1" });
    food[MICROS[0]!] = "2";
    expect(lineEstimates(line, at)).toEqual({ [MICROS[0]!]: "2" });
  });
});
