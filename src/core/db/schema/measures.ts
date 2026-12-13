/**
 * core/db/schema/measures.ts — how long the app made him wait, timed on his own phone (Q-502 (a),
 * ADR-0067, DT-64): one row a page load, a move between pages or a tap, by the browser's clock.
 * Not his data about himself: the app's, kept to prove each page's and action's floor
 * (`.claude/rules/floors.md`); in his export, so it is counted there.
 */
import { sql } from "drizzle-orm";
import { check, index, integer, pgTable, text } from "drizzle-orm/pg-core";
import { idColumn, ownerColumn, tstz } from "./columns";

export const TIMING_KINDS = ["load", "move", "tap"] as const;
export type TimingKind = (typeof TIMING_KINDS)[number];
export const TIMING_DEVICES = ["phone", "computer"] as const;
export type TimingDevice = (typeof TIMING_DEVICES)[number];

export const timings = pgTable(
  "timings",
  {
    id: idColumn(),
    userId: ownerColumn(),
    /** When it started, by the phone's clock. */
    at: tstz("at").notNull(),
    kind: text("kind").$type<TimingKind>().notNull(),
    /** The page's address it happened on (a load or a move: the page reached). */
    path: text("path").notNull(),
    /** From the finger (or the page asked) to the answer drawn. */
    ms: integer("ms").notNull(),
    /** What came, decoded; null when the browser does not say. */
    bytes: integer("bytes"),
    /** A touch screen or a mouse (`pointer: coarse`). */
    device: text("device").$type<TimingDevice>().notNull(),
    createdAt: tstz("created_at").defaultNow().notNull(),
  },
  (t) => [
    check("timings_kind_ck", sql`${t.kind} in ('load', 'move', 'tap')`),
    check("timings_device_ck", sql`${t.device} in ('phone', 'computer')`),
    check("timings_ms_ck", sql`${t.ms} >= 0 and ${t.ms} < 600000`),
    check("timings_bytes_ck", sql`${t.bytes} is null or ${t.bytes} >= 0`),
    index("timings_user_at_ix").on(t.userId, t.at),
  ],
);
