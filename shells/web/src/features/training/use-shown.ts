"use client";
/**
 * Numbers drawn at the tap and saved behind (the gym's rest, setup, sets, RIR, a pair's sides), by
 * key: one that is not stored goes back to the last that was, and its why is told. The day's box of
 * a finished session keeps its numbers here too (`day/set-fix.ts`).
 */
import { useRef, useState } from "react";
import { stored } from "@lifeos/kit";
import { without } from "./gym-live";

export type Shown<V> = Readonly<Record<string, V>>;

/**
 * `lost`: what is told when no answer came. The number then stays, as nobody knows if it is stored
 * (W-280 (2)), and is `unsure` until a save of its key is answered; without it no answer is told,
 * and goes back, as a refusal.
 */
export function useShown<V>(lost?: string) {
  const [by, setBy] = useState<Shown<V>>({});
  const [open, setOpen] = useState<Shown<true>>({});
  const kept = useRef(new Map<string, V>());
  /** `no` gets the why, and the last value stored here; undefined: the page's own holds. */
  const put = async (
    key: string,
    v: V,
    save: () => unknown,
    no: (why: string, last: V | undefined) => void,
  ): Promise<boolean> => {
    setBy((b) => ({ ...b, [key]: v }));
    const ok = await stored(
      save,
      (why) => {
        const last = kept.current.get(key);
        if (why === lost) setOpen((o) => ({ ...o, [key]: true }));
        else {
          setOpen((o) => without(o, key, true));
          setBy((b) => {
            const back = without(b, key, v);
            return back === b || last === undefined ? back : { ...back, [key]: last };
          });
        }
        no(why, last);
      },
      lost,
    );
    if (ok) {
      kept.current.set(key, v);
      setOpen((o) => without(o, key, true));
    }
    return ok;
  };
  /** What is drawn is told by another from here on. */
  const drop = (key: string) => {
    kept.current.delete(key);
    setBy((b) => without(b, key, b[key]));
  };
  /** Its last save had no answer: the same number may be sent again. */
  const unsure = (key: string) => key in open;
  return [by, put, drop, unsure] as const;
}
