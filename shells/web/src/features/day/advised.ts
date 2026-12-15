/**
 * features/day/advised.ts — «the advised» hours of each entry on its clock (MOD-60 change, Q-503 (a),
 * Q-504 (a), Q-505 (A)): the day's anchors read once from what the page already holds (no read
 * of its own), each entry's rules run on them (`advisedSpans`), the spans said in wall minutes for
 * the kit's `ClockPicker` (`advised`). Pure: tested on his 10 Dec.
 *
 * The anchors: wake = the end of the day's night; bed = tonight's sleep when logged, else his
 * usual (the compounds' `bed`), never the 23:30 default; the sessions done or planned with both
 * ends. A sleep's start draws none: its rule (A) hangs on his usual bed, which the bars already
 * draw (rule 03); its end (B) hangs on its own bed. Which kind is read by its ends says its rules
 * (a rule `when: "end"`), never its key (MOD-02).
 */
import type { ClockSpan } from "@lifeos/kit";
import type { DayItem } from "@lifeos/core/day";
import { advisedSpans, localParts, type DayAnchors } from "@lifeos/core/engines/time";
import { lastDoseAt } from "@lifeos/core/food/compounds";
import { isProteinSnack } from "@lifeos/core/food/snack";
import { lineTotals } from "@lifeos/core/food/totals";
import { partOf } from "@lifeos/core/kinds/signals";
import { compoundsOf, type CompoundContext } from "./compounds";
import { servingsOf } from "./present";

export type ClockFor = "time" | "start" | "end";
export type EntryAdvised = Partial<Record<ClockFor, ClockSpan[]>>;

type Anchors = Omit<DayAnchors, "lastDose">;

const sessionPart = partOf("sessions_done");

/** The day's anchors: its night's wake, tonight's bed (logged or his usual), its sessions. */
export function dayAnchors(
  wake: Date | null,
  bed: CompoundContext["bed"],
  items: readonly DayItem[],
): Anchors {
  return {
    wake,
    bed: bed && (bed.known || bed.usual) ? bed.at : null,
    sessions: items
      .filter((i) => sessionPart(i) && i.start && i.end && i.end > i.start)
      .map((i) => ({ start: i.start!, end: i.end! })),
  };
}

const SURE = new Set(["guideline", "meta-analysis", "position", "convention"]);

/** An entry's advised hours for each clock it opens; undefined when its kind has none. */
export function entryAdvised(
  i: DayItem,
  a: Anchors,
  compounds: CompoundContext["compounds"],
  timeZone: string,
): EntryAdvised | undefined {
  const rules = i.kind.advised ?? [];
  if (rules.length === 0) return undefined;
  const wall = (d: Date) => localParts(d, timeZone).minute;
  const said = (tags: string[], anchors: DayAnchors, len = 0): ClockSpan[] =>
    advisedSpans(rules, new Set(tags), anchors, len).map((s) => ({
      from: wall(s.from),
      to: wall(s.to),
      sure: SURE.has(s.strength),
    }));
  if (rules.some((r) => r.when === "end")) {
    // a kind read by its ends (a sleep): its end on its own start (B); its start none (A hangs
    // on his usual bed, drawn by the bars)
    if (!i.start) return undefined;
    return { end: said(["end"], { ...a, bed: i.start, lastDose: null }) };
  }
  const tags: string[] = [];
  const mg = compoundsOf(i, compounds).caffeine;
  if (mg > 0) tags.push("caffeine");
  const t = i.lines.length ? lineTotals(i.lines, servingsOf(i)) : {};
  if (isProteinSnack(Number(t["protein"] ?? 0), Number(t["kcal"] ?? 0)))
    tags.push("proteinSnack");
  const anchors = { ...a, lastDose: mg > 0 && a.bed ? lastDoseAt(a.bed, mg) : null };
  const len =
    i.start && i.end ? Math.round((i.end.getTime() - i.start.getTime()) / 60_000) : 0;
  return { time: said(tags, anchors, len) };
}
