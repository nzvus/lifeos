import { F } from "@lifeos/kit";
import { describe, expect, it } from "vitest";
import type { DayItem } from "@/core/day";
import { kindRegistry } from "@/core/kinds";
import { dayHero } from "./day-hero";

const reg = kindRegistry();
const night = (h: number) =>
  ({
    kind: reg.get("sleep"),
    start: new Date("2026-11-09T23:00:00Z"),
    end: new Date(new Date("2026-11-09T23:00:00Z").getTime() + h * 3_600_000),
  }) as unknown as DayItem;
const base = {
  items: [],
  date: "2026-11-10" as const,
  clock: { timeZone: "Europe/Rome", boundaryMin: 240 },
  score: { value: 86 },
  targets: null,
  nowMinute: null,
  priced: null,
  tune: null,
  creatine: null,
};

describe("the day's card: its voto and its andamenti as tiles (his §264, inbox 24 Nov)", () => {
  it("a short night is a warn tile that opens Sonno; a full one good; none, no tile", () => {
    const short = dayHero({ ...base, night: night(6) }).facts!;
    expect(short).toEqual([
      { v: F.hm(360), w: "sonno stanotte", tone: "warn", href: "/corpo/andamento/sonno" },
    ]);
    expect(dayHero({ ...base, night: night(7.5) }).facts![0]!.tone).toBe("good");
    expect(dayHero({ ...base, night: null }).facts).toEqual([]);
  });
  it("the voto with its word; none without one", () => {
    expect(dayHero({ ...base, night: null }).score?.value).toBe(86);
    expect(
      dayHero({ ...base, score: { value: null }, night: null }).score,
    ).toBeUndefined();
  });
});
