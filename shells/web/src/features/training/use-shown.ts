"use client";
/**
 * Numbers drawn at the tap and saved behind (the gym's rest, setup, sets, RIR, a pair's sides), by
 * key: one that is not stored goes back to the last that was, and its why is told.
 */
import { useRef, useState } from "react";
import { stored } from "@lifeos/kit";
import { without } from "./gym-live";

export type Shown<V> = Readonly<Record<string, V>>;

export function useShown<V>() {
  const [by, setBy] = useState<Shown<V>>({});
  const kept = useRef(new Map<string, V>());
  /** `no` gets the why, and the last value stored here; undefined: the page's own holds. */
  const put = async (
    key: string,
    v: V,
    save: () => unknown,
    no: (why: string, last: V | undefined) => void,
  ): Promise<boolean> => {
    setBy((b) => ({ ...b, [key]: v }));
    const ok = await stored(save, (why) => {
      const last = kept.current.get(key);
      setBy((b) => {
        const back = without(b, key, v);
        return back === b || last === undefined ? back : { ...back, [key]: last };
      });
      no(why, last);
    });
    if (ok) kept.current.set(key, v);
    return ok;
  };
  /** What is drawn is told by another from here on. */
  const drop = (key: string) => {
    kept.current.delete(key);
    setBy((b) => without(b, key, b[key]));
  };
  return [by, put, drop] as const;
}
