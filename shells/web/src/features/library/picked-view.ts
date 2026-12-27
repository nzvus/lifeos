"use client";
/**
 * A box's view read when it opens or one of its sessions is picked (W-10: never for the whole
 * Library) — an exercise's and a routine's alike (W-129 (24)): once per open and pick, a late
 * answer dropped.
 */
import { useEffect, useState } from "react";

export function usePickedView<V>(
  read: ((sessionId?: string) => Promise<V | null>) | undefined,
  o: {
    /** The session picked at first; none: the server's own first. */
    first?: string | null;
    /** Read only with a session picked (an exercise never done has none). */
    needsPick?: boolean;
    /** A new pick keeps the old view until its own comes (its sessions's row stays). */
    keep?: boolean;
    /** What the view rests on beside the pick: changed, it is read again. */
    stamp?: string;
  } = {},
) {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string | null>(o.first ?? null);
  const [view, setView] = useState<V | null>(null);
  useEffect(() => {
    if (!open || !read || (o.needsPick && !picked)) return;
    let live = true;
    void read(picked ?? undefined).then((v) => live && setView(v));
    return () => {
      live = false;
    };
    // once per open, pick and stamp, as the mount of a keyed reader was
  }, [open, picked, o.stamp]);
  /** Null: none, the server's own first again. */
  const pick = (k: string | null) => {
    setPicked(k);
    // never the last pick's ground and score under this one; the same again is not read again
    if (!o.keep && k !== picked) setView(null);
  };
  return { open, setOpen, picked, pick, view };
}
