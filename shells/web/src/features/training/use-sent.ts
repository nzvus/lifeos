"use client";
/**
 * The sets done, saved behind (W-54 (1), ADR-0070, TR-07): drawn done at the tap and sent one at a
 * time, the oldest first, and what is changed on one after it. One not saved waits on the phone, a
 * reload included, and is sent again with the next save, on opening and when the network is back; it
 * never stops the next set. After it, on its exercise, the others wait: they are stored in the order
 * they were done. A set is known by its id everywhere, never by its place, and the phone's record is
 * read again before each send: another tab may have changed it or taken it off. Split from Gym.tsx.
 */
import { useEffect, useRef, useState } from "react";
import { training } from "@/i18n/training";
import { keepSent, recallSent } from "./gym-parts";
import {
  afresh,
  changedSent,
  firstOf,
  isAstray,
  isOn,
  isRow,
  landed,
  settled,
  foundAt,
  waits,
  whole,
  withSent,
} from "./gym-sent";
import type { Change, Sent } from "./gym-sent";
import type { DoneSet, GymActions, GymExercise } from "./gym-types";

const { notSaved: NOT_SAVED, onPhone: ON_PHONE, gone: GONE } = training.gym;
/** A save that hangs is no answer: «Finisci» says so, and does not wait for ever. The ones behind
 * it do wait for it, here (`inTurn`) as in Next, which sends a page's actions one at a time. */
const ANSWER_MS = 30_000;
/** An answer; undefined: none came. */
const answer = async <T>(ask: () => Promise<T>): Promise<T | undefined> => {
  let late: ReturnType<typeof setTimeout> | undefined;
  try {
    const never = new Promise<undefined>((r) => {
      late = setTimeout(() => r(undefined), ANSWER_MS);
    });
    return await Promise.race([ask(), never]);
  } catch {
    return undefined;
  } finally {
    clearTimeout(late);
  }
};

const SETS = ["tick", "change", "side", "untick", "revert"];
/**
 * The writes of a set, one at a time on this phone, its other tabs' too, in the order they are
 * asked: an older number never lands over a newer one. Held until the server answers, however
 * late. With no Web Locks each tab has Next's own order. `sends`: told as any action goes.
 */
export const inTurn = <A extends object>(acts: A, sends: () => void): A =>
  Object.fromEntries(
    Object.entries(acts).map(([k, act]) => [
      k,
      (...a: unknown[]) => {
        const go = () => (sends(), act(...a) as Promise<unknown>);
        return SETS.includes(k)
          ? (navigator.locks?.request("lifeos:gym", go) ?? go())
          : go();
      },
    ]),
  ) as A;

