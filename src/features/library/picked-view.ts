"use client";
/**
 * A box's view read when it opens or one of its sessioni is picked (W-10: never for the whole
 * Elenco) — an esercizio's and a scheda's alike (W-129 (24)): once per open and pick, a late
 * answer dropped.
 */
import { useEffect, useState } from "react";

export function usePickedView<V>(
  read: ((sessionId?: string) => Promise<V | null>) | undefined,
  o: {
    /** The sessione picked at first; none: the server's own first. */
    first?: string | null;
    /** Read only with a sessione picked (an esercizio never done has none). */
    needsPick?: boolean;
    /** A new pick keeps the old view until its own comes (its sessioni's row stays). */
    keep?: boolean;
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
    // once per open and pick, as the mount of a keyed reader was
  }, [open, picked]);
  const pick = (k: string) => {
    setPicked(k);
    // never the last pick's ground and voto under this one
    if (!o.keep) setView(null);
  };
  return { open, setOpen, picked, pick, view };
}
