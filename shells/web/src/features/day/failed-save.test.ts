// A save lost (no network) or refused is said, and what was drawn before it was stored goes back
// (audit of 24 Dec: gym-4, undo-3, door-10). The real screens and hooks, drawn by a small React:
// state by its place, no effects; a tap is the tile's own function.
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CubeData } from "@lifeos/kit";
import type { DoneSet, GymActions, GymExercise } from "@/features/training/gym-types";

const fake = vi.hoisted(() => {
  let slots: { v: unknown }[] = [];
  let at = 0;
  const slot = (init: () => unknown) => (slots[at++] ??= { v: init() });
  const useState = (init: unknown) => {
    const s = slot(() => (typeof init === "function" ? init() : init));
    const set = (n: unknown) =>
      void (s.v = typeof n === "function" ? (n as (v: unknown) => unknown)(s.v) : n);
    return [s.v, set];
  };
  return {
    react: {
      useState,
      useReducer: (r: (s: unknown, e: unknown) => unknown, init: unknown) => {
        const [v, set] = useState(init) as [
          unknown,
          (f: (s: unknown) => unknown) => void,
        ];
        return [v, (e: unknown) => set((s) => r(s, e))];
      },
      useRef: (v: unknown) => slot(() => ({ current: v })).v,
      useCallback: (f: unknown) => f,
      useMemo: (f: () => unknown) => f(),
      // no provider is drawn: a context's own first value
      useContext: (c: { _currentValue: unknown }) => c._currentValue,
      useEffect: () => {},
      useLayoutEffect: () => {},
    },
    draw: <T>(f: () => T): T => ((at = 0), f()),
    leave: () => (slots = []),
  };
});
vi.mock("react", async (orig) => ({ ...(await orig<object>()), ...fake.react }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));

import { undoLast } from "../../../../../packages/kit/src/keys";
import { fieldCommit } from "../../../../../packages/kit/src/field-save";
import { readTyped } from "../../../../../packages/kit/src/Stepper";
import { WORDS } from "../../../../../packages/kit/src/words";
import { useToast } from "@lifeos/kit";
import { MealIngredients } from "@/features/library/MealIngredients";
import { useObjectVerbs, type VerbServer } from "@/features/objects/use-object-verbs";
import { Gym } from "@/features/training/Gym";
import { usePoi } from "@/features/training/use-poi";
import { repeat as REPEAT } from "@/i18n/repeat";
import { training } from "@/i18n/training";
import { useSessionGround } from "./set-fix";

const NOT_SAVED = training.gym.notSaved;
const lost = () => Promise.reject(new TypeError("Failed to fetch"));
const landed = () => new Promise((r) => setTimeout(r, 0));
afterEach(() => fake.leave());

type Tile = {
  key: string;
  shown: string;
  typed?: { value: string; again?: boolean; onSet: (n: number) => void };
  more?: { onClick: () => void };
  less?: { onClick: () => void };
};
/** The first props of a drawn tree that `is` picks. */
function props(tree: unknown, is: (p: Record<string, unknown>) => boolean) {
  const seen: unknown[] = [tree];
  while (seen.length) {
    const n = seen.shift();
    if (Array.isArray(n)) seen.push(...n);
    else if (n && typeof n === "object" && "props" in n) {
      const p = n.props as Record<string, unknown>;
      if (is(p)) return p;
      seen.push(p["children"], p["finding"]);
    }
  }
  return undefined;
}

const done = (over: Partial<DoneSet> = {}): DoneSet => ({
  position: 0,
  reps: 8,
  loadKg: "40",
  rir: 3,
  durationS: null,
  warmup: false,
  loadEntry: "total",
  restBeforeS: null,
  endedAt: 1_800_000_000_000,
  ...over,
});
const exercise = (d: DoneSet): GymExercise => ({
  entryId: "e",
  exerciseId: "x",
  name: "Rematore",
  pattern: null,
  of: {},
  unilateral: !!d.sides,
  dumbbells: false,
  stepKg: 2.5,
  proposed: [
    { reps: 8, loadKg: "40", durationS: null },
    { reps: 8, loadKg: "40", durationS: null },
  ] as GymExercise["proposed"],
  skipped: false,
  warmups: [],
  ramps: [],
  lastSets: [],
  records: {},
  dropReps: 0,
  restS: 90,
  restWords: "",
  sideS: null,
  betweenS: null,
  setupS: 5,
  done: [d],
});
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

