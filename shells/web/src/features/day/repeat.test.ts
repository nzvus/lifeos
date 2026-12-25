// «Ripeti»'s key (PL-44): how it repeats is read as it opens, what is chosen is kept by the day,
// and a save whose answer was lost is asked again by its id (ADR-0070). Drawn by a small React:
// state by its place.
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactElement } from "react";
import type { RepeatNow } from "@lifeos/core/plans/repeat";

const fake = vi.hoisted(() => {
  let slots: { v: unknown }[] = [];
  let at = 0;
  return {
    useState: (init: unknown) => {
      const s = (slots[at++] ??= { v: init });
      return [s.v, (v: unknown) => void (s.v = v)];
    },
    useRef: (v: unknown) => (slots[at++] ??= { v: { current: v } }).v,
    draw: <T>(f: () => T): T => ((at = 0), f()),
    leave: () => (slots = []),
  };
});
vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  useState: fake.useState,
  useRef: fake.useRef,
}));

import { Repeat, RepeatWait } from "@lifeos/kit";
import { repeat as W } from "@/i18n/repeat";
import { useRepeat, type RepeatActions, type RepeatsKept } from "./repeat";

const landed = () => new Promise((r) => setTimeout(r, 0));
const lost = () => Promise.reject(new TypeError("Failed to fetch"));
const WEEK = [1, 2, 3, 4, 5, 6, 7];
afterEach(() => fake.leave());

function panel(over: Partial<RepeatActions> = {}) {
  const said: [string, string | null][] = [];
  const undone: ((() => void) | undefined)[] = [];
  const kept: RepeatsKept = new Map();
  const save = vi.fn<RepeatActions["save"]>(async () => ({
    did: "made",
    days: WEEK,
    undo: "u",
  }));
  const actions = { read: async () => null, save, stop: async () => null, ...over };
  const entry = { id: "a", title: "Mela", time: "16:30", repeat: true as const };
  const act = () =>
    fake.draw(() =>
      useRepeat(entry, {
        actions,
        kept,
        say: (t, u, then) => (said.push([t, u]), void undone.push(then)),
      }),
    )[0]! as { onClick: () => void; opened?: ReactElement };
  const block = () => act().opened!.props as Parameters<typeof Repeat>[0];
  const tap = async () => (act().onClick(), await landed());
  return { said, undone, save: actions.save as typeof save, act, block, tap };
}

describe("the key", () => {
  it("reads at once under the waiting block, then opens on how it repeats", async () => {
    let answer: (now: RepeatNow | null) => void = () => {};
    const p = panel({ read: () => new Promise((r) => (answer = r)) });
    p.act().onClick();
    expect(p.act().opened!.type).toBe(RepeatWait);
    answer({ days: [1], at: { part: "evening" }, differs: false });
    await landed();
    expect(p.act().opened!.type).toBe(Repeat);
    expect(p.block()).toMatchObject({
      ...{ days: [1], at: { part: "evening" }, repeats: true },
    });
  });

  it("a read that failed says it could not be read, never that nothing was saved", async () => {
    const p = panel({ read: lost });
    await p.tap();
    expect(p.act().opened).toBeUndefined();
    expect(p.said).toEqual([[W.unread, null]]);
    expect(W.unread).not.toMatch(/salvat/);
  });

  it("what is chosen and left is there when it opens again; saved, it is dropped", async () => {
    const p = panel();
    await p.tap();
    const draft = { days: [2], at: { minute: 600 }, hour: 600, amounts: false };
    p.block().onDraft!(draft);
    await p.tap();
    expect(p.act().opened).toBeUndefined();
    await p.tap();
    expect(p.block().draft!()).toEqual(draft);
    p.block().onSave([2], { minute: 600 }, false);
    await landed();
    await p.tap();
    expect(p.block().draft!()).toBeUndefined();
  });
});

