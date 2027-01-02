/**
 * device/band.ts — what a page of the site may ask the phone app about the band (W-233, DT-67):
 * the types of `shells/phone`'s `Band.java`, and the one way to reach it. The app puts
 * `window.Capacitor` in the page before its scripts run, so the site needs no Capacitor package.
 * In a browser: null. Here, not in `shells/phone`: the web shell calls it, and a change in that
 * folder alone builds no site (`scripts/vercel-ignore.sh`).
 *
 * On opening: `ask()`, then `rows()`. `ask` answers within 40 s and never fails for silence, so
 * `rows` is worth calling first too, for what the file already holds.
 */

/** No file chosen yet · moved or deleted · Android lets us no more · half written · anything else. */
export type NoRows = "none" | "missing" | "refused" | "cut" | "unreadable";
type No<R> = { ok: false; reason: R };

/** `at`: when the file was last written, in ms. Null: its keeper does not say. */
type BandFile = { name: string | null; size: number | null; at: number | null };

/** A list's columns and its rows, in that order; `error`: this query alone was wrong. */
export type BandList =
  { columns: string[]; rows: (string | number | null)[][] } | { error: string };

export type BandHand = {
  /** The phone's file picker, once: the choice is kept, a new one replaces it. From a tap. */
  choose(): Promise<({ ok: true } & BandFile) | No<"cancelled" | "refused">>;
  /**
   * Each query is one `select`, `bandQuery(list)` with a `where` on its TIMESTAMP: a whole year
   * of minutes is half a million rows. `ms`: the parts' times.
   */
  rows(o: { queries: Record<string, string> }): Promise<
    | ({
        ok: true;
        ms: { copy: number; check: number; read: number };
        lists: Record<string, BandList>;
      } & BandFile)
    | No<NoRows>
  >;
  /**
   * Gadgetbridge asked to fetch from the band, then to write its file. "silent": no answer in
   * 20 s (a switch off, not running, or the band far: it does not say which). "absent": not
   * installed.
   */
  ask(): Promise<
    | {
        ok: true;
        synced: "yes" | "silent";
        wrote: "yes" | "failed" | "silent";
        ms: { sync: number; write: number };
      }
    | No<"absent">
  >;
  /**
   * A message given to Gadgetbridge for an app on the band; whether the band has it nobody says.
   * Not there in an app older than 2 Jan 2027: ask for it before calling.
   */
  show?(o: {
    device: string;
    appId: string;
    payload: string;
  }): Promise<{ ok: true } | No<"absent">>;
};

/** The hand, or null where there is none: a browser, or an app older than this. */
export function bandHand(): BandHand | null {
  const w = globalThis as { Capacitor?: { Plugins?: { Band?: BandHand } } };
  return w.Capacitor?.Plugins?.Band ?? null;
}