/** The gym with one set done; `lit`: that set's bar tapped. Every action fails as `fail` does. */
function gym(
  fail: (...a: unknown[]) => Promise<unknown>,
  d = done(),
  lit = true,
  /** The sets the page reads, when they change meanwhile. */
  read: { done: DoneSet[] } = { done: [d] },
) {
  const names = ["change", "side", "rest", "setup", "sets", "tick"];
  const actions = Object.fromEntries(
    names.map((k) => [k, fail]),
  ) as unknown as GymActions;
  const see = () => {
    const tree = fake.draw(() =>
      Gym({
        session: {
          id: "s",
          entry: { title: "Schiena" } as never,
          startedAt: null,
          done: false,
          readiness: null,
          warmupRestS: 60,
          transitionS: 90,
          secPerRep: 3,
          before: [],
          cube,
          week: [],
          toAdd: [],
          routine: null,
        },
        exercises: [{ ...exercise(d), done: read.done }],
        catalog: [],
        actions,
      }),
    );
    return {
      card: props(tree, (p) => "onPick" in p && "aim" in p) as {
        onPick: (i: number) => void;
      },
      tiles: props(tree, (p) => Array.isArray(p["steps"]))!["steps"] as Tile[],
      key: props(tree, (p) => "share" in p) as { onClick: () => void },
      word: props(tree, (p) => typeof p["text"] === "string")?.["text"],
    };
  };
  if (lit) see().card.onPick(0);
  return see;
}
const shown = (tiles: Tile[], key: string) => tiles.find((t) => t.key === key)!.shown;

