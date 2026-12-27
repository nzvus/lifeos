// A tab closed with a request on its way (ADR-0070): each write of a set says its place in the
// phone's own order, so the server knows the newer of two.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ORDER } from "@lifeos/core/training/order";
import { ordered } from "./gym-order";

const phone = new Map<string, string>();
beforeEach(() => {
  phone.clear();
  vi.useFakeTimers({ now: 1_800_000_000_000 });
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => phone.get(k) ?? null,
    setItem: (k: string, v: string) => void phone.set(k, v),
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const acts = () => ({
  tick: vi.fn(async (..._: unknown[]) => ({ position: 0 })),
  change: vi.fn(async (..._: unknown[]) => null),
  side: vi.fn(async (..._: unknown[]) => true),
  untick: vi.fn(async (..._: unknown[]) => false as const),
});

it("each write is after the one before it, from any tab, the phone's clock set back too", () => {
  const [a, b] = [acts(), acts()];
  const [one, two] = [ordered(a), ordered(b)];
  void one.change("e", 0, { reps: "9" }, "id");
  void two.change("e", 0, { reps: "10" }, "id");
  vi.setSystemTime(1_700_000_000_000);
  void one.side("e", 0, "left", 8, "id");
  void two.untick("e", 0, "id");
  const said = [a.change, b.change, a.side, b.untick].map(
    (f) => f.mock.calls[0]!.at(-1) as string,
  );
  for (const s of said) expect(s).toMatch(ORDER);
  expect([...said].sort()).toEqual(said);
  expect(new Set(said.map((s) => s.slice(0, 24))).size).toBe(1);
  expect(a.change.mock.calls[0]).toHaveLength(5);
  expect(a.side.mock.calls[0]).toHaveLength(6);
  expect(b.untick.mock.calls[0]).toHaveLength(4);
});

it("a new set says none: its id is enough", () => {
  const a = acts();
  void ordered(a).tick("e", 0, {}, {});
  expect(a.tick.mock.calls).toEqual([["e", 0, {}, {}]]);
  expect(phone.size).toBe(0);
});

it("a set put back says one: its «Togli» may be on its way still", () => {
  const a = acts();
  void ordered(a).untick("e", 0, "id");
  void ordered(a).tick("e", 0, {}, { id: "id", back: true });
  const [off, back] = [a.untick, a.tick].map((f) => f.mock.calls[0]!.at(-1) as string);
  expect(back).toMatch(ORDER);
  expect(back! > off!).toBe(true);
  expect(a.tick.mock.calls[0]).toHaveLength(5);
});

it("a phone that keeps nothing sends all the same, with no order", () => {
  vi.stubGlobal("localStorage", {
    getItem: () => null,
    setItem: () => {
      throw new DOMException("full", "QuotaExceededError");
    },
  });
  const a = acts();
  void ordered(a).change("e", 0, { reps: "9" }, "id");
  expect(a.change.mock.calls).toEqual([["e", 0, { reps: "9" }, "id", undefined]]);
});
