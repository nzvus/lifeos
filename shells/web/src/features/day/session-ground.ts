"use client";
/**
 * The ground of a session's row (`set-fix.ts`), its script asked for once the day is drawn, and only
 * on a day with a session (W-237): the gym's pieces show in its open box alone. Opened before they
 * come, their place waits; not fetched (no network), the box draws the session's cube, to read, and
 * asks again.
 */
import { createElement, useState, type ReactNode } from "react";
import type { CubeData, LiveGround } from "@lifeos/kit";
import { useLater } from "@/features/later";
import type { Session } from "./set-fix";

const setFix = () => import("./set-fix");
const unsaid = () => {};

type Drawn = { ground: LiveGround | null; kind?: string } | { cube: CubeData };

/** What its open box draws of a session, and the piece that keeps it, put beside the row. */
export function useGround(
  row: Partial<Session> & { title: string },
  {
    actions,
    failed = unsaid,
  }: Pick<Session, "actions"> & {
    failed: Session["failed"] | undefined;
  },
  open: boolean,
): { drawn: Drawn | null; keeper: ReactNode } {
  const wanted = !!(row.cube && row.serie && row.pauses);
  const part = useLater(setFix, { wanted, now: open });
  const [ground, tell] = useState<LiveGround | null>();
  const plain = row.cube ? { cube: row.cube } : null;
  if (!wanted || part === undefined) return { drawn: plain, keeper: null };
  // as high as a scheda's ground, till it is told
  const waits = { ground: null, kind: "routine" };
  if (!part) return { drawn: waits, keeper: null };
  return {
    drawn: ground ? { ground } : ground === null ? plain : waits,
    keeper: createElement(part.SessionGround, {
      cube: row.cube,
      serie: row.serie,
      pauses: row.pauses,
      title: row.title,
      actions,
      failed,
      tell,
    }),
  };
}