describe("gym-4: a change to a saved set that is not stored goes back and is said", () => {
  const pair = done({ sides: { leftEnd: 1, rightStart: 2, left: 8, right: 8 } });
  const cases: [string, string, boolean, DoneSet][] = [
    ["reps", "reps", true, done()],
    ["load", "kg", true, done()],
    ["RIR", "rir", true, done()],
    ["one side of a pair", "repsDx", true, pair],
    ["the rest", "rest", false, done()],
    ["the setup", "setup", false, done()],
    ["the number of sets", "sets", false, done()],
  ];
  for (const [what, key, lit, d] of cases) {
    it(what + ": no network", async () => {
      const see = gym(lost, d, lit);
      const before = shown(see().tiles, key);
      see()
        .tiles.find((t) => t.key === key)!
        .more!.onClick();
      expect(shown(see().tiles, key)).not.toBe(before);
      await landed();
      expect([shown(see().tiles, key), see().word]).toEqual([before, REPEAT.unanswered]);
    });
  }

  it("refused by the server: back too, with its own words", async () => {
    const see = gym(async () => "Questa serie non c’è più.");
    see()
      .tiles.find((t) => t.key === "reps")!
      .more!.onClick();
    await landed();
    expect([shown(see().tiles, "reps"), see().word]).toEqual([
      "8",
      "Questa serie non c’è più.",
    ]);
  });

  it("a later tap that is stored is not put back by an earlier one that was not", async () => {
    let n = 0;
    const see = gym(() => (n++ === 0 ? lost() : Promise.resolve(null)));
    for (const _ of [1, 2])
      see()
        .tiles.find((t) => t.key === "reps")!
        .more!.onClick();
    await landed();
    expect(shown(see().tiles, "reps")).toBe("10");
  });

  /** The same set on the day's box, lit: a tile found by its key, and what was said. */
  const onDay = (key: string, answer: (...a: unknown[]) => Promise<unknown>) => {
    const failed = vi.fn();
    const d = key === "repsDx" ? pair : key === "dur" ? timed : done();
    const ask = vi.fn(answer);
    const see = () =>
      fake.draw(() =>
        useSessionGround({
          cube,
          serie: { "x:0": { ...exercise(d), sets: [d] } },
          pauses: { warmupRestS: 60, transitionS: 90 },
          title: "Schiena",
          actions: { change: ask, side: ask } as never,
          failed,
        }),
      )!;
    see().card.serie!.onPick!(0);
    const tile = () =>
      (see().steps!.steps as unknown as Tile[]).find((t) => t.key === key)!;
    return { ask, tile, said: () => failed.mock.calls.flat() };
  };
  const timed = done({ reps: null, durationS: 30 });
  const GONE = "Questa serie non c’è più.";
  for (const key of ["reps", "kg", "dur", "rir", "repsDx"]) {
    it("on the day's box, no answer: said so, what was typed stays: " + key, async () => {
      const { tile, said } = onDay(key, lost);
      const before = tile().shown;
      tile().more!.onClick();
      const typed = tile().shown;
      expect(typed).not.toBe(before);
      await landed();
      expect([tile().shown, said()]).toEqual([typed, [REPEAT.unanswered]]);
    });

    it("on the day's box, refused: not saved, and back: " + key, async () => {
      // a side's action answers a bare no, a set's its words
      const side = key === "repsDx";
      const { tile, said } = onDay(key, async () => (side ? false : GONE));
      const before = tile().shown;
      tile().more!.onClick();
      await landed();
      expect([tile().shown, said()]).toEqual([before, [side ? NOT_SAVED : GONE]]);
    });
  }

  /** The tile held, its number confirmed as it stands: what the kit's field does. */
  const confirm = (t: Tile) => {
    const { value, again, onSet } = t.typed!;
    const read = (raw: string) => ({ ok: raw });
    const p = fieldCommit(value, value, read, value, again);
    if ("save" in p) onSet(readTyped(p.save, undefined, true)!);
  };
  for (const key of ["reps", "kg", "dur", "rir", "repsDx"])
    it(
      "on the day's box, the same number confirmed: sent again only with no answer: " +
        key,
      async () => {
        let answers: () => Promise<unknown> = lost;
        const { ask, tile } = onDay(key, () => answers());
        tile().more!.onClick();
        await landed();
        confirm(tile());
        await landed();
        expect(ask.mock.calls).toHaveLength(2);
        const said = (c: unknown[]) => c.slice(0, 4);
        expect(said(ask.mock.calls[1]!)).toEqual(said(ask.mock.calls[0]!));
        // still no answer: once more, and this one is stored
        answers = async () => (key === "repsDx" ? true : null);
        confirm(tile());
        await landed();
        expect(ask.mock.calls).toHaveLength(3);
        // stored: nothing to send
        confirm(tile());
        await landed();
        expect(ask.mock.calls).toHaveLength(3);
      },
    );

  it("on the day's box, no answer, then a tap that is refused: the page's own is back", async () => {
    let n = 0;
    const { ask, tile, said } = onDay("reps", () =>
      n++ === 0 ? lost() : Promise.resolve(GONE),
    );
    tile().more!.onClick();
    await landed();
    tile().more!.onClick();
    // from the number that stayed
    expect(ask.mock.calls.map((c) => c[2])).toEqual([{ reps: "9" }, { reps: "10" }]);
    await landed();
    expect([tile().shown, said()]).toEqual(["8", [REPEAT.unanswered, GONE]]);
  });
});

describe("undo-3: an «Annulla» that is not done says so", () => {
  /** A done set taken off in the gym, and the page's toast; `revert` puts the set back. */
  const taken = async (revert: () => Promise<boolean>) => {
    const see = () =>
      fake.draw(() => {
        const { say, toast } = useToast();
        const poi = usePoi({
          actions: {
            untick: async () => ({ undo: "t" }),
            revert,
          } as unknown as GymActions,
          catalog: [],
          say,
          no: say,
        } as Parameters<typeof usePoi>[0]);
        const p = toast.props as {
          toast: { n: number; text: string; undoable: boolean } | null;
          onUndo: (n: number) => void;
        };
        return { poi, now: p.toast, putBack: () => p.onUndo(p.toast!.n) };
      });
    await see().poi.take(exercise(done()), done());
    return see;
  };

  it("no network: said and offered again; done, it is spent", async () => {
    const revert = vi.fn<() => Promise<boolean>>().mockImplementation(lost);
    const see = await taken(revert);
    see().putBack();
    await landed();
    expect(see().now).toMatchObject({ text: REPEAT.unanswered, undoable: true });
    // Ctrl+Z has it too
    expect(undoLast()).toBe(true);
    await landed();
    revert.mockResolvedValue(true);
    see().putBack();
    await landed();
    expect([see().now, undoLast(), revert.mock.calls.length]).toEqual([null, false, 3]);
  });

  it("refused: said in its words, not offered again", async () => {
    const see = await taken(async () => false);
    see().putBack();
    await landed();
    expect(see().now).toMatchObject({
      text: WORDS.undone,
      undoable: false,
    });
    expect(undoLast()).toBe(false);
  });
});

