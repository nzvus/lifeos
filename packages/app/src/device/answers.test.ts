/**
 * The file of the kept answers (`answers.ts`): cut at any step of a write, as by a kill, it gives
 * the whole of what was written or nothing; another schema's is thrown away; what is written while
 * something was asked in between is not kept.
 */
import { describe, expect, it, vi } from "vitest";
import { AnswersFile, Keeper, LaterClient, type KeptAnswers } from "./answers";
import { MemoryFile } from "./test-file";

const kept = (owner: string, n = 1): KeptAnswers => ({
  owner,
  answers: {
    tables: ["lone"],
    under: [],
    answers: [["o[]select", ["lone"], { rows: [{ n, t: "è" }], fields: [] }]],
  },
});
const readFrom = (bytes: Uint8Array, stamp = "s") =>
  new AnswersFile(new MemoryFile(bytes), stamp).read();

describe("AnswersFile", () => {
  it("cut at any step: what was there whole, the new whole, or nothing", () => {
    const steps: Uint8Array[] = [];
    const disk = new MemoryFile(undefined, (b) => steps.push(b));
    const file = new AnswersFile(disk, "s");
    expect(file.read()).toBeNull();
    file.write(kept("a"));
    expect(readFrom(disk.bytes)).toEqual(kept("a"));
    const first = steps.splice(0).map((b) => readFrom(b));
    expect(first.slice(0, -1).every((x) => x === null)).toBe(true);
    // longer, then shorter than what is there
    for (const next of [kept("b".repeat(300), 2), kept("c", 3)]) {
      const was = readFrom(disk.bytes);
      file.write(next);
      const seen = steps.splice(0).map((b) => readFrom(b));
      expect(seen.at(-1)).toEqual(next);
      for (const x of seen) expect([null, was, next]).toContainEqual(x);
      // once emptied, the old one never comes back
      const gone = seen.findIndex((x) => x === null);
      expect(gone).toBeGreaterThanOrEqual(0);
      expect(seen.slice(gone)).not.toContainEqual(was);
    }
    file.drop();
    expect(readFrom(disk.bytes)).toBeNull();
  });

  it("equal answers are not written again; dropped, they are", () => {
    let steps = 0;
    const file = new AnswersFile(new MemoryFile(undefined, () => (steps += 1)), "s");
    file.write(kept("a"));
    const n = steps;
    file.write(kept("a"));
    expect(steps).toBe(n);
    file.drop();
    file.write(kept("a"));
    expect(steps).toBeGreaterThan(n);
  });

  it("another schema's, or a broken one: nothing, and the file is emptied", () => {
    const disk = new MemoryFile();
    new AnswersFile(disk, "s").write(kept("a"));
    const broken = new MemoryFile(disk.bytes.slice());
    broken.bytes[20] = 0;
    expect(new AnswersFile(broken, "s").read()).toBeNull();
    expect(new AnswersFile(disk, "t").read()).toBeNull();
    // the schema it was written under comes back: still nothing
    expect(readFrom(disk.bytes)).toBeNull();
    expect(readFrom(broken.bytes)).toBeNull();
  });
});

describe("Keeper", () => {
  const made = (packs: () => KeptAnswers["answers"] | null) => {
    const wrote: KeptAnswers[] = [];
    const days: number[] = [];
    let owner: string | null = "a";
    const keeper = new Keeper({
      file: { write: (k: KeptAnswers) => wrote.push(k) } as unknown as AnswersFile,
      memory: {
        usedBy: async (keys, run) => (await run(), void keys.add("k")),
        pack: packs,
      },
      owner: () => owner,
      read: async (at) => void days.push(+at),
      alone: (run) => run(),
      now: () => 1_000,
    });
    return { keeper, wrote, days, sign: (o: string | null) => void (owner = o) };
  };
  const answers = kept("a").answers;

  it("today's and tomorrow's, once after the last write", async () => {
    vi.useFakeTimers();
    try {
      const { keeper, wrote, days } = made(() => answers);
      keeper.soon();
      await vi.advanceTimersByTimeAsync(300);
      keeper.soon();
      await vi.advanceTimersByTimeAsync(300);
      expect(wrote).toEqual([]);
      await vi.advanceTimersByTimeAsync(200);
      expect(wrote).toEqual([{ owner: "a", answers }]);
      expect(days).toEqual([1_000, 1_000 + 86_400_000]);
      keeper.end();
      keeper.soon();
      await vi.advanceTimersByTimeAsync(9_000);
      expect(wrote).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("a write in between: nothing is written, and it tries again; nobody's rows: nothing", async () => {
    vi.useFakeTimers();
    try {
      let free = false;
      const { keeper, wrote, sign } = made(() => (free ? answers : null));
      expect(await keeper.keep()).toBe(false);
      free = true;
      await vi.advanceTimersByTimeAsync(500);
      expect(wrote).toHaveLength(1);
      sign(null);
      expect(await keeper.keep()).toBe(false);
      expect(wrote).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });
});

it("LaterClient: a call before the database is open waits for it, and opens it", async () => {
  let opened = 0;
  const calls: unknown[][] = [];
  const it = { query: async (...a: unknown[]) => (calls.push(a), "rows") };
  const later = new LaterClient(async () => ((opened += 1), it));
  expect(opened).toBe(0);
  expect(await later.query("select", [1])).toBe("rows");
  expect([opened, calls]).toEqual([1, [["select", [1]]]]);
});
