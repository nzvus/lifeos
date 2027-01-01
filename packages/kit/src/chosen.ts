"use client";
/**
 * A pick shows at once (W-251): what he chose is drawn from the tap, before the server has
 * answered, until the caller's own value changes; a refusal puts the old one back and says why
 * (the app's toast). For the choices, as `useValueEdit` is for what is typed. Keyed, since a row
 * holds many: `now` is the value to draw.
 */
import { useRef, useState } from "react";
import { useSaveToast } from "./Toast";
import { WORDS } from "./words";

/** Once saved, how long a pick waits for the caller's value (a page drawn again) before it goes. */
const SETTLE_MS = 6000;

type Pick = { to: string; from: string; n: number };

export function useChosen() {
  const [picks, setPicks] = useState<Readonly<Record<string, Pick>>>({});
  const [no, setNo] = useState<Readonly<Record<string, string>>>({});
  const seq = useRef(0);
  /** The picks the caller's value has followed: taken back, the old value is his, not a wait. */
  const followed = useRef(new Set<number>());
  const { say, toast } = useSaveToast();
  const drop = (key: string, n: number) =>
    setPicks((all) => {
      if (all[key]?.n !== n) return all;
      return Object.fromEntries(Object.entries(all).filter(([k]) => k !== key));
    });
  /** The value to draw: the pick while the caller still has the value it was made on. */
  const now = (key: string, value: string): string => {
    const p = picks[key];
    if (p && p.from !== value) followed.current.add(p.n);
    return p && !followed.current.has(p.n) ? p.to : value;
  };
  const pick = (
    key: string,
    value: string,
    to: string,
    save: (to: string) => Promise<string | null>,
  ) => {
    const n = ++seq.current;
    setNo((all) => Object.fromEntries(Object.entries(all).filter(([k]) => k !== key)));
    setPicks((all) => ({ ...all, [key]: { to, from: value, n } }));
    void save(to)
      .catch(() => WORDS.form.unanswered)
      .then((refused) => {
        if (!refused) return void setTimeout(() => drop(key, n), SETTLE_MS);
        drop(key, n);
        setNo((all) => ({ ...all, [key]: refused }));
        say(refused);
      });
  };
  /** Why the last pick was refused, until the next: the tile carries it. */
  const refused = (key: string): string | undefined => no[key];
  return { now, pick, refused, toast };
}
