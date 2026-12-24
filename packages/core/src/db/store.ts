/**
 * core/db/store.ts — the kept answers of conditional.ts (its step 5) packed for a key-value
 * store that outlives the process (Q-496 (a): Vercel's Runtime Cache, handed in by the app).
 * One item per answer: gzip, base64, with the statement's own key and an md5 of the rows, so
 * an item that is another statement's, cut or altered is read as absent. A store that is
 * slow, full, paused or gone only means the rows come from the database again.
 */
import { createHash } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";
import type { Store, Stored } from "./conditional";

/** The part of a key-value store used here (`ttl` in seconds). */
export type Kv = {
  get: (key: string) => Promise<unknown>;
  set: (
    key: string,
    value: unknown,
    options?: { ttl?: number; name?: string },
  ) => Promise<void>;
};

export type PackedOptions = {
  /** Runs a write after the answer has gone out (the platform's `waitUntil`). */
  later?: (work: Promise<unknown>) => void;
  /** The largest item, in characters; a larger answer is not stored. */
  maxItem?: number;
  ttl?: number;
  /** A `get` slower than this is read as absent. */
  waitMs?: number;
  /** Each item taken (`hit`), absent (`miss`) or put, with its packed size. */
  note?: (what: "hit" | "miss" | "put", chars: number) => void;
};

const md5 = (s: string) => createHash("md5").update(s, "utf8").digest("hex");

export function pack(key: string, entry: Stored): string {
  const body = JSON.stringify({ key, sum: md5(JSON.stringify(entry.rows)), entry });
  return gzipSync(body).toString("base64");
}

export function unpack(key: string, item: unknown): Stored | null {
  if (typeof item !== "string") return null;
  try {
    const got = JSON.parse(gunzipSync(Buffer.from(item, "base64")).toString("utf8")) as {
      key?: unknown;
      sum?: unknown;
      entry?: Stored;
    };
    if (got.key !== key || !got.entry || !Array.isArray(got.entry.rows)) return null;
    if (md5(JSON.stringify(got.entry.rows)) !== got.sum) return null;
    return got.entry;
  } catch {
    return null;
  }
}

export function packedStore(kv: Kv, options: PackedOptions = {}): Store {
  const maxItem = options.maxItem ?? 1_900_000;
  const ttl = options.ttl ?? 7 * 24 * 60 * 60;
  const waitMs = options.waitMs ?? 1500;
  const later = options.later ?? ((work) => void work);
  return {
    later: options.later,
    async get(key) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const slow = new Promise<null>((done) => {
        timer = setTimeout(() => done(null), waitMs);
      });
      try {
        const item = await Promise.race([kv.get(md5(key)), slow]);
        const entry = unpack(key, item);
        options.note?.(
          entry ? "hit" : "miss",
          typeof item === "string" ? item.length : 0,
        );
        return entry;
      } catch {
        options.note?.("miss", 0);
        return null;
      } finally {
        clearTimeout(timer);
      }
    },
    set(key, entry) {
      try {
        const item = pack(key, entry);
        if (item.length > maxItem) return;
        options.note?.("put", item.length);
        later(kv.set(md5(key), item, { ttl, name: "reads" }).catch(() => undefined));
      } catch {
        // an answer that cannot be packed is only not stored
      }
    },
  };
}
