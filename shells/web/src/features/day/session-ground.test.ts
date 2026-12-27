// A session's row before its script is here, without it, and with it (W-237): what its open box
// draws, and that what is told to the row never draws the piece that tells again (a loop).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CubeData } from "@lifeos/kit";
import type { SetPart } from "@/features/training/done-set";

vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("../../../../../packages/kit/src/test-react")).react,
}));
vi.mock("next/navigation", async (orig) => ({
  ...(await orig<object>()),
  useRouter: () => ({ refresh: () => {} }),
}));
const script = vi.hoisted(() => ({
  part: null as unknown,
  asked: [] as unknown[],
}));
vi.mock("@/features/later", () => ({
  useLater: (_: unknown, how: unknown) => (script.asked.push(how), script.part),
}));

import { draw, leave, page } from "../../../../../packages/kit/src/test-react";
import { useGround } from "./session-ground";

const cube = {
  parts: [
    {
      key: "x:0",
      name: "Rematore",
      groups: ["dorsali"],
      hue: "back",
      sets: [{ work: 320, label: "8 × 40 kg", load: "40", reps: 8 }],
      plan: [{ work: 320, label: "8 × 40 kg", load: "40", reps: 8 }],
      last: [],
      over: [],
    },
  ],
  groups: [],
  sessions: [{ work: 0, today: true, parts: {} }],
  words: { done: "", plan: "", last: "" },
} as unknown as CubeData;
const set = {
  position: 0,
  id: "s1",
  reps: 8,
  loadKg: "40",
  rir: 3,
  durationS: null,
  warmup: false,
  loadEntry: "total",
  restBeforeS: null,
  startedAt: null,
  endedAt: 1_800_000_000_000,
  sides: null,
};
const entry = {
  title: "Schiena",
  cube,
  pauses: { warmupRestS: 60, transitionS: 90 },
  serie: {
    "x:0": { entryId: "e", name: "Rematore", stepKg: 2.5, restS: 90, sets: [set] },
  } as unknown as Record<string, SetPart>,
};
const change = vi.fn(async () => null);
const fix = { actions: { change, side: vi.fn() } as never, failed: vi.fn() };

type Keeper = { type: { type: (p: unknown) => null }; props: Record<string, unknown> };
const see = (e: Partial<typeof entry> & { title: string } = entry, open = true) =>
  draw(() => {
    const { drawn, keeper } = useGround(e, fix, open);
    const k = keeper as unknown as Keeper | null;
    k?.type.type(k.props);
    return { drawn, props: k?.props };
  });
type Ground = {
  card: { serie: { onPick: (i: number) => void } };
  steps?: { steps: { key: string; shown: string; more: { onClick: () => void } }[] };
};
const ground = () => (see().drawn as unknown as { ground: Ground }).ground;

beforeEach(() => {
  script.part = null;
  script.asked = [];
  vi.stubGlobal("window", page);
});
afterEach(() => {
  leave();
  vi.unstubAllGlobals();
});

describe("a session's row and its script", () => {
  it("not here yet: its place waits, asked for at once when the box is open", () => {
    expect(see().drawn).toEqual({ ground: null, kind: "routine" });
    see(entry, false);
    expect(script.asked).toEqual([
      { wanted: true, now: true },
      { wanted: true, now: false },
    ]);
  });

  it("no network: the session's cube, to read", () => {
    script.part = undefined;
    expect(see()).toEqual({ drawn: { cube }, props: undefined });
  });

  it("a row with no session asks for nothing and draws what it has", () => {
    expect(see({ title: "Corsa", cube }).drawn).toEqual({ cube });
    expect(see({ title: "Pranzo" }).drawn).toBeNull();
    expect(script.asked).toEqual([
      { wanted: false, now: true },
      { wanted: false, now: true },
    ]);
  });

  it("here: the gym's card, a set tapped lit, its number stepped and sent", () => {
    script.part = undefined;
    see();
    // it came with the network, the box still open
    return import("./set-fix").then((m) => {
      script.part = m;
      // told as it is first drawn, before the painting
      expect(see().drawn).toEqual({ ground: null, kind: "routine" });
      ground().card.serie.onPick(0);
      see();
      const reps = () => ground().steps!.steps.find((s) => s.key === "reps")!;
      expect(reps().shown).toBe("8");
      reps().more.onClick();
      see();
      expect(reps().shown).toBe("9");
      // by its own id; this phone keeps nothing, so with no order
      expect(change).toHaveBeenCalledWith("e", 0, { reps: "9" }, "s1", undefined);
    });
  });

  it("what it tells changes nothing it is drawn from: no loop", async () => {
    script.part = await import("./set-fix");
    const before = see().props!;
    const after = see().props!;
    // `tell` is React's own setter, one for good; the small React here makes one a drawing
    expect(Object.keys(after).filter((k) => !Object.is(after[k], before[k]))).toEqual([
      "tell",
    ]);
  });
});
