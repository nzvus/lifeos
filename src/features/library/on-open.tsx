"use client";
/**
 * What a box reads when it opens (W-10: read on open, never with the list): mounted only while
 * it is open — a shut Box draws no children — so mounting is the open.
 */
import { useEffect } from "react";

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
