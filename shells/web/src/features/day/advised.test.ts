// MOD-60 change, Q-503 (a), Q-504 (a), Q-505 (A): each entry's «advised» hours for its clock, read
// from the day the page holds — his 10 Dec (woke 06:30, Pull 07:35–08:33, usual bed 00:43).
import { describe, expect, it } from "vitest";
import type { DayItem } from "@lifeos/core/day";
import { kindRegistry } from "@lifeos/core/kinds";
import { dayAnchors, entryAdvised } from "./advised";

const t = (hhmm: string, day = "2026-12-10") => new Date(`${day}T${hhmm}:00+01:00`);
const kinds = kindRegistry();
const item = (kind: string, p: Partial<DayItem> = {}): DayItem =>
  ({
    id: kind,
    kind: kinds.get(kind),
    status: "done",
    start: null,
    end: null,
    values: {},
    lines: [],
    ...p,
  }) as unknown as DayItem;
const line = (itemId: string, quantity: string, values: Record<string, string> = {}) => ({
  id: itemId,
  name: itemId,
  itemId,
  productId: null,
  quantity,
  unit: "g",
  values,
});
const pull = item("session", { start: t("07:35"), end: t("08:33") });
const usualBed = { at: t("00:43", "2026-12-11"), known: false, usual: true };
const a = dayAnchors(t("06:30"), usualBed, [pull]);
const compounds = new Map([["caffe", { caffeine: "107" }]]);
const hm = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const said = (v: ReturnType<typeof entryAdvised>) =>
  Object.fromEntries(
    Object.entries(v ?? {}).map(([k, ss]) => [
      k,
      ss.map((s) => `${hm(s.from)}–${hm(s.to)}${s.sure ? "" : " stima"}`),
    ]),
  );

describe("Q-505 (A) each voce's advised hours on his 10 Dec, from the page's own data", () => {
  it("the anchors: the night's wake, his usual bed, the Pull; never the 23:30 default", () => {
    expect(a.bed).toEqual(usualBed.at);
    expect(a.sessions).toEqual([{ start: t("07:35"), end: t("08:33") }]);
    const def = dayAnchors(null, { at: t("23:30"), known: false }, []);
    expect(def.bed).toBeNull();
  });
  it("the Porridge (533 kcal, 31 g: a pasto, not a snack): D, E, G", () => {
    const porridge = item("meal", {
      start: t("09:45"),
      lines: [line("porridge", "100", { kcal: "533", protein: "31.3" })],
    });
    expect(said(entryAdvised(porridge, a, compounds, "Europe/Rome"))).toEqual({
      time: ["06:30–07:35 stima", "08:33–10:33", "06:30–22:43 stima"],
    });
  });
  it("a protein snack (Q-504 (a)) reads the hour before bed only", () => {
    const cod = item("meal", {
      lines: [line("merluzzo", "100", { kcal: "262", protein: "38.3" })],
    });
    expect(said(entryAdvised(cod, a, compounds, "Europe/Rome"))).toEqual({
      time: ["23:43–00:43"],
    });
  });
  it("a coffee (107 mg) until bed − 9 h; the sonno's wake on its own bed (B); its start none", () => {
    const coffee = item("intake", { lines: [line("caffe", "100")] });
    expect(said(entryAdvised(coffee, a, compounds, "Europe/Rome"))).toEqual({
      time: ["06:30–15:43"],
    });
    const night = item("sleep", { start: t("00:00"), end: t("06:30") });
    expect(said(entryAdvised(night, a, compounds, "Europe/Rome"))).toEqual({
      end: ["07:00–09:00"],
    });
    expect(entryAdvised(item("steps"), a, compounds, "Europe/Rome")).toBeUndefined();
  });
});
