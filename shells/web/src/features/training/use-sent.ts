"use client";
/**
 * The sets done, saved behind (W-54 (1), ADR-0070, TR-07): drawn done at the tap and sent one at a
 * time, the oldest first. One not saved waits on the phone, a reload included, and is sent again
 * with the next save, on opening and when the network is back; it never stops the next set. After
 * it, on its exercise, the others wait: they are stored in the order they were done. Split from Gym.tsx.
 */
import { useEffect, useRef, useState } from "react";
import { training } from "@/i18n/training";
import { forgetSent, recallSent, rememberSent } from "./gym-parts";
import { changedSent, isOn, readAt, waits, whole, withSent } from "./gym-sent";
import type { Change, Sent } from "./gym-sent";
import type { GymActions, GymExercise } from "./gym-types";

const NOT_SAVED = training.gym.notSaved;
/** An answer; undefined: none came. */
const answer = async <T>(ask: () => Promise<T>): Promise<T | undefined> => {
  try {
    return await ask();
  } catch {
    return undefined;
  }
};

export function useSent(p: {
  sessionId: string;
  /** The exercises as the page reads them. */
  read: readonly GymExercise[];
  actions: Pick<GymActions, "tick" | "change" | "side" | "untick">;
  /** A set stored, and where. */
  saved: (s: Sent, place: number) => void;
  /** Why one is not. */
  failed: (why: string) => void;
}) {
  const [sent, draw] = useState<readonly Sent[]>([]);
  // as they are when an answer comes, not as they were at the tap
  const now = useRef<readonly Sent[]>([]);
  const read = useRef(p.read);
  useEffect(() => {
    read.current = p.read;
  });
  const get = (id: string) => now.current.find((s) => s.id === id);
  const put = (s: Sent) => {
    const there = now.current.some((o) => o.id === s.id);
    now.current = there
      ? now.current.map((o) => (o.id === s.id ? s : o))
      : [...now.current, s].sort((a, b) => a.endedAt - b.endedAt);
    draw(now.current);
    if (waits(s)) rememberSent(p.sessionId, s);
    else forgetSent(p.sessionId, s.id);
  };
  const drop = (id: string) => {
    now.current = now.current.filter((s) => s.id !== id);
    draw(now.current);
    forgetSent(p.sessionId, id);
  };

  /** Stored, and where; or why not. */
  const store = async (s: Sent): Promise<number | string> => {
    const there = s.place ?? readAt(s, read.current);
    if (there !== undefined) return there;
    put({ ...s, asked: true });
    const position =
      withSent(read.current, now.current)
        .flatMap((e) => e.done)
        .find((d) => d.flown?.id === s.id)?.position ?? 0;
    const { id, entryId, exerciseId, startedAt, endedAt, sides } = s;
    const timing = { id, exerciseId, startedAt, endedAt, sides };
    const r = await answer(() => p.actions.tick(entryId, position, s.input, timing));
    if (r && "position" in r) {
      if (!get(id)?.off) p.saved(s, r.position);
      return r.position;
    }
    // refused: not stored, so what is changed on it is its own again
    const mine = get(id);
    if (r && mine) put({ ...whole(mine), asked: false });
    return r ? r.refused : NOT_SAVED;
  };
  /** What was done on it since it was asked: taken off, or changed. Why not, or null. */
  const follow = async (id: string, place: number): Promise<string | null> => {
    for (;;) {
      const s = get(id);
      if (!s) return null;
      const { entryId, later } = s;
      if (s.off) {
        put({ ...s, place });
        if ((await answer(() => p.actions.untick(entryId, place))) === undefined)
          return NOT_SAVED;
        const mine = get(id);
        // «Annulla» meanwhile: it is a set to store again
        if (mine && !mine.off) put({ ...whole(mine), asked: false, place: undefined });
        else drop(id);
        return null;
      }
      if (!later) {
        put({ ...s, place });
        return null;
      }
      put({ ...s, place });
      const { input, left, right } = later;
      const asks = [
        ...(input ? [() => p.actions.change(entryId, place, input)] : []),
        ...([["left", left] as const, ["right", right] as const] as const).flatMap(
          ([side, n]) =>
            n === undefined
              ? []
              : [
                  async () =>
                    (await p.actions.side(entryId, place, side, n)) ? null : NOT_SAVED,
                ],
        ),
      ];
      for (const ask of asks) {
        const no = await answer(ask);
        if (no === undefined) return NOT_SAVED;
        if (no !== null) {
          // refused: the stored numbers hold, and nothing waits for it
          const mine = get(id);
          if (mine) put({ ...mine, later: undefined });
          p.failed(no);
          return null;
        }
      }
      const mine = get(id);
      // changed again meanwhile: once more, with all of it
      if (mine && mine.later === later) put(whole(mine));
    }
  };

  /** All that waits, once, the oldest first; on an exercise, none before the one ahead of it. */
  const pass = async (): Promise<string | null> => {
    const seen = new Set<string>();
    const shut = new Set<string>();
    let why: string | null = null;
    for (;;) {
      const s = now.current.find(
        (o) =>
          waits(o) &&
          !seen.has(o.id) &&
          !shut.has(o.entryId) &&
          read.current.some((e) => isOn(o, e)),
      );
      if (!s) break;
      seen.add(s.id);
      const place = await store(s);
      const no = typeof place === "string" ? place : await follow(s.id, place);
      if (no === null) continue;
      why ??= no;
      shut.add(s.entryId);
    }
    if (why !== null) p.failed(why);
    return why;
  };
  const line = useRef<Promise<string | null> | null>(null);
  /** At once, or after the pass that runs: two sets are never on their way together. */
  const flush = (): Promise<string | null> => {
    const mine = line.current ? line.current.then(pass, pass) : pass();
    line.current = mine;
    void mine.finally(() => line.current === mine && (line.current = null));
    return mine;
  };

  const again = useRef(flush);
  useEffect(() => {
    again.current = flush;
  });
  useEffect(() => {
    const back = () => void (now.current.some(waits) && again.current());
    window.addEventListener("online", back);
    return () => window.removeEventListener("online", back);
  }, []);
  // read back: the page's own from here on; one read back whose answer was lost waits no more
  useEffect(() => {
    if (now.current.some((s) => waits(s) && readAt(s, p.read) !== undefined))
      void flush();
    const over = now.current.filter(
      (s) => !waits(s) && p.read.some((e) => e.done.some((d) => d.position === s.place)),
    );
    if (over.length === 0) return;
    now.current = now.current.filter((s) => !over.includes(s));
    draw(now.current);
  }, [p.read]);

  return {
    /** The exercises with them drawn done. */
    exercises: withSent(p.read, sent),
    /** On opening: the ones the phone kept, sent again; the exercises with them. */
    open: (): GymExercise[] => {
      now.current = recallSent(p.sessionId);
      draw(now.current);
      if (now.current.length > 0) void flush();
      return withSent(p.read, now.current);
    },
    add: (s: Sent) => {
      put(s);
      void flush();
    },
    change: (id: string, c: Change) => {
      const s = get(id);
      if (!s) return;
      put(changedSent(s, c));
      void flush();
    },
    /** «Togli» one that waits: what puts it back. */
    takeOff: (id: string) => {
      const s = get(id);
      if (!s) return () => {};
      if (s.asked) put({ ...s, off: true });
      else drop(id);
      void flush();
      return () => {
        const mine = get(id);
        put(
          mine
            ? { ...mine, off: false }
            : { ...whole(s), asked: false, place: undefined },
        );
        void flush();
      };
    },
    /** A stored one taken off before the page read it. */
    gone: (entryId: string, place: number) => {
      const s = now.current.find((o) => o.entryId === entryId && o.place === place);
      if (s) drop(s.id);
    },
    /** All sent: null, or why one is not. */
    all: flush,
  };
}
