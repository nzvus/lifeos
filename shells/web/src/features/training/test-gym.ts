// The gym's real screen on a phone that can be reloaded, for its tests: drawn by `test-tabs.ts`.
import { afterEach, beforeEach, vi } from "vitest";
import type { SetInput } from "@lifeos/core/training/set-input";
import type { CubeData } from "@lifeos/kit";
import { training } from "@/i18n/training";
import { find } from "../../../../../packages/kit/src/test-react";
import { Gym } from "./Gym";
import { ex, set } from "./test-sets";
import { fake } from "./test-tabs";
import type { DoneSet, GymActions, GymExercise } from "./gym-types";

export const T0 = 1_800_000_000_000;
export const done = (position: number): DoneSet => ({
  ...set(position, 8, "40"),
  rir: 3,
  endedAt: T0 - 30_000,
});
export const planned = { reps: 8, loadKg: "40", durationS: null };
export const exercise = (over: Partial<GymExercise> = {}) =>
  ex({
    name: "Rematore",
    proposed: [planned, planned, planned] as GymExercise["proposed"],
    restS: 90,
    restWords: "",
    done: [done(0)],
    ...over,
  });
export const part = (e: GymExercise) => ({
  key: e.exerciseId + ":0",
  name: e.name,
  groups: ["dorsali"],
  hue: "back",
  sets: [{ work: 320, label: "8 × 40 kg", load: "40", reps: 8 }],
  plan: [{ work: 320, label: "8 × 40 kg", load: "40", reps: 8 }],
  last: [],
  over: [],
});

export type Props = Record<string, unknown>;
/** The first props of a drawn tree that `is` picks. */
export function props(tree: unknown, is: (p: Props) => boolean): Props | undefined {
  try {
    return find(tree, is);
  } catch {
    return undefined;
  }
}
export type Verb = { key: string; onClick: () => void };
export type Tile = {
  key: string;
  shown: string;
  more?: { onClick: () => void };
  less?: { onClick: () => void };
};

