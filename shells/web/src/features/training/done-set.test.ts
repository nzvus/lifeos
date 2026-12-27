import { describe, expect, it } from "vitest";
import type { SetRow } from "@lifeos/core/day/read";
import { doneSetOf } from "./done-set";

const at = (m: number) => new Date(Date.UTC(2026, 10, 30, 7, m));
const row = (o: Partial<SetRow>): SetRow =>
  ({
    position: 3,
    reps: 11,
    loadKg: "55",
    rir: 2,
    durationS: null,
    warmup: false,
    loadEntry: "total",
    startedAt: at(10),
    endedAt: at(11),
    ...o,
  }) as SetRow;

describe("doneSetOf — one reader for the gym and the day (ACT-13, TR-13, W-129 (23))", () => {
  it("keeps its numbers and its times, and its pausa from the serie before", () => {
    const d = doneSetOf(row({}), at(8).getTime());
    expect(d).toMatchObject({
      position: 3,
      reps: 11,
      loadKg: "55",
      rir: 2,
      warmup: false,
    });
    expect(d.restBeforeS).toBe(120);
    expect(d.startedAt).toBe(at(10).getTime());
    expect(d.endedAt).toBe(at(11).getTime());
    expect(d.sides).toBeNull();
  });
  it("says no pausa when none was timed or it is past half an hour", () => {
    expect(doneSetOf(row({}), null).restBeforeS).toBeNull();
    expect(doneSetOf(row({}), at(10).getTime() - 31 * 60_000).restBeforeS).toBeNull();
  });
  it("reads a pair sx · dx as one serie with each side's count", () => {
    const sx = row({ id: "sx", reps: 11, startedAt: at(10), endedAt: at(11) });
    const dx = row({
      id: "dx",
      reps: 9,
      position: 4,
      startedAt: at(12),
      endedAt: at(13),
    });
    const d = doneSetOf({ ...sx, sides: [sx, dx] }, null);
    expect(d.id).toBe("sx");
    expect(d.sides).toEqual({
      leftEnd: at(11).getTime(),
      rightStart: at(12).getTime(),
      left: 11,
      right: 9,
    });
  });
});
