"use client";
/**
 * What a box reads when it opens (W-10: read on open, never with the list): mounted only while
 * it is open — a shut Box draws no children — so mounting is the open.
 */
import { useEffect } from "react";

/** Says the box opened, and shut again when it unmounts. */
export function Opened({ on }: { on: (open: boolean) => void }) {
  useEffect(() => {
    on(true);
    return () => on(false);
  }, [on]);
  return null;
}

/** Reads once per mount: the parent keys it by what it reads (a session, a page refresh). */
export function Load<T>({
  load,
  done,
}: {
  load: () => Promise<T>;
  done: (v: T) => void;
}) {
  useEffect(() => {
    let live = true;
    void load().then((v) => live && done(v));
    return () => {
      live = false;
    };
    // once per mount: the parent keys it
  }, []);
  return null;
}
