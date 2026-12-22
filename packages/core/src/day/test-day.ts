/**
 * core/day/test-day.ts — a made-up day for the tests (W-225; as `core/db/test-db.ts`): an entry,
 * a line of a pasto and the day that holds them, whole, with `over` for what a test is about.
 * Only tests import it; `lifeos/no-own-fake-day` fails on a second copy of these shapes.
 */
import { kindRegistry } from "../kinds";
import type { Day, DayItem, DayLine } from "./timeline";

const kinds = kindRegistry();

/** An entry of a built-in kind, done, with nothing in it; its id the kind and its minute. */
export const item = (kind: string, over: Partial<DayItem> = {}): DayItem => ({
  id: kind + (over.minute ?? ""),
  kind: kinds.get(kind),
  family: kinds.get(kind).family,
  subcategory: null,
  status: "done",
  start: null,
  end: null,
  minute: null,
  item: null,
  blockId: null,
  values: {},
  lines: [],
  children: [],
  sets: [],
  money: null,
  fulfils: null,
  tags: [],
  source: "typed",
  confidence: "1",
  note: "",
  ...over,
});

/** Grams of a food of no cibo, with its values per 100. */
export const line = (
  name: string,
  quantity: string,
  values: DayLine["values"] = {},
  over: Partial<DayLine> = {},
): DayLine => ({
  id: name,
  name,
  itemId: null,
  productId: null,
  quantity,
  unit: "g",
  values,
  ...over,
});

/** His clock's day, 15 Oct 2026, holding `timed`. */
export const day = (timed: DayItem[], over: Partial<Day> = {}): Day => ({
  day: "2026-10-15",
  clock: { timeZone: "Europe/Rome", boundaryMin: 240 },
  timed,
  untimed: [],
  invalidKinds: [],
  ...over,
});
