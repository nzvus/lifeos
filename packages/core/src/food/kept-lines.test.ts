/**
 * A line's kinds and micros are remembered by its texts (W-237 A1): asked in any order, again and
 * beside others, each is what a line never met gives, and what the plain sum of its parts gives.
 */
import Big from "big.js";
import { describe, expect, it } from "vitest";
import { MICROS } from "../engines/targets";
import { seeded } from "../verbs/property";
import { FIBRE_TYPES, KINDS, macroKinds, MACROS, type KindLine } from "./kinds";
import { dayMicros } from "./micros";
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
});