export function useSent(p: {
  sessionId: string;
  /** The exercises as the page reads them. */
  read: readonly GymExercise[];
  actions: Pick<GymActions, "tick" | "change" | "side" | "untick">;
  /** A set stored, and where. */
  saved: (s: Sent, place: number) => void;
  /** Why one is not; null: another is sent. */
  failed: (why: string | null) => void;
}) {
  const acts = inTurn(p.actions, () => p.failed(null));
  const [sent, draw] = useState<readonly Sent[]>([]);
  // as they are when an answer comes, not as they were at the tap
  const now = useRef<readonly Sent[]>([]);
  // the phone keeps what it is told; once it did not (full), only this page knows
  const keeps = useRef(true);
  /** Why a change was refused: said when all is sent, the next one sent takes a word away. */
  const bad = useRef(new Set<string>());
  const read = useRef(p.read);
  useEffect(() => {
    read.current = p.read;
  });
  const get = (id: string) => now.current.find((s) => s.id === id);
  const set = (all: readonly Sent[]) => {
    now.current = [...all].sort((a, b) => a.endedAt - b.endedAt);
    draw(now.current);
  };
  /** The phone's record again: what another tab changed, added or took off. One that waits here and
   * no more there, another tab stored with its changes: sent again it only says where it is. */
  const again = () => {
    if (!keeps.current) return;
    const { sent: there, gone } = recallSent(p.sessionId);
    const mine = now.current.filter((s) => !gone.includes(s.id));
    const all = mine.map((s) => {
      const o = there.find((x) => x.id === s.id);
      if (!o)
        return waits(s) && !s.off && (s.later || !s.asked)
          ? { ...landed(s), asked: true }
          : s;
      if (JSON.stringify(o) === JSON.stringify(s)) return s;
      return s.place === undefined || o.back ? o : { ...o, place: s.place };
    });
    all.push(...there.filter((o) => !mine.some((s) => s.id === o.id)));
    if (all.length !== now.current.length || all.some((s) => !now.current.includes(s)))
      set(all);
  };
  const tell = (id: string, s: Sent | null, off = false) => {
    keeps.current = keepSent(p.sessionId, id, s, off) && keeps.current;
  };
  const put = (s: Sent) => {
    set([...now.current.filter((o) => o.id !== s.id), s]);
    tell(s.id, waits(s) ? s : null);
  };
  /** No answer came: what is said of a set the phone keeps, and of one it does not. */
  const unanswered = (s: Sent | undefined) =>
    keeps.current && s && !s.off ? ON_PHONE : NOT_SAVED;
  /** Taken off: no tab sends it any more. */
  const drop = (id: string) => {
    set(now.current.filter((s) => s.id !== id));
    tell(id, null, true);
  };
  const anew = (s: Sent) => {
    drop(s.id);
    put(afresh(s));
  };

  /** Stored, and where; or why not; null: it is not to be stored. */
  const store = async (s: Sent): Promise<number | string | null> => {
    // put back after its «Togli»: the page may show it still, only the server knows
    const there = s.place ?? (s.back ? undefined : foundAt(s, read.current));
    if (there !== undefined) return there;
    put({ ...s, asked: true });
    const position =
      withSent(read.current, now.current)
        .flatMap((e) => e.done)
        .find((d) => d.id === s.id)?.position ?? 0;
    const { id, entryId, exerciseId, startedAt, endedAt, input, sides } = whole(s);
    const back = s.back && { back: true as const };
    const timing = { id, exerciseId, startedAt, endedAt, sides, ...back };
    const r = await answer(() => acts.tick(entryId, position, input, timing));
    again();
    const mine = get(id);
    if (!r) return unanswered(mine);
    if ("position" in r) {
      if (mine && !mine.off) p.saved(mine, r.position);
      return r.position;
    }
    if (!mine) return null;
    // not there, and taken off: here, or since it was stored on another device
    if (mine.off || (r.off && !mine.back)) {
      drop(id);
      return null;
    }
    if (r.off) {
      anew(mine);
      return null;
    }
    // refused: what is changed on it is its own again, but for one an earlier send may have stored
    put(s.asked ? mine : { ...whole(mine), asked: false });
    return r.refused;
  };
  /** What was done on it since it was asked: taken off, or changed. Why not, or null. */
  const follow = async (id: string, place: number): Promise<string | null> => {
    let one = false;
    for (;;) {
      again();
      const s = get(id);
      if (!s) return null;
      const { entryId, later } = s;
      const { back: _back, ...at } = { ...s, place };
      put(at);
      if (s.off) {
        const r = await answer(() => acts.untick(entryId, place, id));
        if (r === undefined) return NOT_SAVED;
        again();
        const mine = get(id);
        // «Annulla» meanwhile: it is a set to store again
        if (mine && !mine.off) anew(mine);
        else drop(id);
        return null;
      }
      if (!later) return null;
      const c = firstOf(later, one);
      const { input, left, right } = c;
      const no = await answer(async () => {
        if (input) return acts.change(entryId, place, input, id);
        const [side, n] =
          left === undefined ? (["right", right!] as const) : (["left", left] as const);
        return (await acts.side(entryId, place, side, n, id)) ? null : NOT_SAVED;
      });
      again();
      if (no === undefined) return unanswered(get(id));
      const mine = get(id);
      if (no === GONE) {
        drop(id);
        bad.current.add(no);
        return null;
      }
      // more than one number refused together, the load's kind aside: one by one, the good are stored
      if (no !== null && !one && Object.keys({ ...input, perDumbbell: 0 }).length > 2) {
        one = true;
        continue;
      }
      if (no !== null) bad.current.add(no);
      if (mine) put(settled(mine, c, no === null));
    }
  };

  /** All that waits, once, the oldest first; on an exercise, none before the one ahead of it. */
  const pass = async (): Promise<string | null> => {
    const seen = new Set<string>();
    const shut = new Set<string>();
    let why: string | null = null;
    for (;;) {
      again();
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
      const no = typeof place === "number" ? await follow(s.id, place) : place;
      if (no === null) continue;
      why ??= no;
      shut.add(s.entryId);
    }
    const words = [...(why === null ? [] : [why]), ...bad.current];
    bad.current.clear();
    if (words.length > 0) p.failed(words.join(" "));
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

  const send = useRef(flush);
  useEffect(() => {
    send.current = flush;
  });
  useEffect(() => {
    const back = () => void (now.current.some(waits) && send.current());
    window.addEventListener("online", back);
    return () => window.removeEventListener("online", back);
  }, []);
  // read back: the page's own from here on; one read back whose answer was lost waits no more
  useEffect(() => {
    if (now.current.some((s) => waits(s) && foundAt(s, p.read) !== undefined))
      void flush();
    const over = (s: Sent) =>
      !waits(s) &&
      p.read.some(
        (e) =>
          e.entryId === s.entryId &&
          e.done.some((d) => isRow(s, d) || d.position === s.place),
      );
    if (now.current.some(over)) set(now.current.filter((s) => !over(s)));
  }, [p.read]);

  return {
    /** The exercises with them drawn done. */
    exercises: withSent(p.read, sent),
    /** On opening: the ones the phone kept, sent again; the exercises with them. */
    open: (): GymExercise[] => {
      set(recallSent(p.sessionId).sent);
      if (now.current.length > 0) void flush();
      return withSent(p.read, now.current);
    },
    add: (s: Sent) => {
      put(s);
      void flush();
    },
    /** Changes one of them: sent after it; false: the page's own row. */
    change: (d: Pick<DoneSet, "id">, c: Change): boolean => {
      again();
      const s = d.id === undefined ? undefined : get(d.id);
      if (!s) return false;
      put(changedSent(s, c));
      void flush();
      return true;
    },
    /** «Togli» one that waits: what puts it back; null: none waits. */
    takeOff: (d: Pick<DoneSet, "id">): (() => void) | null => {
      again();
      const s = d.id === undefined ? undefined : get(d.id);
      if (!s || !waits(s)) return null;
      // on an exercise no more there it can be asked of nobody
      if (s.asked && !isAstray(s, read.current)) put({ ...s, off: true });
      else drop(s.id);
      void flush();
      return () => {
        again();
        const mine = get(s.id);
        // its «Togli» may have landed: asked again, and stored again if it did
        if (mine) put({ ...mine, off: false, back: true, place: undefined });
        else put(afresh(s));
        void flush();
      };
    },
    /** A stored one taken off before the page read it. */
    gone: (id: string | undefined) => {
      if (id !== undefined && get(id)) drop(id);
    },
    /** One waits on this exercise: why it stays, sent again now; null: none does. */
    holds: (entryId: string): string | null => {
      again();
      const one = now.current.find((s) => s.entryId === entryId && waits(s) && !s.off);
      if (!one) return null;
      void flush();
      return unanswered(one);
    },
    /** One that waits with no exercise to be stored on: it stops «Finisci» until it is taken off. */
    astray: sent.find((s) => isAstray(s, p.read)),
    /** All sent: null, or why one is not. */
    all: async (): Promise<string | null> =>
      (await flush()) ??
      (now.current.some((s) => isAstray(s, read.current)) ? NOT_SAVED : null),
  };
}
