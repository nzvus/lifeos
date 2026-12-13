/**
 * core/measures/timings.ts — the waits his phone timed (Q-502 (a), ADR-0067, DT-64), checked and
 * written for their owner only. A batch comes from the phone's script (`/api/tempi`): anything
 * not a timing is dropped, never written; at most `MAX` a batch.
 */
import { z } from "zod";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { TIMING_DEVICES, TIMING_KINDS } from "../db/schema/measures";
import type { Owner } from "../identity/owner";

export const MAX = 200;

const timing = z.object({
  at: z.number().int().positive(),
  kind: z.enum(TIMING_KINDS),
  path: z.string().startsWith("/").max(300),
  ms: z.number().int().min(0).max(599_999),
  bytes: z.number().int().min(0).max(2_000_000_000).nullable(),
  device: z.enum(TIMING_DEVICES),
});
export type Timing = z.infer<typeof timing>;

/** The timings of a batch, each checked alone: a bad one is dropped, the rest kept. */
export function parseTimings(body: unknown): Timing[] {
  if (!Array.isArray(body)) return [];
  const out: Timing[] = [];
  for (const x of body.slice(0, MAX)) {
    const t = timing.safeParse(x);
    if (t.success) out.push(t.data);
  }
  return out;
}

export async function recordTimings(db: Db, owner: Owner, list: readonly Timing[]) {
  if (list.length === 0) return 0;
  await db.insert(s.timings).values(
    list.map((t) => ({
      userId: owner.id,
      at: new Date(t.at),
      kind: t.kind,
      path: t.path,
      ms: t.ms,
      bytes: t.bytes,
      device: t.device,
    })),
  );
  return list.length;
}