describe("a save on its way, and one put back", () => {
  const draft = { days: [2], at: { minute: 600 }, hour: 600, amounts: false };

  it("what is chosen meanwhile stays, in the block still open over how it repeats now", async () => {
    let answer: (d: { did: "made"; days: number[]; undo: string }) => void = () => {};
    const now: RepeatNow = { days: [1], at: { minute: 990 }, differs: false };
    const read = vi.fn(async (): Promise<RepeatNow | null> => null);
    const p = panel({ read, save: () => new Promise((r) => (answer = r)) });
    await p.tap();
    p.block().onSave([1], { minute: 990 }, false);
    p.block().onDraft!(draft);
    read.mockResolvedValue(now);
    answer({ did: "made", days: WEEK, undo: "u" });
    await landed();
    expect(p.act().opened!.type).toBe(Repeat);
    expect(p.block().draft!()).toEqual(draft);
    expect(p.block()).toMatchObject({ days: [1], repeats: true });
    expect(p.said).toHaveLength(1);
  });

  it("«Annulla» with the block open reads again; with it shut, nothing", async () => {
    const read = vi.fn(async (): Promise<RepeatNow | null> => null);
    const p = panel({ read });
    await p.tap();
    p.block().onSave([1], { minute: 990 }, false);
    await landed();
    p.act();
    p.undone[0]?.();
    expect(read).toHaveBeenCalledTimes(1);
    read.mockResolvedValue({ days: [1], at: { minute: 990 }, differs: false });
    await p.tap();
    expect(p.block().repeats).toBe(true);
    read.mockResolvedValue(null);
    p.undone[0]?.();
    await landed();
    expect(p.block().repeats).toBe(false);
  });
});

it("moved onto another repeat, the toast says the days it has now, not the ones tapped", async () => {
  const p = panel({
    save: async () => ({ did: "changed", days: [1, 2, 4, 7], undo: "u" }),
  });
  await p.tap();
  p.block().onSave([1, 2], { minute: 990 }, false);
  await landed();
  expect(p.said[0]![0]).toBe("«Mela» ora lun, mar, gio, dom alle 16:30");
});

describe("a save with no answer (ADR-0070)", () => {
  const ids = (p: ReturnType<typeof panel>) => p.save.mock.calls.map((c) => c[3]);

  it("does not say it was not saved; the same choice is asked again with its id", async () => {
    const p = panel();
    p.save.mockImplementationOnce(lost);
    await p.tap();
    for (let i = 0; i < 2; i++) {
      p.block().onSave(WEEK, { minute: 990 }, false);
      await landed();
    }
    expect(p.said[0]).toEqual([W.unanswered, null]);
    expect(W.unanswered).not.toMatch(/Non è stato salvato/);
    expect(p.said[1]![1]).toBe("u");
    const [first, again] = ids(p);
    expect(again).toEqual({ id: first!.id, lost: [] });
  });

  it("another choice is a new command that names the lost one; answered, nothing is lost", async () => {
    const p = panel();
    p.save.mockImplementationOnce(lost);
    await p.tap();
    p.block().onSave(WEEK, { minute: 990 }, false);
    await landed();
    p.block().onSave([1], { minute: 990 }, false);
    await landed();
    const [first, other] = ids(p);
    expect(other!.id).not.toBe(first!.id);
    expect(other!.lost).toEqual([first!.id]);
    await p.tap();
    p.block().onSave([1], { minute: 990 }, false);
    await landed();
    expect(ids(p)[2]!.lost).toEqual([]);
  });

  it("a choice made again after another is a new command too: the last one stored wins", async () => {
    const p = panel();
    p.save.mockImplementation(lost);
    await p.tap();
    for (const days of [[1], [2], [1]]) {
      p.block().onSave(days, { minute: 990 }, false);
      await landed();
    }
    const [a, b, c] = ids(p);
    expect(new Set([a!.id, b!.id, c!.id]).size).toBe(3);
    expect(c!.lost).toEqual([a!.id, b!.id]);
  });
});
