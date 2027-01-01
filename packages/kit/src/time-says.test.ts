// What a day's count and a night say when they are tapped (PAT-115, W-219).
import { describe, expect, it } from "vitest";
import type { SignSaid } from "./sign-says";
import type { SmallFactData } from "./SmallFact";
import { countSaid, factSaid } from "./time-says";

const read = (s: SignSaid | null) =>
  s && (s.title + ": " + s.text).replace(/\u00a0/g, " ").replace(/\u2060/g, "");

it("a day's count against its goal: under, over, the same; a day not over says so", () => {
  const steps = (v: number, going = false) =>
    read(countSaid({ v, goal: 8000, unit: "passi" }, going));
  expect(steps(7400)).toBe("Fatto 7.400 passi: 600 sotto il tuo obiettivo, 8.000.");
  expect(steps(9100)).toBe("Fatto 9.100 passi: 1.100 sopra il tuo obiettivo, 8.000.");
  expect(steps(8000)).toBe("Fatto 8.000 passi: il tuo obiettivo 8.000, pari.");
  expect(steps(5600, true)).toBe(
    "Fatto 5.600 passi: 2.400 sotto il tuo obiettivo, 8.000. La giornata non è finita.",
  );
});

describe("a night against the usual bed and wake", () => {
  type Band = [number, number] | null;
  const night = (bed: number, wake: number, usualBed: Band, usualWake: Band) =>
    read(
      factSaid({
        ...{ key: "s", v: "", w: "" },
        draw: { kind: "dial", bed, wake, usualBed, usualWake, ok: true },
      } satisfies SmallFactData),
    );
  it("a band over midnight: in it, before it, after it", () => {
    const at = (bed: number) => night(bed, 420, [1410, 30], null);
    expect(at(1430)).toBe("Notte 23:50–07:00: a letto come al solito (23:30–00:30).");
    expect(at(10)).toBe("Notte 00:10–07:00: a letto come al solito (23:30–00:30).");
    expect(at(1390)).toBe(
      "Notte 23:10–07:00: a letto 20 min più presto del solito (23:30–00:30).",
    );
    expect(at(105)).toBe(
      "Notte 01:45–07:00: a letto 1 h 15 più tardi del solito (23:30–00:30).",
    );
  });
  it("one usual hour is said once; with no usual nothing is", () => {
    expect(night(1380, 420, null, [400, 400])).toBe(
      "Notte 23:00–07:00: sveglia 20 min più tardi del solito (06:40).",
    );
    expect(night(1380, 420, null, null)).toBeNull();
  });
});
