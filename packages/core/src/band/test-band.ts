/** core/band/test-band.ts — made-up rows of a band, for this folder's tests only (the repo is public). */
import type { DayClock } from "../engines/time";
import {
  bandFacts,
  sealOf,
  stepsRead,
  type BandNight,
  type BandRows,
  type Fact,
} from ".";

export const ROME: DayClock = { timeZone: "Europe/Rome", boundaryMin: 240 };
export const ctx = { owner: "someone", clock: ROME };
export const sec = (iso: string) => Date.parse(iso) / 1000;
export const none: BandRows = {
  devices: [{ device: 1, key: "AA:BB" }],
  minutes: [],
  days: [],
  nights: [],
};
/** Every minute from one instant to another (left out), the steps of those named. */
export const minutes = (from: string, to: string, moved: Record<string, number> = {}) => {
  const steps = new Map(Object.entries(moved).map(([k, n]) => [sec(k), n]));
  const out: BandRows["minutes"] = [];
  for (let at = sec(from); at < sec(to); at += 60)
    out.push({ device: 1, at, steps: steps.get(at) ?? 0 });
  return out;
};
export const day = (at: string, steps: number | null, more: object = {}, zone = 4) => ({
  device: 1,
  at: Date.parse(at),
  zone,
  steps,
  hrRest: null,
  hrMean: null,
  hrMax: null,
  hrMin: null,
  stressMean: null,
  spo2Mean: null,
  ...more,
});
export const night = (
  bed: string,
  wake: string,
  more: Partial<BandNight> = {},
): BandNight => ({
  device: 1,
  at: Date.parse(bed) + 420_000,
  ended: 1,
  bed: Date.parse(bed),
  wake: Date.parse(wake),
  deepMin: 60,
  lightMin: 200,
  remMin: 90,
  awakeMin: 5,
  ...more,
});
export const read = (more: Partial<BandRows>, clock = ROME) =>
  bandFacts({ ...none, ...more }, { ...ctx, clock });
/** The readings a day of the band's gives its readers (`which.ts`), no typed one there. */
export const steps = (facts: Fact[]) =>
  stepsRead(
    facts
      .filter((f) => "steps" in f.values)
      .map((f) => ({ day: f.day, at: null, steps: f.values["steps"]!, band: sealOf(f) })),
  ).flatMap((r) =>
    r.steps === null
      ? []
      : [[r.day, (r.at as Date | null)?.toISOString().slice(11, 16) ?? null, r.steps]],
  );