/** The gym opened on this phone, what was open before dropped (a reload). */
export function open(
  list: GymExercise[],
  acts: Partial<Record<keyof GymActions, (...a: never[]) => unknown>> = {},
  session: { id?: string; done?: boolean } = {},
  /** The tab it is open in. */
  tab = fake,
) {
  tab.leave();
  // the only tab gone, the browser frees what it held; `gym-runs` ends its tabs' requests itself
  if (tab === fake) freeLocks();
  const actions = { tick: async () => ({ position: 9 }), ...acts } as never;
  const tree = () =>
    tab.draw(() =>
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
          cube: {
            parts: list.map(part),
            groups: [],
            sessions: [{ work: 0, today: true, parts: {} }],
            words: { done: "", plan: "", last: "" },
          } as unknown as CubeData,
          week: [],
          toAdd: [],
          routine: null,
          ...session,
        },
        exercises: list,
        catalog: [{ id: "x", name: "Rematore" }] as never,
        actions,
      }),
    );
  const at = (is: (p: Props) => boolean) => props(tree(), is)!;
  const tile = (k: string) =>
    (at((p) => Array.isArray(p["steps"]))["steps"] as Tile[]).find((t) => t.key === k)!;
  tree();
  return {
    shown: (k: string) => tile(k).shown,
    more: (k: string) => tile(k).more!.onClick(),
    less: (k: string) => tile(k).less!.onClick(),
    /** The page reads other sets back. */
    read: (now: GymExercise[]) => ((list = now), void tree()),
    has: (k: string) =>
      (at((p) => Array.isArray(p["steps"]))["steps"] as Tile[]).some((t) => t.key === k),
    /** A done set's bar, by its place. */
    bar: (i: number) =>
      (at((p) => "onPick" in p && "aim" in p)["onPick"] as (i: number) => void)(i),
    /** «Togli», «Annulla» under the key. */
    verb: (key: string) =>
      (at((p) => Array.isArray(p["actions"]))["actions"] as Verb[])
        .find((a) => a.key === key)!
        .onClick(),
    /** The toast's «Annulla»; none: false. */
    undo: () => {
      const p = at((q) => "onUndo" in q) as {
        toast: { n: number; undoable: boolean } | null;
        onUndo: (n: number) => void;
      };
      if (!p.toast?.undoable) return false;
      p.onUndo(p.toast.n);
      return true;
    },
    lit: () => Number(String(at((p) => "chips" in p)["lit"]).split(":")[1]),
    /** The exercise the card draws, and which of its done sets is lit. */
    card: () => {
      const p = at((q) => "onPick" in q && "aim" in q);
      return { x: p["x"] as GymExercise | undefined, lit: p["lit"] as number };
    },
    /** The exercises, the sets that wait drawn on them. */
    all: () => at((p) => "exercises" in p && "aim" in p)["exercises"] as GymExercise[],
    /** A verb of the lit exercise, its chip held; none: false. */
    chip: (key: string) => {
      const x = at((p) => "chips" in p);
      (x["onHold"] as (k: string) => void)(String(x["lit"]));
      const { verbs, onShut } = at((p) => "chips" in p)["held"] as {
        verbs: Verb[];
        onShut: () => void;
      };
      const verb = verbs.find((v) => v.key === key);
      (verb?.onClick ?? onShut)();
      return !!verb;
    },
    /** An exercise picked in the finder, when it is open: its script comes late (`GymAdd`). */
    pick: async (id: string) => {
      tree();
      await vi.dynamicImportSettled();
      const p = props(tree(), (q) => "catalog" in q && "onPick" in q);
      await (p?.["onPick"] as ((i: string) => Promise<void>) | undefined)?.(id);
    },
    /** What «Finisci» asks of a set with no exercise to be stored on: taken off; none: false. */
    asked: () => {
      const p = props(tree(), (q) => "onConfirm" in q && q["verb"] === training.gym.take);
      if (!p?.["open"]) return false;
      (p["onConfirm"] as () => void)();
      return String(p["question"]);
    },
    /** What the toast says, and which one it is. */
    said: () =>
      (at((q) => "onUndo" in q)["toast"] as { n: number; text: string } | null) ?? {
        n: 0,
        text: "",
      },
    word: () => props(tree(), (p) => typeof p["text"] === "string")?.["text"],
    clock: () => at((p) => "share" in p)["clock"],
    tap: () => (at((p) => "share" in p)["onClick"] as () => void)(),
    /** An exercise's chip, by its place. */
    go: (i: number) => (at((p) => "chips" in p)["pick"] as (k: string) => void)("x:" + i),
    finish: () => {
      (at((p) => "onFinish" in p && "verbs" in p)["onFinish"] as () => void)();
      return (
        at((p) => "onFinish" in p && "onBack" in p)["onFinish"] as () => Promise<void>
      )();
    },
    remove: () =>
      (
        at((p) => "onConfirm" in p && p["verb"] === training.gym.remove)[
          "onConfirm"
        ] as () => Promise<void>
      )(),
  };
}
export const wait = (s: number) => vi.advanceTimersByTimeAsync(s * 1000);
/** «Parti», 20 s of set after its setup, «Serie fatta»; a pair: both sides. */
export const doSet = async (see: ReturnType<typeof open>, pair = false) => {
  see.tap();
  await wait(25);
  see.shown("reps");
  see.tap();
  if (pair) {
    await wait(30);
    see.shown("reps");
    see.tap();
  }
  await wait(0);
};
/** A request the network lost. */
export const lost = () => Promise.reject(new TypeError("Failed to fetch"));

/** The browser's Web Locks, one name: each asks its turn, the first asked first. */
const locks = () => {
  let last: Promise<unknown> = Promise.resolve();
  const request = (_: string, go: () => unknown) => {
    const mine = last.then(go);
    last = mine.catch(() => {});
    return mine;
  };
  return { request };
};

const freeLocks = () => vi.stubGlobal("navigator", { locks: locks() });

/** The phone's store. */
export const phone = new Map<string, string>();
type Waits = { id: string; input: SetInput; endedAt: number };
/** What the phone keeps, the oldest first. */
export const waiting = () =>
  ((JSON.parse(phone.get("lifeos:gym:s") ?? "{}") as { sent?: Waits[] }).sent ?? []).sort(
    (a, b) => a.endedAt - b.endedAt,
  );
/** What hears the network come back. */
const net: { hear: (() => void)[] } = { hear: [] };
/** The network is back. */
export const online = () => net.hear.forEach((f) => f());
beforeEach(() => {
  vi.useFakeTimers({ now: T0 });
  phone.clear();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => phone.get(k) ?? null,
    setItem: (k: string, v: string) => void phone.set(k, v),
    removeItem: (k: string) => void phone.delete(k),
  });
  vi.stubGlobal("document", {
    visibilityState: "visible",
    addEventListener: () => {},
    removeEventListener: () => {},
  });
  freeLocks();
  net.hear = [];
  vi.stubGlobal("window", {
    addEventListener: (k: string, f: () => void) =>
      void (k === "online" && net.hear.push(f)),
    removeEventListener: (_: string, f: () => void) =>
      void (net.hear = net.hear.filter((o) => o !== f)),
  });
});
afterEach(() => {
  fake.leave();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
