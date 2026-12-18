/**
 * core/db/pg-error.ts — the database's own error under Drizzle's. Drizzle wraps what the
 * driver threw («Failed query: …») and keeps it in `cause`; the SQLSTATE code is there, not
 * on the error caught. One reader for every place that answers a code (DT-66's `conflict`,
 * PL-40's «another tab wrote it first»).
 */
export type PgError = { code: string; message: string };

/** The SQLSTATE code and message of a failed statement, or null when `e` is not one. */
export function pgError(e: unknown): PgError | null {
  for (const x of [e, (e as { cause?: unknown } | null)?.cause]) {
    const c = x as { code?: unknown; message?: unknown } | null | undefined;
    if (typeof c?.code === "string" && /^[0-9A-Z]{5}$/.test(c.code))
      return { code: c.code, message: String(c.message ?? "") };
  }
  return null;
}

/** 23505: a unique index refused the row. */
export const UNIQUE_VIOLATION = "23505";