describe("a set is changed and saved by what was tapped alone", () => {
  it("gym-2: reps, then RIR before the page reads them back: each sends its own number", async () => {
    const change = vi.fn(async () => null);
    const see = gym(change);
    const tile = (k: string) => see().tiles.find((t) => t.key === k)!;
    tile("reps").more!.onClick();
    tile("rir").less!.onClick();
    await landed();
    expect(change.mock.calls).toEqual([
      // the page read this one without its id
      ["e", 0, { reps: "9" }, undefined],
      ["e", 0, { rir: "2" }, undefined],
    ]);
  });

  /** «Parti», «Vai», «Fatto»: the second set ticked. */
  const tick = (see: ReturnType<typeof gym>) => {
    for (const _ of ["start", "go", "done"]) see().key.onClick();
  };

  it("gym-6: a load stepped before the save lands is the next set's, and stays", async () => {
    const read = { done: [done()] };
    const see = gym(async () => ({ position: 1 }), done(), false, read);
    tick(see);
    see()
      .tiles.find((t) => t.key === "kg")!
      .more!.onClick();
    const stepped = shown(see().tiles, "kg");
    await landed();
    read.done = [done(), done({ position: 1, endedAt: 1_800_000_100_000 })];
    expect([stepped, shown(see().tiles, "kg")]).toEqual(["42,5", "42,5"]);
  });

  it("devices-3: a set that went to another place has its RIR changed there", async () => {
    const change = vi.fn<(...a: unknown[]) => Promise<unknown>>(async (_e, _p, input) =>
      "reps" in (input as object) && "warmup" in (input as object)
        ? { position: 4 }
        : null,
    );
    const see = gym(change, done(), false);
    tick(see);
    see()
      .tiles.find((t) => t.key === "rir")!
      .less!.onClick();
    await landed();
    const { id } = change.mock.calls[0]![3] as { id: string };
    expect(change.mock.calls.at(-1)).toEqual(["e", 4, { rir: "2" }, id]);
  });

  it("devices-7: a set whose answer is lost is ticked again with its own id", async () => {
    const ids: unknown[] = [];
    const see = gym(
      (_e, _p, _i, timing) => (ids.push((timing as { id: string }).id), lost()),
      done(),
      false,
    );
    for (const _ of [1, 2]) {
      tick(see);
      await landed();
      expect(see().word).toBe(NOT_SAVED);
    }
    expect([ids.length, new Set(ids).size]).toEqual([2, 1]);
  });
});

describe("door-10: a food picked for a saved meal that is not stored is said", () => {
  it("no network", async () => {
    const said = vi.fn();
    const see = () =>
      fake.draw(() => {
        const verbs = useObjectVerbs({} as VerbServer);
        return MealIngredients({
          id: "m",
          ingredients: { held: [], own: [] },
          readFoods: async () => ({ cibi: [], rankAt: 0 }),
          server: { food: lost } as unknown as NonNullable<VerbServer["meal"]>,
          saved: verbs.saved,
          refused: said,
          heldRow: () => null,
          onHeld: () => {},
          not: new Set(),
        });
      });
    (see().props as { onAdd: () => void }).onAdd();
    const add = props(see().props.finding, (p) => "onPick" in p) as {
      onPick: (c: { id: string; key: string }) => void;
    };
    add.onPick({ id: "f", key: "food:f" });
    await landed();
    expect(said.mock.calls).toEqual([[REPEAT.unanswered]]);
  });
});
